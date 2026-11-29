/* global process, console, setTimeout, WebSocket, Buffer */
// Renders the shots in shots.tsx to PNGs with headless Chrome (CDP) against the desktop Vite dev server.
// Usage: node apps/desktop/screenshots/capture.mjs [--out <dir>] [shot names…]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const desktop = resolve(here, '..');
const repo = resolve(desktop, '../..');
const CHROME = process.env.CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SIZE = { full: [1280, 800], palette: [720, 480] };
// README shots go to the output root; everything else is wiki material in <out>/wiki
const README = new Set(['palette', 'full-window', 'full-window-tokyo-night', 'settings-themes', 'settings-shortcuts-nord']);

const args = process.argv.slice(2);
let out = join(repo, 'docs', 'screenshots');
const wanted = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = resolve(args[++i]);
  else wanted.push(args[i]);
}

const server = await createServer({ root: desktop, configFile: join(desktop, 'vite.config.ts'), server: { port: 0, strictPort: false }, logLevel: 'warn' });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, '');

const profile = mkdtempSync(join(tmpdir(), 'kit-shots-'));
const chrome = spawn(
  CHROME,
  ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank'],
  { stdio: 'ignore' },
);
const portFile = join(profile, 'DevToolsActivePort');
for (let i = 0; i < 100 && !existsSync(portFile); i++) await new Promise((r) => setTimeout(r, 100));
const [port, wsPath] = readFileSync(portFile, 'utf8').trim().split('\n');
const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));

let id = 0;
const pending = new Map();
const listeners = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) rej(new Error(msg.error.message));
    else res(msg.result);
  } else listeners.forEach((l) => l(msg));
};
const send = (method, params = {}, sessionId) =>
  new Promise((res, rej) => {
    const n = ++id;
    pending.set(n, { res, rej });
    ws.send(JSON.stringify({ id: n, method, params, sessionId }));
  });

async function withPage(fn) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const call = (m, p) => send(m, p, sessionId);
  try {
    return await fn(call, sessionId);
  } finally {
    await send('Target.closeTarget', { targetId }).catch(() => {});
  }
}
const evaluate = async (call, expression) => (await call('Runtime.evaluate', { expression, returnByValue: true })).result.value;

async function load(call, sessionId, url, view) {
  const [w, h] = SIZE[view];
  await call('Page.enable');
  await call('Network.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: false });
  await call('Emulation.setTimezoneOverride', { timezoneId: 'UTC' });
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  if (view === 'palette') await call('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  // the app must stay offline: flag anything that is not the dev server
  listeners.push((msg) => {
    if (msg.sessionId !== sessionId || msg.method !== 'Network.requestWillBeSent') return;
    const u = msg.params.request.url;
    if (!u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith(base)) console.warn(`  WARNING: external request ${u}`);
  });
  await call('Page.navigate', { url });
}
async function ready(call) {
  for (let i = 0; i < 300; i++) {
    if (await evaluate(call, 'window.__shotReady === true')) return;
    const err = await evaluate(call, 'window.__shotError ?? ""');
    if (err) throw new Error(err);
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('timeout waiting for __shotReady');
}

let failed = 0;
try {
  const names = await withPage(async (call, sid) => {
    await load(call, sid, `${base}/screenshots/shots.html?list`, 'full');
    await ready(call);
    return evaluate(call, 'window.__shotNames');
  });
  const missing = wanted.filter((w) => !names.some((n) => n.name === w));
  if (missing.length) throw new Error(`unknown shot(s): ${missing.join(', ')}`);
  const list = wanted.length ? names.filter((n) => wanted.includes(n.name)) : names;
  for (const { name, view } of list) {
    const file = join(README.has(name) ? out : join(out, 'wiki'), `${name}.png`);
    try {
      await withPage(async (call, sid) => {
        await load(call, sid, `${base}/screenshots/shots.html?shot=${encodeURIComponent(name)}`, view);
        await ready(call);
        const { data } = await call('Page.captureScreenshot', { format: 'png', fromSurface: true });
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, Buffer.from(data, 'base64'));
      });
      console.log(`ok   ${name} -> ${file}`);
    } catch (e) {
      failed++;
      console.error(`FAIL ${name}: ${e.message}`);
    }
  }
} finally {
  ws.close();
  chrome.kill();
  await server.close();
  setTimeout(() => rmSync(profile, { recursive: true, force: true }), 1000).unref();
}
process.exit(failed ? 1 : 0);
