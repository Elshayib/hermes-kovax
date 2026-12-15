# Contributing to KovaX

Thanks for helping improve KovaX. Bug reports, scenario tuning ideas, documentation fixes and
focused pull requests are welcome.

## Ground rules

- KovaX is **local-first and offline by design**: no network calls, telemetry, accounts, remote
  assets, shell commands or background processes in runtime code.
- No runtime dependencies. Python uses the standard library plus the host Hermes APIs; the Desktop
  half uses only `@hermes/plugin-sdk` and React.
- The Desktop surface stays inside the public plugin SDK: no `eval`, `new Function`, dynamic
  imports, remote imports, prototype patching or app DOM access.
- `desktop/plugin.js` is generated from `src/desktop/*.js` — never hand-edit it; run
  `python build.py` after source changes and commit the regenerated file.
- Keep tests deterministic and offline. Do not commit caches, local databases, `node_modules` or
  harness build output.

## Development setup

Prerequisites:

- Node.js 22+ for the JavaScript tests.
- Python 3.11+ for the Python tests and build script.
- Hermes Desktop with the Desktop Plugin SDK for live testing, and the Hermes CLI for
  `hermes plugins validate` / `hermes plugins doctor`.

```bash
# Python test-only dependencies (fastapi, httpx, pyyaml)
python -m pip install -r requirements-test.txt

# Build the Desktop bundle
python build.py            # writes desktop/plugin.js
python build.py --check    # fails if the committed bundle is stale

# JavaScript tests (core, scenarios, cursor fallback, app flow)
npm test

# Python tests
python -m unittest discover -s tests/python -t . -v
python -m unittest discover -s tests/integration -t . -v

# Hermes plugin gates
hermes plugins doctor . --ci
hermes plugins validate . --install-deps --json
```

Useful environment variables:

- `UPDATE_FIXTURES=1` — regenerate `tests/integration/fixtures/reference_summaries.json` after an
  intentional engine/scoring change (default test runs compare only, never write).
- `PYTHONDONTWRITEBYTECODE=1` — avoid writing `__pycache__` while running tests.

## Project layout

- `src/desktop/core.js` — pure deterministic engine (no DOM, no imports).
- `src/desktop/render.js` — WebGL2 renderer, Canvas2D HUD, synthesized WebAudio.
- `src/desktop/app.js` — React UI, plugin SDK registration, input/perf loop.
- `src/desktop/header.js` — the only source file with import statements.
- `kovax_*.py`, `tools.py`, `schemas.py`, `__init__.py` — Python backend, agent tools and slash
  command.
- `dashboard/plugin_api.py` — FastAPI routes under `/api/plugins/kovax/*`.
- `data/scenarios.json`, `data/routines.json` — built-in content.
- `docs/` — engine, contracts, parity, test, perf and compliance notes plus screenshots.
- `tests/` — JS engine/scenario/app-flow tests and Python unit/integration tests.

## Pull request expectations

- Keep changes focused and explain the user-visible effect.
- Add or update tests for behavior changes; all suites and `python build.py --check` must pass.
- Update `CHANGELOG.md` under the unreleased section for notable changes.
- Do not include personal paths, credentials, secrets or private machine details in code, docs or
  screenshots.
- Link the issue or motivation in the PR description.

## Reporting security issues

Do not open a public issue for a security problem. Follow [SECURITY.md](SECURITY.md) and use
GitHub's private vulnerability reporting.

By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
