import { KIT_TOOLS_BASE, defaultConfig, localeFromTag, parseConfig, stringifyConfig, type KitConfig } from '@kotilo/kit-core';
import { configThemeStore, type ConfigStore, type Host, type Platform } from '@kotilo/kit-ui';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { readText, writeText } from '@tauri-apps/plugin-clipboard-manager';

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/Mac OS X|Macintosh/.test(ua)) return 'mac';
  if (/Windows/.test(ua)) return 'windows';
  return 'linux';
}

const NODE_PLATFORM: Record<Platform, string> = { mac: 'darwin', windows: 'win32', linux: 'linux' };

/** Read config.toml through the Rust bridge; a broken file falls back to defaults instead of crashing. */
function configDefaults(platform: Platform): KitConfig {
  return defaultConfig({ locale: localeFromTag(navigator.language), platform: NODE_PLATFORM[platform] });
}

async function loadConfig(platform: Platform): Promise<KitConfig> {
  const defaults = configDefaults(platform);
  try {
    return parseConfig(await invoke<string>('config_read'), defaults);
  } catch (e) {
    console.warn('[kit] config.toml could not be read, using defaults', e);
    return defaults;
  }
}

/**
 * ConfigStore persisted to config.toml. Every write is broadcast so the other windows
 * (palette / main / toast each have their own JS context) stay in sync. The shell broadcasts
 * hand edits of the file the same way (lib.rs watch_config); a key removed there falls back
 * to its default, as it would on the next launch.
 */
function tauriConfigStore(initial: KitConfig, defaults: KitConfig): ConfigStore {
  let current = initial;
  const subs = new Set<(c: KitConfig) => void>();
  const notify = () => subs.forEach((cb) => cb(current));
  void listen<string>('config:changed', (e) => {
    const text = e.payload;
    if (text === stringifyConfig(current)) return;
    try {
      current = parseConfig(text, defaults);
    } catch (err) {
      console.warn('[kit] config.toml change ignored, it does not parse', err);
      return;
    }
    notify();
  });
  return {
    get: () => current,
    async update(fn) {
      current = fn(current);
      notify();
      const text = stringifyConfig(current);
      await invoke('config_write', { contents: text });
      await emit('config:changed', text);
    },
    subscribe(cb) {
      subs.add(cb);
      return () => subs.delete(cb);
    },
  };
}

export async function createTauriHost(): Promise<Host> {
  const platform = detectPlatform();
  const config = tauriConfigStore(await loadConfig(platform), configDefaults(platform));
  return {
    platform,
    locale: config.get().general.locale,
    // readText rejects when the clipboard is empty or holds non-text (image, files)
    readClipboard: () => readText().catch(() => ''),
    writeClipboard: (text) => writeText(text),
    // native "Save as" in Rust; bytes go as the raw IPC body (no JSON number arrays)
    saveFile: async (name, data) => {
      await invoke('save_file', new Uint8Array(await data.arrayBuffer()), { headers: { 'x-file-name': encodeURIComponent(name) } });
    },
    // the webview's own file picker: no fs permission needed, the file never leaves the process
    openFile: () => pickFile(),
    notify: (message) => void invoke('notify', { message }),
    openFull: (toolId, input) => void invoke('open_full', { toolId, input }),
    close: () => void invoke('hide_window'),
    config,
    theme: configThemeStore(config),
    onActivate(cb) {
      const unlisten = listen('palette:show', () => cb());
      return () => void unlisten.then((f) => f());
    },
    // Settings › Appearance › Import: themes.toml next to config.toml; every window reloads on change
    userThemes: {
      read: () => invoke<string>('themes_read'),
      async write(contents) {
        await invoke('themes_write', { contents });
        await emit('themes:changed');
      },
      subscribe(cb) {
        const unlisten = listen('themes:changed', () => cb());
        return () => void unlisten.then((f) => f());
      },
    },
    // <config>/pipelines/*.toml — kit-core parses them, Rust only reads/writes the files
    pipelines: {
      list: () => invoke<{ file: string; source: string }[]>('pipelines_list'),
      async write(name, contents) {
        await invoke('pipeline_write', { name, contents });
        await emit('pipelines:changed');
      },
      async remove(name) {
        await invoke('pipeline_delete', { name });
        await emit('pipelines:changed');
      },
      subscribe(cb) {
        const unlisten = listen('pipelines:changed', () => cb());
        return () => void unlisten.then((f) => f());
      },
      openFolder: () => void invoke('open_config_folder', { sub: 'pipelines' }),
      dir: await invoke<string>('pipelines_dir_display').catch(() => undefined),
    },
    // <config>/tools/*.ts — compiled and run in kit-core's QuickJS sandbox, never in this realm
    plugins: {
      list: () => invoke<{ file: string; source: string }[]>('plugins_list'),
      async write(name, contents) {
        await invoke('plugin_write', { name, contents });
        await emit('plugins:changed');
      },
      async remove(name) {
        await invoke('plugin_delete', { name });
        await emit('plugins:changed');
      },
      subscribe(cb) {
        const unlisten = listen('plugins:changed', () => cb());
        return () => void unlisten.then((f) => f());
      },
      openFolder: () => void invoke('open_config_folder', { sub: 'tools' }),
      dir: await invoke<string>('plugins_dir_display').catch(() => undefined),
    },
    // kit add: the only network call in Kit, made after the consent dialog. CSP connect-src allows
    // exactly this origin; kit-core verifies the ed25519 signature + sha256 before anything is written.
    kitTools: {
      async fetch(path) {
        const res = await fetch(new URL(path, KIT_TOOLS_BASE), {
          redirect: 'error',
          cache: 'no-store',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(15_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} ${path}`);
        return new Uint8Array(await res.arrayBuffer());
      },
    },
    configPath: await invoke<string>('config_path_display').catch(() => undefined),
    openConfigFolder: () => void invoke('open_config_folder', { sub: '' }),
    // Rust registers the new shortcut before dropping the old one, so a refused combo changes nothing
    setHotkey: (accelerator) => invoke('hotkey_set', { accelerator }),
    onOpenFull(cb) {
      void invoke<FullPayload | null>('pending_full').then((p) => p && cb(p.toolId, p.input));
      const unlisten = listen<FullPayload>('open-full', (e) => cb(e.payload.toolId, e.payload.input));
      return () => void unlisten.then((f) => f());
    },
    // macOS keeps native traffic lights (overlay title bar); Windows/Linux draw caption buttons
    ...(platform === 'mac'
      ? {}
      : {
          windowControls: {
            minimize: () => void getCurrentWindow().minimize(),
            toggleMaximize: () => void getCurrentWindow().toggleMaximize(),
            close: () => void invoke('hide_window'),
          },
        }),
    now: () => new Date(),
  };
}

interface FullPayload {
  toolId: string;
  input: string;
}

function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const el = document.createElement('input');
    el.type = 'file';
    el.addEventListener('change', () => resolve(el.files?.[0] ?? null), { once: true });
    el.addEventListener('cancel', () => resolve(null), { once: true });
    el.click();
  });
}
