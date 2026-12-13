# Chromaflow

A procedural WebGL background studio built on the Toolcraft starter. Six presets
(Plasma Silk, Aurora Veil, Liquid Chrome, Nebula Drift, Glass Ripple,
Hyperspace) are shaped by palette, field and finish controls, animated on an
8-second seamless loop, and exported as PNG up to 8K.

## Run it locally

Requires Node.js 20 or newer (`node -v`) and npm (`npm -v`).

```bash
cd studio
npm ci            # or: npm install
npm run dev
```

Open the URL the dev server prints — `http://localhost:3002` by default. If that
port is taken, the script picks the next free one and remembers it in
`.toolcraft/server-port.json`. Opening the same project again while it is
already running just prints the existing URL.

Reopening the browser tab later: run `npm run dev` again. It reuses the saved
port, or reports that the app is already running.

If you want a fixed port, pass it explicitly:

```bash
TOOLCRAFT_DEV_PORT=4000 npm run dev
```

### Stopping and restarting

Stop the server with `Ctrl+C`. If a stale process still holds the saved port,
reclaim it with:

```bash
npm run dev:restart
```

### Production build

```bash
npm run build      # typecheck + static build into dist/
npm run preview    # serve the built app locally
```

## Common commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local dev server |
| `npm run dev:restart` | Reclaim the saved port and restart |
| `npm run build` | Typecheck, then build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | TypeScript project check |
| `npm test` | Docs, integrity, script and unit suites |
| `npm run test:browser` | Playwright browser acceptance (downloads Chromium) |
| `npm run ai:check` | Code-health and line-budget check |

## Troubleshooting

- **`npm ci` fails with `npm: command not found`** — you are in the repository
  root; run the commands inside `studio/`.
- **Blank canvas or a WebGL2 message** — the renderer needs WebGL2. Enable
  hardware acceleration in the browser, and avoid software-rendering fallbacks
  when checking performance.
- **The page says it needs a wider window** — the studio is a desktop surface;
  use a window at least 1024 px wide.

## Layout

- `src/app/gl/` — the renderer: `gl-shaders.ts` (GLSL passes), `gl-renderer.ts`
  (GPU plumbing), `presets.ts` (looks and palette mapping), `gl-export.ts`
  (runtime artifact rendering).
- `src/app/app-schema.ts` — controls, sections, canvas and timeline setup.
- `src/app/app-acceptance-data.ts` — acceptance rows and browser test mapping.
- `public/toolcraft/cover.png` — app cover with `app-cover.json` and
  `app-cover-state.json`.
