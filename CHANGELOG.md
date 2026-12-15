# Changelog

All notable changes to KovaX are documented here. The format follows Keep a Changelog and the project uses Semantic Versioning.

## [1.0.0] — 2026-12-15

First public release.

### Added
- Native Hermes plugin (manifest v2) with Python agent half, FastAPI backend, bundled `aim-training` skill, `/aim` command and six agent tools.
- Unified Desktop half: full-page `/kovax` route, sidebar entry, command-palette actions, pointer-lock input with automatic Cursor-mode fallback when a host blocks pointer lock, WebGL2 renderer, canvas HUD, synthesized audio.
- 32 original scenarios across 9 archetypes (static, flick, popcorn, switch, smooth tracking, reactive tracking, strafe tracking, reflex, perception) with orb, diamond and humanoid (head/body) targets.
- 9-task benchmark with nine original tiers and resumable attempts; six built-in routines plus custom routines; deterministic Daily Spark with streaks.
- Custom Lab with validated tuning, share codes (`KVX1-…`), import preview and save.
- Per-run analytics (accuracy, KPS, SPM, TTK, precision, headshots, over/underflicks, reaction time, tracking error/smoothness, per-second momentum), 8-axis skill profile, PBs, weekly goal, achievements, insights and rule-based coaching plans.
- Settings: cm/360 sensitivity, DPI, per-axis multipliers, FOV, simulated input lag, crosshair editor, themes, colour-vision palettes, audio mixer, HUD toggles, resolution/FPS cap, focus mode.
- Local SQLite persistence, export bundle, offline-first UI with clear backend-off state.

### Known limits
- Frame rate is capped by the host display's refresh rate (60 FPS on the 60 Hz validation machine; 240 FPS requires a 240 Hz display and capable GPU). The simulation runs at a fixed 240 Hz step.
- Stock Hermes Desktop denies the `pointerLock` permission; KovaX automatically enters Cursor mode (fixed camera, OS pointer aims). On such hosts the first run needs two Start clicks (raw attempt, then plain attempt → Cursor mode); later runs and Rematch need one click. The plain pointer-lock success path is verified by the test harness only.
- No online accounts, global leaderboards, multiplayer, Workshop, map editor, replay/ghost, or controller support in 1.0.0 (see `docs/PARITY.md`).
