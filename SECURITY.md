# Security

KovaX is a local-first, offline game plugin for Hermes. It has no accounts, no network calls, no telemetry, no shell commands, and no background processes. All game data stays in `plugin-data/kovax/kovax.db` and the Desktop app's namespaced plugin storage.

## Reporting

Please use GitHub's private vulnerability reporting on the repository (Security tab → “Report a vulnerability”) or open a private security advisory rather than a public issue. Include the affected version, reproduction steps, and impact.

## Scope

In scope:
- The Python plugin package (`__init__.py`, `tools.py`, `kovax_*.py`, `dashboard/plugin_api.py`).
- The Desktop half (`desktop/plugin.js`, generated from `src/desktop/`).

Out of scope:
- Hermes core, Electron, Chromium, FastAPI, or SQLite vulnerabilities (report those upstream).
- Cheating in local scores: the database belongs to the player; leaderboards are local and not a security boundary.

## Design notes

- HTTP routes are mounted only behind Hermes's dashboard auth. Request bodies are capped (256 KiB) and validated; unknown fields are ignored or rejected. SQL is parameterized. Share codes are size-capped, decompressed with an output cap, checksummed, and normalized before use.
- The Desktop half uses only `@hermes/plugin-sdk` and React, with no `eval`, dynamic imports, remote imports, script injection, prototype patching, or app DOM access.
- The plugin imports only documented Hermes plugin APIs and never patches core modules or functions.
