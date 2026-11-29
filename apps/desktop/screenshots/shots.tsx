// Screenshot harness page: renders the real kit-ui components with an in-memory Host.
// Served by the desktop Vite dev server at /screenshots/shots.html?shot=<name>; capture.mjs drives it.
import '../src/fonts';
import '@kotilo/kit-ui/full.css';
import '@kotilo/kit-ui/palette.css';
import '../src/base.css';
import { createRegistry, defaultConfig, sha256Hex, t, type KitConfig } from '@kotilo/kit-core';
import { builtinTools } from '@kotilo/kit-tools';
import { primaryThemes } from '@kotilo/kit-themes';
import { FullWindow, Palette, configThemeStore, memoryConfigStore, memoryPipelineStore, type Host } from '@kotilo/kit-ui';
import { createRoot } from 'react-dom/client';
import pkg from '../package.json';

const NOW = new Date('2026-11-29T10:00:00Z');
const NOW_SEC = Math.floor(NOW.getTime() / 1000);

type Step =
  | { click: string } // CSS selector
  | { text: string; in?: string } // clickable (button, a, menuitem, option) containing text, inside selector
  | { set: string; value: string } // fill an input/textarea
  | { key: string; target?: string; ctrl?: boolean } // keydown on target or the focused element
  | { waitText: string }
  | { wait: number };

interface Shot {
  view: 'full' | 'palette';
  theme?: string;
  config?: (c: KitConfig) => void;
  clipboard?: string;
  open?: [toolId: string, input: string];
  pipelines?: Record<string, string>;
  plugins?: Record<string, string>;
  steps?: Step[];
}

// ---------- sample content ----------
const b64url = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const JWT = [
  b64url({ alg: 'HS256', typ: 'JWT' }),
  b64url({
    iss: 'https://auth.example.com',
    sub: 'user_1042',
    aud: 'api.example.com',
    name: 'Sample User',
    scope: 'read:projects write:projects',
    iat: NOW_SEC - 600,
    nbf: NOW_SEC - 600,
    exp: NOW_SEC + 3000,
  }),
  'Qm9hcmRTYW1wbGVTaWduYXR1cmVOb3RSZWFs',
].join('.');

const JSON_SAMPLE =
  '{"id":"ord_7421","status":"paid","customer":{"name":"Sample User","email":"user@example.com"},"items":[{"sku":"KB-01","qty":2,"price":49.9},{"sku":"MS-07","qty":1,"price":24.5}],"total":124.3,"currency":"EUR","createdAt":"2026-11-28T14:05:00Z"}';
const LOG_SAMPLE = [
  '2026-11-29T09:41:12Z INFO  server started on :8080',
  '2026-11-29T09:41:15Z WARN  slow query took 1.8s (orders.list)',
  '2026-11-29T09:42:03Z ERROR payment gateway timeout (order ord_7421)',
  '2026-11-29T09:42:09Z INFO  retry 1/3 for order ord_7421',
  '2026-11-29T09:42:11Z ERROR payment gateway timeout (order ord_7421)',
].join('\n');
const CSV_SAMPLE = 'name,role,team,start\nAda Sample,Engineer,Platform,2024-03-01\nBo Example,Designer,Product,2025-01-13\nCy Demo,Analyst,Data,2025-09-22';
const DIFF_A = 'server:\n  host: localhost\n  port: 8080\n  tls: false\nlogging:\n  level: info';
const DIFF_B = 'server:\n  host: api.example.com\n  port: 8443\n  tls: true\nlogging:\n  level: info\n  format: json';
const B64_SAMPLE = 'Kotilo Kit works fully offline.\nNothing leaves this window.';
const PIPE_B64_JSON =
  'name = "b64-json"\ndescription = "Decode base64, then format the JSON"\n\n[[steps]]\ntool = "base64"\nopts = { mode = "decode" }\n\n[[steps]]\ntool = "json"\nopts = { sortKeys = true }\n';
const PIPE_THREE =
  'name = "b64-json-sha"\ndescription = "Decode, format, then fingerprint"\n\n[[steps]]\ntool = "base64"\nopts = { mode = "decode" }\n\n[[steps]]\ntool = "json"\nopts = { sortKeys = true }\n\n[[steps]]\ntool = "hash"\nopts = { algorithm = "sha256" }\n';
