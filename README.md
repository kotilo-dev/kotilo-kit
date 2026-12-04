# Kotilo Kit

**Offline, keyboard-first developer toolbox.** Base64, JSON, JWT, timestamps, regex, hashes and more — in one window, with dev themes. No network calls, no telemetry, no clipboard history.

Goal: **clipboard → result in two keystrokes.** Copy a JWT, press `Ctrl+Shift+K`, hit `Enter` — the decoded payload is on your clipboard.

> **Status: 1.1.4.** 31 built-in tools, the CLI, the desktop palette and full window, 7 themes, pipelines (chain tools, save them as TOML) and sandboxed plugins, including signed installs from [kit-tools](https://github.com/kotilo-dev/kit-tools). Every Settings section works: general, appearance, shortcuts (change the global shortcut without a restart), clipboard detection, plugins, pipelines, privacy and about; hand edits of `config.toml` apply without a restart. See the [roadmap](#roadmap).

Part of [Kotilo](https://kotilo.dev) · **[User guide (wiki)](https://github.com/kotilo-dev/kotilo-kit/wiki)** · Türkçe: [aşağıda](#türkçe)

<p align="center">
  <img src="docs/screenshots/palette.png" width="560" alt="The Kotilo Kit palette: a JWT on the clipboard is detected and JWT decode is suggested; recently used tools below">
</p>

![The full window decoding a JWT: tool sidebar, input on the left, decoded header, payload and time claims on the right](docs/screenshots/full-window.png)

<table>
  <tr>
    <td><img src="docs/screenshots/settings-themes.png" alt="Settings › Appearance with the seven built-in themes, font and window options"></td>
    <td><img src="docs/screenshots/full-window-tokyo-night.png" alt="JSON format in the Tokyo Night theme"></td>
  </tr>
  <tr>
    <td align="center">Settings › Appearance: 7 themes, fonts, density</td>
    <td align="center">JSON format in Tokyo Night</td>
  </tr>
</table>

## Install

Installers for Windows (MSI / setup.exe), macOS (universal .dmg) and Linux (.AppImage / .deb) are attached to every [GitHub release](https://github.com/kotilo-dev/kotilo-kit/releases/latest). The MSI, setup.exe, dmg and deb are each ≤ 25 MB (the AppImage embeds WebKitGTK and is ~80 MB). All of them work offline. Each release also carries the CLI as a single file, `kotilo-kit-cli-v<version>.cjs` (Node ≥ 20).

Package manager manifests for winget, Homebrew and the AUR are attached to every release, but they are not submitted to those repositories yet, so `winget install` / `brew install` / `yay -S` do not find Kit for now.

**Windows:** the MSI and setup.exe are code-signed from `v1.1.4` on (see [Code signing policy](#code-signing-policy)); the publisher is shown as "Open Source Developer MUSTAFA SADIK". The certificate is new, so for a while SmartScreen may still warn on the download. Choose **More info › Run anyway** if you trust it. Releases up to `v1.1.3` are unsigned.

**macOS:** the dmg is not signed yet. Open the app the first time with right-click › Open. The release process is described in [`packaging/README.md`](packaging/README.md).

## Tools

<!-- tools:start -->
31 built-in tools, generated from the registry by `pnpm readme:tools`.

| Category | Tools |
|---|---|
| Encoding | `base64` Base64 · `url` URL encode · `jwt` JWT decode · `html-entity` HTML entities · `radix` Hex / text / binary · `unicode` Unicode inspector |
| Format | `json` JSON format · `json-convert` JSON ⇄ YAML ⇄ TOML ⇄ XML · `csv` CSV ⇄ JSON ⇄ Markdown · `json-types` JSON to types · `xml` XML format · `sql` SQL format |
| Text | `case` Case converter · `lines` Line tools · `diff` Text diff · `regex` Regex tester · `escape` Escape / unescape · `fake` Fake data · `count` Text counter |
| Time · Number | `timestamp` Unix timestamp · `cron` Cron expression · `duration` Duration calculator · `units` Number bases & units |
| Generate · Crypto | `uuid` UUID / ULID · `hash` Hash · `password` Password generator |
| Web · Network | `url-parse` URL parser · `query` Query string · `http-ref` HTTP status & MIME |
| Color · Visual | `color` Color converter · `theme-palette` Theme palette |
<!-- tools:end -->

Options, examples and detection rules for each tool are in [`docs/04-tool-catalog.md`](docs/04-tool-catalog.md).

## CLI

From a release, run the single-file CLI with Node: `node kotilo-kit-cli-v1.1.4.cjs base64 decode < in.txt`. In a clone of this repo, `pnpm kit …` runs the same CLI from source. Below, `kotilo kit` stands for either.

```sh
pnpm i
pnpm kit list
pnpm kit base64 decode < in.txt
echo '{"b":1,"a":2}' | pnpm kit json --sort-keys
echo 1700000000 | pnpm kit timestamp --tz Europe/Istanbul
echo '*/15 9-17 * * 1-5' | pnpm kit cron
pbpaste | pnpm kit detect            # which tool fits this input?
pnpm kit jwt --help
```

Bare words select option values (`base64 decode` = `base64 --mode decode`). `--json` prints the result with metadata. Errors go to stderr with exit code 1. Messages follow your locale (`KOTILO_LANG=tr` or `--lang tr`).

## Desktop app

Press `Ctrl+Shift+K` (`Cmd+Shift+K` on macOS) anywhere. Tools that recognize your clipboard appear under **Suggested**. `Enter` runs the selected one and puts the result on the clipboard. `Ctrl+Enter` opens the tool in the full window, `Tab` shows its options, and `Alt+letter` switches an option. `Ctrl+1…9` runs a row directly. Clipboard detection asks for consent on first launch, and no clipboard content is ever stored. The full window (tray › Open, or `Ctrl+Enter` from the palette) has every tool in a sidebar with live input → output. `Ctrl+K` searches, and pasting recognized content into the search opens the matching tool. `Ctrl+Shift+C` copies the output and `Ctrl+L` clears the input.

Settings (gear icon in the full window) has eight sections: General, Appearance, Shortcuts, Clipboard detection, Plugins, Pipelines, Privacy and About. Every setting lives in one file, `<config>/config.toml`; you can also edit it by hand and Kit applies the change within about a second. The [wiki](https://github.com/kotilo-dev/kotilo-kit/wiki) walks through every screen.

## Pipelines and plugins

A **pipeline** chains tools: the output of one step is the input of the next. Build one in the full window (output panel › "Add to pipeline", or Settings › Pipelines) or write the TOML file yourself in `<config>/pipelines/`. Pipelines appear next to the tools and run from the CLI by name:

```toml
# <config>/pipelines/b64-json.toml  →  pbpaste | kotilo kit b64-json
name = "b64-json"

[[steps]]
tool = "base64"
opts = { mode = "decode" }

[[steps]]
tool = "json"
opts = { sortKeys = true }
```

A **plugin** is one `defineTool` file in `<config>/tools/*.ts`. Kit strips the types and runs it in a QuickJS sandbox with no network, file system or DOM, a CPU budget and a memory cap. Settings › Plugins lists, disables and removes plugins.

```sh
kotilo kit add slug    # install from kit-tools: asks every time, verifies the ed25519 signature
```

`kit add` (or Settings › Plugins › "Add from kit-tools…") is the only network call Kit ever makes. It downloads a signed index from `kotilo.dev/kit-tools`, checks the signature against the key built into the app, and checks the tool file's sha256 before anything is written.

`<config>` is `~/.config/kotilo/kit` (Windows: `%APPDATA%\kotilo\kit`).

## Writing a tool

Every tool — built-in or plugin — is one `defineTool` module. `run` is a pure function. The UI is declared through `options`, and tools never contain React or HTML.

```ts
import { defineTool } from '@kotilo/kit-core';

export default defineTool<{ mode: 'encode' | 'decode' }>({
  id: 'rot13',
  category: 'encoding',
  name: { en: 'ROT13', tr: 'ROT13' },
  description: { en: 'Rotate letters by 13', tr: 'Harfleri 13 kaydır' },
  detect: () => 0,
  options: [{ key: 'mode', type: 'segmented', values: ['encode', 'decode'], default: 'encode', hotkey: 'm' }],
  run: (input) => ({ output: input.replace(/[a-z]/gi, (c) => /* … */ c) }),
  examples: [{ input: 'abc', output: 'nop' }],
});
```

Clock, time zone and randomness come from `ctx` (`ctx.now`, `ctx.tz`, `ctx.random`), so every tool is deterministic under test. ESLint blocks network, DOM, `fs`, `Date.now()` and `Math.random()` inside tools.

## Development

```sh
pnpm i
pnpm test                              # vitest: core, tools, tools-spec tables, detect fixtures, i18n, CLI
pnpm lint                              # eslint + tsc
pnpm --filter @kotilo/kit-cli build    # apps/cli/dist/kotilo.cjs (single file)
pnpm dev                               # desktop app in Tauri dev mode: hidden palette window + tray
pnpm build:desktop                     # desktop release build
```

The desktop app needs the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```
packages/kit-core    defineTool, registry + search, detect, i18n (EN/TR), config (TOML)
packages/kit-tools   built-in tools: src/<category>/<id>.ts
packages/kit-themes  docs/05-themes.toml → --kit-* CSS variables
packages/kit-ui      React: palette, full window, Settings, pipeline editor, toast; Host interface (shell adapter)
apps/desktop         Tauri shell: windows, global shortcut, tray, clipboard
apps/cli             kotilo kit …
tools-spec/          per-tool acceptance tables read by the tests
docs/                requirements, design, architecture, catalog, themes
```

Contributing: one tool per PR — `src/<category>/<id>.ts`, i18n entries in `packages/kit-core/i18n/{en,tr}.json`, a `tools-spec/<id>.json` table, and a detect fixture. See the checklist in [`docs/04-tool-catalog.md`](docs/04-tool-catalog.md).

## Roadmap

| Phase | Scope |
|---|---|
| **K0** ✓ | Monorepo, `kit-core`, P1 tools, CLI |
| **K1** ✓ | Tauri shell: hidden window, global shortcut, clipboard, tray, palette window |
| **K2** ✓ | Full window: category tree, tool panel, suggestion strip, status bar; all 1.0 tools |
| **K3** ✓ | Theme system: 7 themes (Catppuccin, Gruvbox, Tokyo Night, Everforest, Nord, Rosé Pine, Dracula), settings, contrast CI |
| **K4** ✓ | Packaging (winget, AUR, Homebrew), generated tool list, GitHub releases → 1.0 tag |
| **K5** ✓ (1.1) | Pipelines, plugin loader, `kit add` + signed [`kit-tools`](https://github.com/kotilo-dev/kit-tools) repo |
| 1.1.1 – 1.1.3 ✓ | Every Settings section, hand edits of `config.toml` applied live, new app icon, layout and wording fixes |
| 1.1.4 ✓ | Code-signed Windows installers (MSI, setup.exe) |
| Next | Submit to winget, Homebrew and the AUR; macOS signing |

## Code signing policy

Windows releases from `v1.1.4` on are signed with a Certum Open Source Code Signing certificate issued to "Open Source Developer MUSTAFA SADIK" (issuer: Certum Code Signing 2021 CA), with an RFC 3161 timestamp so signatures stay valid after the certificate expires. Releases up to and including `v1.1.3` are unsigned. macOS and Linux packages are not code-signed by this project yet. The CLI (`kotilo-kit-cli-v<version>.cjs`) is a Node.js script, which Authenticode does not cover.

- **What is signed:** the MSI and the setup.exe, and every executable and library inside them: `kotilo-kit.exe`, the uninstaller and the installer's NSIS plugins.
- **Builds:** a `v*` tag runs the release workflow on GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)), which builds all platforms into a draft release. The Windows installers are then rebuilt from the same tagged commit on the maintainer's machine and signed there ([`scripts/release-windows-signed.ps1`](scripts/release-windows-signed.ps1)), because the certificate's key lives in Certum's cloud (SimplySign) and is unlocked with a one-time code from the maintainer's phone. The script refuses to upload unless the tree matches the tag exactly, and checks every signed file before it replaces the draft's unsigned Windows assets.
- **Committers and reviewers:** [@xmsadik](https://github.com/xmsadik). Changes from other contributors are reviewed by a committer before they are merged.
- **Approvers:** [@xmsadik](https://github.com/xmsadik) is the only person who can sign; each signing session needs the one-time code from the phone.
- **Team security:** everyone with write access to the repository uses multi-factor authentication; the signing key never leaves Certum's cloud service and is not a CI secret.

**Privacy:** this program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. The only network call is `kit add` (CLI) or Settings › Plugins › "Add from kit-tools…", which downloads the signed tool index and the chosen tool from `kotilo.dev/kit-tools` and asks every time. There is no telemetry, no update check and no clipboard history.

## Türkçe

Kotilo Kit; base64, JSON, JWT, zaman damgası, regex, hash gibi günlük dönüşümleri **tamamen çevrimdışı**, tek pencerede ve dev temalarıyla yapan açık kaynak bir araç kutusu. Arayüz ve hata metinleri EN/TR. Türkçe büyük/küçük harf dönüşümü (İ/ı) ve sıralama `tr-TR` kurallarıyla yapılıyor. Pipeline'larla araçları zincirleyebilir, sandbox'ta çalışan eklentiler ekleyebilirsin; `kotilo kit add <ad>` imzalı [kit-tools](https://github.com/kotilo-dev/kit-tools) deposundan kurar (Kit'in yaptığı tek ağ çağrısı, her seferinde onay ister). Spec belgeleri (`docs/`) Türkçe.

## License

[MIT](LICENSE) © 2026 Kotilo
