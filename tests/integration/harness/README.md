# KovaX QA browser harness (not part of the shipped plugin)

Used to capture genuine rendered screenshots (`docs/screenshots/01–09.png`) and real WebGL2
draw-call/perf numbers when live Hermes Desktop cannot be automated safely (see
`docs/TEST_REPORT.md` §3). It is **not** a mockup: it loads the real generated `desktop/plugin.js`
unmodified, real React/ReactDOM from the local Hermes Desktop `node_modules`, the real FastAPI
backend router (`dashboard/plugin_api.py` via the shared core), and real WebGL2.

What is stubbed/replaced:
- `@hermes/plugin-sdk`: `stub-sdk.js` supplies `Button`, `Badge`, `Codicon` facades, area
  constants and `host.navigate/notify`.
- Host context: `entry.js` supplies `register*`, `onRequest`, `onDispose`, `storage`
  (localStorage), `rest` (fetch → `/api/plugins/kovax/*`), `setTimeout/setInterval`,
  `addEventListener`.
- `harness.css`: concrete dark values for the ~20 Hermes `--ui-*` tokens the plugin uses
  (light/dark Hermes theme switching itself is not exercised).
- `harness.html`: pointer-lock shim (headless Chromium has no real pointer lock) and WebGL2/rAF
  instrumentation (`window.__KOVAX_GLSTATS`).
- `serve.py`: temp `HERMES_HOME`/`KOVAX_DATA_DIR`, seeded through the real API with the 32
  reference summaries, a completed benchmark, today's Daily Spark, 2 custom scenarios and a custom
  routine.

Run (needs Hermes venv Python with fastapi/uvicorn/httpx and Hermes Desktop `node_modules` for
esbuild/react):

```bash
node tests/integration/harness/build_harness.mjs
PYTHONDONTWRITEBYTECODE=1 python tests/integration/harness/serve.py --port 8765
# open http://127.0.0.1:8765/ ; drive with a browser/Playwright/CDP
```

Env overrides: `KOVAX_HERMES_DESKTOP` (dir containing `node_modules/react` + `esbuild`),
`KOVAX_HARNESS_OUT`, `KOVAX_HARNESS_DATA`, `--no-seed`. `dist/` is gitignored.