const PIPE_INPUT = btoa('{"user":"sample","roles":["admin","dev"],"active":true}');
const SLUG_SOURCE = `import { defineTool, fail } from '@kotilo/kit-core';

type Opts = { sep: string };

const FOLD: Record<string, string> = { ı: 'i', ß: 'ss', æ: 'ae', ø: 'o', œ: 'oe', đ: 'd', ł: 'l' };

export default defineTool<Opts>({
  id: 'slug',
  category: 'text',
  name: { en: 'Slug', tr: 'Slug üret' },
  description: { en: 'Turn text into a URL-friendly slug', tr: 'Metni URL dostu slug yapar' },
  keywords: ['slug', 'url', 'permalink', 'kebab'],
  options: [{ key: 'sep', type: 'segmented', values: ['-', '_'], default: '-' }],
  messages: {
    en: { 'tool.slug.opt.sep': 'Separator', 'error.slug.empty': 'Nothing to turn into a slug' },
    tr: { 'tool.slug.opt.sep': 'Ayraç', 'error.slug.empty': 'Slug yapılacak metin yok' },
  },
  examples: [
    { input: 'İstanbul Şehir Hatları', output: 'istanbul-sehir-hatlari' },
    { input: 'Crème Brûlée & Straße', output: 'creme-brulee-strasse' },
  ],
  run(input, opts) {
    const words = input
      .toLocaleLowerCase('tr-TR')
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .replace(/[ıßæøœđł]/g, (c) => FOLD[c] ?? c)
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
    if (!words.length) fail('error.slug.empty');
    return { output: words.join(opts.sep) };
  },
});
`;

const RECENT = ['base64', 'json', 'hash', 'uuid'];
const recent = (c: KitConfig) => {
  c.recent = { ids: RECENT, used: [NOW_SEC - 120, NOW_SEC - 3600, NOW_SEC - 86400, NOW_SEC - 2 * 86400] };
};
const detect = (c: KitConfig) => void (c.clipboard = { detect: true });
const withRecent = (c: KitConfig) => {
  detect(c);
  recent(c);
};

const gear: Step = { click: 'button[aria-label="Settings"]' };
const settings = (section: string): Step[] => [gear, { text: section, in: '.kf-settings-nav' }];
const full = (toolId: string, input: string, steps: Step[] = [], extra: Partial<Shot> = {}): Shot => ({
  view: 'full',
  config: withRecent,
  open: [toolId, input],
  steps,
  ...extra,
});
const opt = (tool: string, key: string, value: string): Step => ({ text: t('en', `tool.${tool}.opt.${key}.${value}`), in: '.kf-head' });
const PIPES = { 'b64-json': PIPE_B64_JSON, 'b64-json-sha': PIPE_THREE };

const SHOTS: Record<string, Shot> = {
  // ----- README set -----
  palette: { view: 'palette', config: withRecent, clipboard: JWT },
  'full-window': full('jwt', JWT),
  'full-window-tokyo-night': full('json', JSON_SAMPLE, [], { theme: 'tokyo-night' }),
  'settings-themes': full('json', '', settings('Appearance')),
  'settings-shortcuts-nord': full('json', '', settings('Shortcuts'), { theme: 'nord' }),

  // ----- wiki: palette -----
  'palette-consent': { view: 'palette', config: recent },
  'palette-options': {
    view: 'palette',
    config: withRecent,
    clipboard: JSON_SAMPLE,
    steps: [{ set: '.kp-input', value: 'json' }, { wait: 150 }, { key: 'Tab' }],
  },
  'palette-search': { view: 'palette', config: withRecent, clipboard: '', steps: [{ set: '.kp-input', value: 'base' }] },

  // ----- wiki: tools -----
  'full-regex': full('regex', LOG_SAMPLE, [
    { set: '#kf-opt-pattern', value: '^(\\S+)\\s+(ERROR|WARN)\\s+(.*)$' },
    { set: '#kf-opt-flags', value: 'gm' },
  ]),
  'full-timestamp': full('timestamp', String(NOW_SEC - 86400 * 3)),
  'full-diff': full('diff', DIFF_A, [{ set: '#kf-opt-other', value: DIFF_B }]),
  'full-hash': full('hash', 'kotilo-kit sample payload'),
  'full-csv-markdown': full('csv', CSV_SAMPLE, [opt('csv', 'mode', 'csv-md')]),
  'full-base64': full('base64', B64_SAMPLE),

  // ----- wiki: pipelines -----
  'pipeline-menu': full('json', JSON_SAMPLE, [{ text: 'Add to pipeline', in: '.kf-head' }, { wait: 200 }], { pipelines: PIPES }),
  'pipeline-editor': full('json', '', [{ waitText: 'b64-json-sha' }, { text: 'b64-json-sha', in: '.kf-nav' }, { waitText: 'Steps' }, { set: 'textarea[aria-label="Input"]', value: PIPE_INPUT }], { pipelines: PIPES }),
  'full-pipeline': full(
    'json',
    '',
    [{ waitText: 'b64-json' }, { text: 'b64-json', in: '.kf-nav' }, { waitText: 'Steps' }, { set: 'textarea[aria-label="Input"]', value: PIPE_INPUT }],
    { pipelines: PIPES },
  ),

  // ----- wiki: settings -----
  'settings-general': full('json', '', settings('General')),
  'settings-clipboard': full('json', '', settings('Clipboard detection')),
  'settings-plugins': full('json', '', [...settings('Plugins'), { waitText: 'slug' }], { plugins: { slug: SLUG_SOURCE } }),
  'kit-add-dialog': full('json', '', [...settings('Plugins'), { click: '.kf-settings .kf-btn-primary' }, { wait: 100 }, { set: '.kf-modal input', value: 'slug' }], {
    plugins: { slug: SLUG_SOURCE },
  }),
  'settings-pipelines': full('json', '', [...settings('Pipelines'), { waitText: 'b64-json-sha' }], { pipelines: PIPES }),
  'settings-privacy': full('json', '', settings('Privacy')),
  'settings-about': full('json', '', settings('About')),
};
// one full window per primary (dark) theme, same tool and input
for (const th of primaryThemes) SHOTS[`theme-${th.id}`] = full('json', JSON_SAMPLE, [], { theme: th.id });

