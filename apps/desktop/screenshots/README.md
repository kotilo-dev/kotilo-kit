# Screenshot harness

Renders the real `FullWindow` / `Palette` from kit-ui with an in-memory Host (fixed clock 2026-11-29T10:00Z, UTC, English, no network) in headless Chrome at 2x.

```
node apps/desktop/screenshots/capture.mjs                      # every shot -> docs/screenshots (+ wiki/)
node apps/desktop/screenshots/capture.mjs --out /tmp/shots full-window palette
```

- Needs Chrome (`CHROME` env var overrides `C:\Program Files\Google\Chrome\Application\chrome.exe`).
- `capture.mjs` starts the desktop Vite dev server on a free port, drives Chrome over CDP, waits for `window.__shotReady`, and writes PNGs. Full windows are 1280x800 (2560x1600 px), the palette 720x480 with a transparent background.
- README shots (`palette`, `full-window`, `full-window-tokyo-night`, `settings-themes`, `settings-shortcuts-nord`) go to `<out>/`, all others to `<out>/wiki/`.
- The first run is slow (Vite compiles everything on first load).

## Adding a shot

Add an entry to `SHOTS` in `shots.tsx`: `view`, optional `theme`, `config` tweak, `clipboard`, `open: [toolId, input]`, `pipelines`/`plugins` (name -> file source) and `steps` (`click`, `text`, `set`, `key`, `waitText`, `wait`). If it belongs in the README set, also add the name to `README` in `capture.mjs`. `kitTools.fetch` always rejects; the capture warns if the page requests anything outside the dev server.
