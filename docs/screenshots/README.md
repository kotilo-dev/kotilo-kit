# Screenshots

Kotilo Kit 1.1.2, rendered from the real kit-ui components at 2× (Chromium, same engine as WebView2), English UI, fixed clock 2026-11-29 10:00 UTC. `palette.png` has transparent rounded corners; the others are full 1280×800 windows (2560×1600 px).

Regenerate them with the harness in [`apps/desktop/screenshots/`](../../apps/desktop/screenshots/README.md): `node apps/desktop/screenshots/capture.mjs`.

## README set

| File | Shows | Theme |
|---|---|---|
| `palette.png` | Palette: JWT detected on the clipboard → JWT decode suggested; recently used | Catppuccin Mocha |
| `full-window.png` | Full window: JWT decode with header, payload, time claims (valid) | Catppuccin Mocha |
| `full-window-tokyo-night.png` | Full window: JSON format, suggestion strip | Tokyo Night |
| `settings-themes.png` | Settings › Appearance: 7 theme cards, font, window | Catppuccin Mocha |
| `settings-shortcuts-nord.png` | Settings › Shortcuts: global shortcut + in-app keys | Nord |

## Wiki set (`wiki/`)

Used by the [user guide wiki](https://github.com/kotilo-dev/kotilo-kit/wiki): palette (`palette-consent`, `palette-options`, `palette-search`), tools in the full window (`full-*`), pipelines (`pipeline-menu`, `pipeline-editor`, `full-pipeline`), every Settings section (`settings-*`, `kit-add-dialog`) and one full window per theme (`theme-<id>`).

Raw URLs (for the website): `https://raw.githubusercontent.com/kotilo-dev/kotilo-kit/main/docs/screenshots/<file>`