// ---------- runner ----------
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const q = (sel: string) => {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`no element: ${sel}`);
  return el;
};
const waitFor = async (what: string, test: () => boolean) => {
  for (let i = 0; i < 100; i++) {
    if (test()) return;
    await sleep(100);
  }
  throw new Error(`timeout waiting for ${what}`);
};
function setValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
async function runStep(s: Step) {
  if ('click' in s) q(s.click).click();
  else if ('text' in s) {
    const scope = s.in ? q(s.in) : document.body;
    const hit = [...scope.querySelectorAll<HTMLElement>('button, a, [role=menuitem], [role=option]')].find((e) => e.textContent?.trim().includes(s.text));
    if (!hit) throw new Error(`no clickable with text: ${s.text}`);
    hit.click();
  } else if ('set' in s) setValue(q(s.set) as HTMLInputElement, s.value);
  else if ('key' in s) {
    const el = s.target ? q(s.target) : (document.activeElement as HTMLElement);
    el.dispatchEvent(new KeyboardEvent('keydown', { key: s.key, ctrlKey: s.ctrl ?? false, bubbles: true, cancelable: true }));
  } else if ('waitText' in s) await waitFor(s.waitText, () => document.body.innerText.includes(s.waitText));
  else await sleep(s.wait);
  await sleep(120);
}

async function main() {
  const params = new URLSearchParams(location.search);
  if (params.has('list')) {
    (window as any).__shotNames = Object.entries(SHOTS).map(([name, s]) => ({ name, view: s.view }));
    document.documentElement.dataset.ready = '';
    (window as any).__shotReady = true;
    return;
  }
  const name = params.get('shot') ?? '';
  const shot = SHOTS[name];
  if (!shot) throw new Error(`unknown shot: ${name}`);

  const config = defaultConfig({ locale: 'en', platform: 'win32' });
  config.theme.id = shot.theme ?? 'catppuccin-mocha';
  shot.config?.(config);
  if (shot.plugins?.slug) config.plugins.installed.slug = { version: '1.0.1', sha256: sha256Hex(shot.plugins.slug) };

  const store = memoryConfigStore(config);
  let openFull: ((id: string, input: string) => void) | undefined;
  const noop = () => {};
  const host: Host = {
    platform: 'windows',
    locale: 'en',
    readClipboard: async () => shot.clipboard ?? '',
    writeClipboard: async () => {},
    saveFile: async () => {},
    openFile: async () => null,
    notify: noop,
    openFull: noop,
    close: noop,
    config: store,
    theme: configThemeStore(store),
    onActivate: () => noop,
    onOpenFull: (cb) => {
      openFull = cb;
      return () => void (openFull = undefined);
    },
    pipelines: memoryPipelineStore(shot.pipelines ?? {}, '%APPDATA%\\kotilo\\kit\\pipelines'),
    plugins: memoryPipelineStore(shot.plugins ?? {}, '%APPDATA%\\kotilo\\kit\\tools', '.ts'),
    // never touches the network: the kit-tools download is not part of any screenshot
    kitTools: { fetch: () => Promise.reject(new Error('network disabled in the screenshot harness')) },
    configPath: '%APPDATA%\\kotilo\\kit\\config.toml',
    openConfigFolder: noop,
    setHotkey: async () => {},
    windowControls: { minimize: noop, toggleMaximize: noop, close: noop },
    now: () => NOW,
  };
  const registry = createRegistry(builtinTools);
  document.documentElement.lang = 'en';
  createRoot(document.getElementById('root')!).render(
    shot.view === 'palette' ? <Palette host={host} registry={registry} /> : <FullWindow host={host} registry={registry} version={pkg.version} />,
  );

  await sleep(500);
  if (shot.open) {
    await waitFor('onOpenFull', () => !!openFull);
    openFull!(...shot.open);
    await sleep(300);
  }
  for (const s of shot.steps ?? []) await runStep(s);
  await document.fonts.ready;
  await sleep(500);
  document.documentElement.dataset.ready = '';
  (window as any).__shotReady = true;
}

main().catch((e) => {
  (window as any).__shotError = String(e?.stack ?? e);
  console.error(e);
});
