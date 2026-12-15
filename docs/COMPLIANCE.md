# KovaX — Hermes Plugin Compliance (`docs/COMPLIANCE.md`)

Validation was run on the final release tree with the local Hermes CLI (Hermes 1.0.3, Python
3.11.16), against the plugin tree with caches cleaned (`PYTHONDONTWRITEBYTECODE=1`; no
`__pycache__`, `.pyc` or `.pytest_cache`). Hermes core was not modified. No warnings are
suppressed; none were emitted.

> The Hermes CLI may print a benign host-environment notice when the dependency environment was
> built for a different Python minor version. That is a host notice, not a plugin validation
> finding; KovaX declares no Python dependencies.

## 1. `hermes plugins doctor . --ci`

Command: `hermes plugins doctor . --ci`
Exit code: **0**

```text
Plugin Doctor: <plugin-dir>
  manifest: kovax 1.0.0 (standalone)
  OK: runtime discovery, manifest parsing, import, and registration passed
  registrations: 6 tool(s), 0 hook(s)
```

## 2. `hermes plugins validate . --install-deps --json`

Command: `hermes plugins validate . --install-deps --json`
Exit code: **0**, stderr: empty

Top-level result: `"ok": true`, **16 checks all `ok: true`**, `"warnings": []` → **0 errors, 0
warnings**. The desktop surface check runs because `desktop/plugin.js` is present (400,726 bytes).

| # | Check | ok | detail |
|---:|---|:---:|---|
| 1 | manifest | true | plugin.yaml parses |
| 2 | manifest fields | true | name, version, description present |
| 3 | requires_hermes | true | spec `>=0.22.6` parses |
| 4 | config schema | true | not declared |
| 5 | requires_env | true | all entries UPPER_SNAKE |
| 6 | oauth | true | not declared |
| 7 | loadable | true | entry: `__init__.py`, `desktop/plugin.js` |
| 8 | python dependencies | true | none declared |
| 9 | capability probe | true | register() ran in isolation |
| 10 | declared tools | true | matches registrations |
| 11 | declared hooks | true | matches registrations |
| 12 | declared middleware | true | matches registrations |
| 13 | built-in tool collisions | true | no collisions |
| 14 | security scan | true | safe |
| 15 | no core override | true | no runtime rebinds of Hermes core |
| 16 | desktop surface | true | stays inside the plugin SDK surface |

Isolation block:

```json
{
  "verdict": "host",
  "host_ready": true,
  "reasons": [],
  "notes": [
    "dashboard backend API is served through the plugin host (buffered responses)"
  ],
  "ctx_methods": ["register_command", "register_skill", "register_tool"]
}
```

## 3. Clean-copy validation (shipped-tree proof)

A copy of the final plugin tree was made excluding `__pycache__`, `*.pyc`/`*.pyo`, `.pytest_cache`,
`dist/` (harness build), `node_modules` and `.git`.

Command: `hermes plugins validate <clean copy> --install-deps --json`
Exit code: **0**

Result: `"ok": true`, **16/16 checks ok** (same list as §2), `"warnings": []`, desktop surface ok,
same isolation block (`verdict: host`, `host_ready: true`). This proves the shipped tree without
caches or dev-only artifacts passes validation in a fresh directory.

## 4. Desktop surface lint

- `python build.py --check` embeds a local mirror of the Hermes desktop surface rules and exits
  clean: **0 forbidden constructs, 0 review cues**, bundle **400,726 bytes**.
- `tests/integration/test_hermes_surface.py` loads the real local Hermes
  `hermes_cli/plugin_validate_desktop.py` and runs the rule set:
  `desktop_surface_findings` = **0**, `desktop_review_findings` = **0**,
  `desktop_surface_hits(plugin dir)` = **0**, `desktop_surface_hits(dir, review)` = **0**
  (2 tests pass locally; both skip cleanly without a Hermes checkout).

## 5. Package hygiene and offline CI-plausible run

`tests/integration/test_package.py` asserts: required files present (including app-flow harness
files); `desktop/` contains exactly `plugin.js`, no symlinks/binaries/archives/`.pyc`; current size
**400,726 bytes** (<500 KiB target, <16 MiB cap) and byte-identical to `build.py` output with 0
warnings; import allowlist only in `header.js`; JSON valid; 32 scenarios + 9 benchmark ids + 6
routines consistent; plugin.yaml/dashboard manifest/schemas aligned; skill frontmatter valid; no
outbound network APIs in runtime source (`test_no_network_apis_in_runtime_source`); fixture covers
all 32 ids with finite values. `.gitignore` excludes Python/JS caches, `.venv`, `node_modules`,
harness `dist/`, local DB/log artifacts and OS/editor files while keeping `tests/**`,
`docs/screenshots/**` and the fixture tracked.

CI-plausible offline verification: a fresh `uv` venv with only `fastapi`, `httpx`, `pyyaml`
(Python 3.11) and `HOME`/`USERPROFILE` pointed at an empty scratch directory ran
`unittest discover -s tests/python` → **119 passed** and `-s tests/integration` → **26 run: 24
passed, 2 skipped, 0 failed** (skips are the two optional Hermes desktop lint tests). With a local
Hermes checkout present, the integration suite is **26 passed, 0 skipped, 0 failed**.

Security-relevant design properties verified by code review and tests: request bodies capped at
256 KiB with non-standard JSON constants (`NaN`/`Infinity`) rejected; SQL is fully parameterized;
share codes are length-capped, decompressed with an output cap, checksummed and normalized before
use; errors on HTTP routes return safe envelopes without internal details; the Desktop half uses
only `@hermes/plugin-sdk` and React with no `eval`, dynamic imports, remote imports, script
injection, prototype patching or app DOM access; runtime code makes no outbound network calls.

## 6. Live verification and not covered here

- **Live Hermes Desktop**: verified in the running Hermes Desktop (Hermes 1.0.3) with agent +
  Desktop halves enabled: opened KovaX from the sidebar → Quick Play → Stage; first Start click
  showed the pointer-lock retry notice; second click automatically entered Cursor mode (stock
  Hermes denies `pointerLock`); gameplay, target hits, 60 s completion, Saved/New PB results, Esc
  pause/resume, Rematch and Quit/Home update were verified; screenshots in
  `docs/screenshots/live/`. Details in `docs/TEST_REPORT.md` §4. The plain pointer-lock success
  path is harness-tested only because the host denies it.
- **Human manual QA checklist** (audio, fullscreen, light/dark themes, keyboard-only nav, every
  scenario live) is not exhaustively covered; automated/harness tests and the live Cursor-mode
  smoke pass cover the primary flows.
- Backend `POST /runs` p95 latency target is **met** (final p95 19.0–23.4 ms vs <30 ms; see
  `docs/PERF.md` §5).
