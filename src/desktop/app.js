// ===========================================================================
// KovaX Desktop app — module scope.
// No imports here (header.js is the only import block). Every module-level
// name is prefixed KX_ / Kovax / KOVAX_ (shared bundle scope).
// ===========================================================================

const KOVAX_ID = 'kovax'
const KOVAX_NAME = 'KovaX'
const KOVAX_ROUTE = '/kovax'

const KOVAX_NAV = [
  { id: 'play', label: 'Play', icon: 'home' },
  { id: 'scenarios', label: 'Scenarios', icon: 'list-unordered' },
  { id: 'routines', label: 'Routines', icon: 'checklist' },
  { id: 'benchmark', label: 'Benchmark', icon: 'milestone' },
  { id: 'progress', label: 'Progress', icon: 'graph' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'lab', label: 'Custom Lab', icon: 'beaker' },
  { id: 'settings', label: 'Settings', icon: 'settings-gear' }
]

const KX_VIEW_IDS = ['play', 'scenarios', 'scenario', 'routines', 'benchmark', 'progress', 'history', 'lab', 'settings']
// Views that are safe to restore from ui_v1 (never the transient scenario detail or a live game).
const KX_UI_VIEWS = ['play', 'scenarios', 'routines', 'benchmark', 'progress', 'history', 'lab', 'settings']
// Deterministic Quick Play shortlist: one or two built-ins from each archetype/category.
const KX_QUICKPLAY_IDS = ['static-grid', 'popcorn-rush', 'flick-gate', 'micro-flick', 'smooth-orbit', 'switchyard', 'strafe-duel', 'reflex-gate', 'color-match']
const KX_RUN_MODES = ['free', 'daily', 'benchmark', 'routine']
const KX_CATEGORIES = ['clicking', 'flicking', 'tracking', 'switching', 'precision', 'reaction', 'speed', 'perception']
const KX_CATEGORY_LABELS = {
  clicking: 'Clicking', flicking: 'Flicking', tracking: 'Tracking', switching: 'Switching',
  precision: 'Precision', reaction: 'Reaction', speed: 'Speed', perception: 'Perception'
}
const KX_PILLARS = ['flicking', 'clicking', 'tracking', 'switching', 'precision', 'reaction', 'speed', 'consistency']
const KX_PILLAR_LABELS = {
  flicking: 'Flicking', clicking: 'Clicking', tracking: 'Tracking', switching: 'Switching',
  precision: 'Precision', reaction: 'Reaction', speed: 'Speed', consistency: 'Consistency'
}
const KX_KIND_LABELS = {
  static: 'Static', flick: 'Flick', popcorn: 'Popcorn', switch: 'Switch', track_smooth: 'Smooth tracking',
  track_reactive: 'Reactive tracking', strafe_track: 'Strafe tracking', reflex: 'Reflex', perception: 'Perception'
}
const KX_TIERS = ['Dormant', 'Spark', 'Ember', 'Flare', 'Pulse', 'Vector', 'Nova', 'Zenith', 'Singularity']
const KX_DURATIONS = [{ s: 15, label: '15s' }, { s: 30, label: '30s' }, { s: 60, label: '60s' }, { s: 120, label: '120s' }, { s: 0, label: 'Endless' }]
const KX_ROUTINE_DURATIONS = [15, 30, 45, 60, 90, 120]
const KX_FPS_CAPS = ['display', '60', '120', '144', '165', '240', '360']
const KX_RES_IDS = ['auto', '50', '75', '100']
const KX_THEME_IDS = ['midnight', 'slate', 'ember', 'mint', 'contrast']
const KX_THEMES = [
  { id: 'midnight', label: 'Midnight' }, { id: 'slate', label: 'Slate' }, { id: 'ember', label: 'Ember' },
  { id: 'mint', label: 'Mint' }, { id: 'contrast', label: 'Contrast (high contrast)' }
]
const KX_XHAIR_IDS = ['cross', 'dot', 'circle', 't', 'hybrid']
const KX_XHAIR_LABELS = { cross: 'Cross', dot: 'Dot', circle: 'Circle', t: 'T', hybrid: 'Hybrid' }
const KX_PROGRESS_RANGES = [{ d: 7, label: '7 days' }, { d: 30, label: '30 days' }, { d: 90, label: '90 days' }, { d: 0, label: 'All time' }]

// Game-content colours (target/cue palettes, arenas). These are the game's
// own palette, NOT UI chrome — UI chrome uses var(--ui-*) tokens only.
const KX_PALETTES = {
  standard: {
    label: 'Standard',
    target: ['#22d3ee', '#fbbf24', '#fb7185', '#a3e635'],
    cue: ['#60a5fa', '#fb923c', '#f472b6', '#4ade80']
  },
  deuteranopia: {
    label: 'Deuteranopia',
    target: ['#4c9aff', '#ffb020', '#ffe066', '#e879f9'],
    cue: ['#3b82f6', '#f59e0b', '#fde047', '#f472b6']
  },
  protanopia: {
    label: 'Protanopia',
    target: ['#60a5fa', '#fbbf24', '#f8fafc', '#c084fc'],
    cue: ['#3b82f6', '#f59e0b', '#fafafa', '#d946ef']
  },
  tritanopia: {
    label: 'Tritanopia',
    target: ['#ef4444', '#e879f9', '#5fe3d0', '#f1f5f9'],
    cue: ['#dc2626', '#d946ef', '#2dd4bf', '#f8fafc']
  },
  custom: { label: 'Custom', target: null, cue: null }
}
const KX_PALETTE_IDS = ['standard', 'deuteranopia', 'protanopia', 'tritanopia', 'custom']

const KX_CSS = `
.kvx-root,.kvx-root *{box-sizing:border-box}
.kvx-root{position:relative;display:flex;height:100%;width:100%;min-height:0;overflow:hidden;background:var(--ui-bg-chrome);color:var(--ui-text-primary);font-family:inherit;font-size:13px;line-height:1.45}
.kvx-root button{font:inherit}
.kvx-root button:focus-visible,.kvx-root input:focus-visible,.kvx-root select:focus-visible,.kvx-root textarea:focus-visible{outline:2px solid var(--ui-accent);outline-offset:1px}
.kvx-rail{display:flex;flex-direction:column;gap:2px;padding:10px 8px;width:152px;flex:0 0 auto;border-right:1px solid var(--ui-stroke-tertiary);background:var(--ui-bg-elevated);overflow-y:auto}
.kvx-brand{display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px;padding:4px 8px 10px;color:var(--ui-text-primary);white-space:nowrap}
.kvx-brand .kvx-dotmark{width:8px;height:8px;border-radius:50%;background:var(--ui-accent);flex:0 0 auto}
.kvx-nav{display:flex;align-items:center;gap:8px;height:32px;padding:0 10px;border:0;background:transparent;color:var(--ui-text-secondary);border-radius:4px;cursor:pointer;font-size:13px;text-align:left;white-space:nowrap}
.kvx-nav:hover{background:var(--ui-row-hover-background,var(--ui-bg-quaternary));color:var(--ui-text-primary)}
.kvx-nav.on{background:var(--ui-row-active-background,var(--ui-bg-quaternary));color:var(--ui-accent);font-weight:600}
.kvx-rail-foot{margin-top:auto;padding:8px 8px 2px;border-top:1px solid var(--ui-stroke-tertiary);color:var(--ui-text-tertiary);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kvx-main{flex:1;min-width:0;min-height:0;overflow-y:auto;padding:20px 24px 40px}
.kvx-main.kvx-noscroll{overflow:hidden;padding:0;display:flex}
.kvx-head{display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap}
.kvx-head .kvx-grow{min-width:120px}
.kvx-h1{font-size:20px;font-weight:650;margin:0;letter-spacing:-0.01em}
.kvx-h2{font-size:14px;font-weight:600;margin:0 0 8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.kvx-sub{color:var(--ui-text-tertiary);font-size:12px}
.kvx-small{font-size:11px}
.kvx-muted{color:var(--ui-text-tertiary)}
.kvx-dim{color:var(--ui-text-secondary)}
.kvx-num{font-variant-numeric:tabular-nums}
.kvx-big{font-size:28px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}
.kvx-mid{font-size:17px;font-weight:650;line-height:1.15;font-variant-numeric:tabular-nums}
.kvx-card{background:var(--ui-bg-elevated);border:1px solid var(--ui-stroke-tertiary);border-radius:8px;padding:14px;min-width:0}
.kvx-card.kvx-click{cursor:pointer;transition:border-color 120ms ease,background-color 120ms ease}
.kvx-card.kvx-click:hover{border-color:var(--ui-stroke-secondary);background:color-mix(in srgb,var(--ui-bg-elevated) 88%,var(--ui-accent))}
.kvx-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.kvx-grid.kvx-g2{grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}
.kvx-grid.kvx-g4{grid-template-columns:repeat(auto-fill,minmax(170px,1fr))}
.kvx-cols{display:grid;gap:12px;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);align-items:start}
.kvx-row{display:flex;align-items:center;gap:8px}
.kvx-row.kvx-wrap{flex-wrap:wrap}
.kvx-row.kvx-between{justify-content:space-between}
.kvx-row.kvx-top{align-items:flex-start}
.kvx-col{display:flex;flex-direction:column;gap:8px;min-width:0}
.kvx-grow{flex:1;min-width:0}
.kvx-tag{display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:3px;font-size:10.5px;font-weight:600;background:var(--ui-bg-quaternary);color:var(--ui-text-secondary);white-space:nowrap;vertical-align:middle}
.kvx-tag.kvx-accent{background:color-mix(in srgb,var(--ui-accent) 20%,transparent);color:var(--ui-accent)}
.kvx-tag.kvx-good{color:var(--ui-green)}
.kvx-tag.kvx-warn{color:var(--ui-orange)}
.kvx-tag.kvx-bad{color:var(--ui-red)}
.kvx-tag.kvx-info{color:var(--ui-blue)}
.kvx-tag.kvx-vio{color:var(--ui-purple)}
.kvx-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--ui-stroke-secondary);background:var(--ui-bg-quaternary);color:var(--ui-text-primary);border-radius:4px;padding:5px 11px;font-size:12px;font-weight:500;cursor:pointer;white-space:nowrap;line-height:1.4}
.kvx-btn:hover{background:var(--ui-control-hover-background,var(--ui-row-hover-background,var(--ui-bg-quaternary)))}
.kvx-btn:active{background:var(--ui-row-active-background,var(--ui-bg-quaternary))}
.kvx-btn:disabled{opacity:0.45;cursor:default}
.kvx-btn.kvx-primary{background:var(--ui-accent);border-color:var(--ui-accent);color:var(--ui-bg-chrome);font-weight:650}
.kvx-btn.kvx-primary:hover{background:color-mix(in srgb,var(--ui-accent) 86%,var(--ui-text-primary));border-color:var(--ui-accent)}
.kvx-btn.kvx-ghost{background:transparent;border-color:transparent;color:var(--ui-text-secondary)}
.kvx-btn.kvx-ghost:hover{background:var(--ui-row-hover-background,var(--ui-bg-quaternary));color:var(--ui-text-primary)}
.kvx-btn.kvx-danger{color:var(--ui-red);border-color:color-mix(in srgb,var(--ui-red) 45%,transparent);background:transparent}
.kvx-btn.kvx-danger:hover{background:color-mix(in srgb,var(--ui-red) 12%,transparent)}
.kvx-btn.kvx-big{padding:9px 18px;font-size:14px;border-radius:6px}
.kvx-btn.kvx-icon{padding:4px 6px;min-width:26px}
.kvx-pill{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--ui-stroke-tertiary);background:transparent;color:var(--ui-text-secondary);border-radius:999px;padding:3px 10px;font-size:12px;cursor:pointer;white-space:nowrap}
.kvx-pill:hover{background:var(--ui-row-hover-background,var(--ui-bg-quaternary));color:var(--ui-text-primary)}
.kvx-pill.on{background:color-mix(in srgb,var(--ui-accent) 16%,transparent);border-color:var(--ui-accent);color:var(--ui-text-primary);font-weight:600}
.kvx-pill.kvx-star.on{color:var(--ui-yellow,var(--ui-orange))}
.kvx-input,.kvx-select,.kvx-textarea{background:var(--ui-bg-editor,var(--ui-bg-chrome));border:1px solid var(--ui-stroke-tertiary);color:var(--ui-text-primary);border-radius:4px;padding:5px 8px;font:inherit;font-size:12px;font-family:inherit;min-width:0;outline:none}
.kvx-input:focus,.kvx-select:focus,.kvx-textarea:focus{border-color:var(--ui-accent)}
.kvx-select option{background:var(--ui-bg-elevated);color:var(--ui-text-primary)}
.kvx-textarea{resize:vertical;min-height:76px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;line-height:1.4}
.kvx-input.kvx-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.kvx-search{min-width:170px;flex:1;max-width:340px}
.kvx-check{accent-color:var(--ui-accent);width:14px;height:14px;margin:0;cursor:pointer}
.kvx-tgl{display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:12px;color:var(--ui-text-primary);user-select:none}
.kvx-range{accent-color:var(--ui-accent);width:100%;min-width:70px;margin:0;cursor:pointer}
.kvx-slider{display:flex;align-items:center;gap:8px;min-width:0;width:100%}
.kvx-slider .kvx-num{min-width:48px;text-align:right;font-size:11.5px;color:var(--ui-text-secondary)}
.kvx-bar{height:6px;border-radius:3px;background:var(--ui-bg-quaternary);overflow:hidden;min-width:40px}
.kvx-bar>i{display:block;height:100%;background:var(--ui-accent);border-radius:3px}
.kvx-bar.kvx-thin{height:4px}
.kvx-dots{display:inline-flex;gap:3px;align-items:center}
.kvx-dot{width:6px;height:6px;border-radius:50%;background:var(--ui-stroke-secondary);display:inline-block;flex:0 0 auto}
.kvx-dot.on{background:var(--ui-accent)}
.kvx-table{width:100%;border-collapse:collapse;font-size:12px}
.kvx-table th,.kvx-table td{padding:5px 8px;border-bottom:1px solid var(--ui-stroke-tertiary);text-align:left;white-space:nowrap}
.kvx-table th{color:var(--ui-text-tertiary);font-weight:500;font-size:11px}
.kvx-table td.kvx-r,.kvx-table th.kvx-r{text-align:right;font-variant-numeric:tabular-nums}
.kvx-table tr:last-child td{border-bottom:0}
.kvx-table tr.kvx-clickable{cursor:pointer}
.kvx-table tr.kvx-clickable:hover td{background:var(--ui-row-hover-background,var(--ui-bg-quaternary))}
.kvx-table tr.kvx-sel td{background:var(--ui-row-active-background,var(--ui-bg-quaternary))}
.kvx-scroll-x{overflow-x:auto;min-width:0}
.kvx-empty{padding:24px 16px;text-align:center;color:var(--ui-text-tertiary);border:1px dashed var(--ui-stroke-tertiary);border-radius:8px;font-size:12px}
.kvx-list{display:flex;flex-direction:column;gap:6px}
.kvx-item{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--ui-stroke-tertiary);border-radius:6px;background:var(--ui-bg-elevated);min-width:0}
.kvx-item.kvx-click{cursor:pointer}
.kvx-item.kvx-click:hover{border-color:var(--ui-stroke-secondary);background:var(--ui-row-hover-background,var(--ui-bg-elevated))}
.kvx-chart{width:100%;display:block}
.kvx-chart-wrap{width:100%;min-width:0;overflow:hidden}
.kvx-cap{display:flex;justify-content:space-between;gap:8px;color:var(--ui-text-tertiary);font-size:10.5px;margin-top:2px}
.kvx-chart .kvx-grid{stroke:var(--ui-stroke-tertiary);stroke-width:1}
.kvx-chart .kvx-axis{stroke:var(--ui-stroke-secondary);stroke-width:1}
.kvx-chart .kvx-line{fill:none;stroke:var(--ui-accent);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.kvx-chart .kvx-line.kvx-l2{stroke:var(--ui-blue)}
.kvx-chart .kvx-area{fill:color-mix(in srgb,var(--ui-accent) 16%,transparent);stroke:none}
.kvx-chart .kvx-pbline{stroke:var(--ui-orange);stroke-width:1.5;stroke-dasharray:5 4}
.kvx-chart .kvx-bar{fill:var(--ui-accent)}
.kvx-chart .kvx-bar.kvx-dimbar{fill:color-mix(in srgb,var(--ui-accent) 45%,transparent)}
.kvx-radar{display:block;margin:0 auto;max-width:100%;height:auto}
.kvx-radar .kvx-grid{fill:none;stroke:var(--ui-stroke-tertiary);stroke-width:1}
.kvx-radar .kvx-axis{stroke:var(--ui-stroke-tertiary);stroke-width:1}
.kvx-radar .kvx-shape{fill:color-mix(in srgb,var(--ui-accent) 22%,transparent);stroke:var(--ui-accent);stroke-width:2;stroke-linejoin:round}
.kvx-radar .kvx-lbl{fill:var(--ui-text-secondary);font-size:10px;font-weight:600}
.kvx-ring{display:block;max-width:100%;height:auto;margin:0 auto}
.kvx-ring .kvx-ring-bg{fill:none;stroke:var(--ui-bg-quaternary);stroke-width:9}
.kvx-ring .kvx-ring-fg{fill:none;stroke:var(--ui-accent);stroke-width:9;stroke-linecap:round}
.kvx-ring .kvx-ring-t{fill:var(--ui-text-primary);font-size:18px;font-weight:700}
.kvx-ring .kvx-ring-s{fill:var(--ui-text-tertiary);font-size:9.5px}
.kvx-spark{display:block}
.kvx-spark .kvx-sp{fill:none;stroke:var(--ui-accent);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.kvx-spark .kvx-spdot{fill:var(--ui-accent)}
.kvx-game{position:relative;display:flex;flex-direction:column;flex:1;width:100%;height:100%;min-height:0;min-width:0;overflow:hidden;background:var(--ui-bg-chrome)}
.kvx-game:fullscreen{width:100vw;height:100vh}
.kvx-arena{position:relative;flex:1;min-height:0;min-width:0;overflow:hidden;background:var(--ui-bg-chrome)}
.kvx-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.kvx-canvas.kvx-lock{cursor:none}
.kvx-overlay{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.kvx-backdrop{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;background:color-mix(in srgb,var(--ui-bg-chrome) 74%,transparent)}
.kvx-panel{width:100%;max-width:780px;max-height:100%;overflow:auto;background:var(--ui-bg-elevated);border:1px solid var(--ui-stroke-secondary);border-radius:10px;padding:20px;display:flex;flex-direction:column;gap:12px;box-shadow:0 8px 30px color-mix(in srgb,var(--ui-bg-chrome) 70%,transparent)}
.kvx-panel.kvx-panel-sm{max-width:480px}
.kvx-panel-wide{max-width:980px}
.kvx-count{position:absolute;inset:0;z-index:4;display:flex;align-items:center;justify-content:center;pointer-events:none}
.kvx-count>span{font-size:92px;font-weight:800;line-height:1;color:var(--ui-text-primary);text-shadow:0 4px 30px color-mix(in srgb,var(--ui-bg-chrome) 85%,transparent)}
.kvx-modal-wrap{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:20px;background:color-mix(in srgb,var(--ui-bg-chrome) 68%,transparent)}
.kvx-modal{width:min(700px,100%);max-height:92%;overflow:auto;background:var(--ui-bg-elevated);border:1px solid var(--ui-stroke-secondary);border-radius:10px;padding:16px;display:flex;flex-direction:column;gap:10px;box-shadow:0 8px 30px color-mix(in srgb,var(--ui-bg-chrome) 70%,transparent)}
.kvx-toast{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);z-index:60;background:var(--ui-bg-elevated);border:1px solid var(--ui-stroke-secondary);border-radius:6px;padding:7px 14px;font-size:12px;color:var(--ui-text-primary);box-shadow:0 4px 18px color-mix(in srgb,var(--ui-bg-chrome) 70%,transparent);max-width:80%}
.kvx-sec{display:flex;flex-direction:column;gap:10px}
.kvx-sec+.kvx-sec{margin-top:14px}
.kvx-set{display:grid;grid-template-columns:minmax(150px,1fr) minmax(180px,1.3fr);gap:9px 16px;align-items:center}
.kvx-set .kvx-field{min-width:0}
.kvx-field{display:flex;flex-direction:column;gap:3px;min-width:0}
.kvx-flabel{font-size:11px;color:var(--ui-text-tertiary);display:block}
.kvx-chprev{position:relative;width:100%;min-width:160px;height:130px;border-radius:6px;border:1px solid var(--ui-stroke-tertiary);background:var(--ui-bg-editor,var(--ui-bg-chrome));display:flex;align-items:center;justify-content:center;overflow:hidden;flex:0 0 auto}
.kvx-sens{position:relative;height:104px;border-radius:6px;border:1px dashed var(--ui-stroke-secondary);background:var(--ui-bg-editor,var(--ui-bg-chrome));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;overflow:hidden;user-select:none;cursor:ew-resize;text-align:center;padding:6px}
.kvx-sensdot{position:absolute;top:50%;width:10px;height:10px;border-radius:50%;background:var(--ui-accent);margin-top:-5px;pointer-events:none}
.kvx-ach{display:flex;gap:8px;align-items:flex-start;padding:9px;border:1px solid var(--ui-stroke-tertiary);border-radius:6px;background:var(--ui-bg-elevated);min-width:0}
.kvx-ach.on{border-color:var(--ui-accent);background:color-mix(in srgb,var(--ui-accent) 8%,var(--ui-bg-elevated))}
.kvx-ach.off{opacity:0.55}
.kvx-ach b{display:block;font-size:12px;font-weight:600}
.kvx-cal{display:grid;grid-template-columns:repeat(14,1fr);gap:4px;max-width:360px}
.kvx-cal>i{display:block;aspect-ratio:1/1;border-radius:3px;background:var(--ui-bg-quaternary)}
.kvx-cal>i.on{background:var(--ui-accent)}
.kvx-cal>i.today{outline:1px solid var(--ui-stroke-secondary);outline-offset:1px}
.kvx-hero{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.kvx-grade{font-size:36px;font-weight:800;line-height:1;letter-spacing:-0.02em}
.kvx-herocard{display:flex;flex-direction:column;gap:6px;min-height:112px}
.kvx-navicon{flex:0 0 auto;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center}
.kvx-knob{display:flex;flex-direction:column;gap:3px;min-width:0}
.kvx-knob>span{font-size:11px;color:var(--ui-text-tertiary);display:flex;justify-content:space-between;gap:8px}
.kvx-builder{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:14px;align-items:start}
.kvx-metric{padding:8px 10px;border-radius:6px;border:1px solid var(--ui-stroke-tertiary);background:var(--ui-bg-chrome);min-width:0;display:flex;flex-direction:column;gap:2px}
.kvx-metric b{font-size:15px;font-weight:650;font-variant-numeric:tabular-nums}
.kvx-metric span{font-size:10.5px;color:var(--ui-text-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kvx-code{width:100%;word-break:break-all;background:var(--ui-bg-editor,var(--ui-bg-chrome));border:1px solid var(--ui-stroke-tertiary);border-radius:4px;padding:8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:var(--ui-text-primary);user-select:all}
@media (max-width:820px){.kvx-cols,.kvx-builder{grid-template-columns:minmax(0,1fr)}}
@media (max-width:640px){.kvx-rail{width:54px;padding:8px 5px}.kvx-rail .kvx-navlabel,.kvx-rail .kvx-brand span,.kvx-rail .kvx-rail-foot{display:none}.kvx-nav{justify-content:center;padding:0}.kvx-main{padding:14px 12px 28px}.kvx-set{grid-template-columns:minmax(0,1fr)}}
`

// ---------------------------------------------------------------------------
// Key-safe JSX helpers (react/jsx-runtime wants `key` as the 3rd argument)
// ---------------------------------------------------------------------------

function KovaxWithKey(fn) {
  return (type, props) => {
    if (props && props.key !== undefined) {
      const key = props.key
      const rest = Object.assign({}, props)
      delete rest.key
      return fn(type, rest, key)
    }
    return fn(type, props)
  }
}
const KovaxH = KovaxWithKey(jsx)
const KovaxHs = KovaxWithKey(jsxs)

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

function KX_clampNum(v, lo, hi, dflt) {
  const n = Number(v)
  if (!Number.isFinite(n)) return dflt
  return Math.min(hi, Math.max(lo, n))
}

function KX_group(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}
function KX_fmtNum(v) {
  if (v === null || v === undefined) return '—'
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  return KX_group(n)
}
function KX_fmtPct(v, digits) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(digits === undefined ? 1 : digits) + '%'
}
function KX_fmtMs(v) {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return '—'
  return Math.round(n) + ' ms'
}
function KX_fmtDeg(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(1) + '\u00b0'
}
function KX_fmtClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0))
  const m = Math.floor(s / 60)
  const r = s % 60
  return m + ':' + (r < 10 ? '0' : '') + r
}
function KX_fmtDuration(sec) {
  const s = Math.round(Number(sec) || 0)
  if (s >= 60) {
    const m = Math.floor(s / 60)
    const r = s % 60
    return r ? m + 'm ' + r + 's' : m + 'm'
  }
  return s + 's'
}
function KX_fmtDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return String(iso).slice(0, 10)
  return (d.getMonth() + 1) + '/' + d.getDate()
}
function KX_fmtAgo(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const ms = Date.now() - d.getTime()
  if (ms < 0) return 'just now'
  if (ms < 60000) return 'just now'
  const mins = Math.floor(ms / 60000)
  if (mins < 60) return mins + 'm ago'
  const hrs = Math.floor(mins / 60)
  if (hrs < 48) return hrs + 'h ago'
  return Math.floor(hrs / 24) + 'd ago'
}
function KX_isoLocalDate(d) {
  const dt = d || new Date()
  const y = dt.getFullYear()
  const m = dt.getMonth() + 1
  const day = dt.getDate()
  return y + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day
}
function KX_uid() {
  try {
    if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') return String(crypto.randomUUID())
  } catch (e) { /* fall through */ }
  const rnd = () => Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, '0')
  return 'kvx-' + Date.now().toString(36) + '-' + rnd() + rnd()
}
function KX_newSeed() {
  try {
    if (typeof crypto !== 'undefined' && crypto && typeof crypto.getRandomValues === 'function') {
      const a = new Uint32Array(1)
      crypto.getRandomValues(a)
      return a[0] >>> 0
    }
  } catch (e) { /* fall through */ }
  return (Math.floor(Math.random() * 0x100000000) >>> 0)
}
function KX_isHexColor(v) {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)
}
function KX_color(v, dflt) {
  if (KX_isHexColor(v)) return v.toLowerCase()
  if (typeof v === 'string' && /^#[0-9a-fA-F]{3}$/.test(v)) {
    return ('#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]).toLowerCase()
  }
  return dflt
}
function KX_colorList(v, dflt) {
  if (!Array.isArray(v) || v.length !== 4) return dflt.slice()
  const out = []
  for (let i = 0; i < 4; i++) {
    if (!KX_isHexColor(v[i])) return dflt.slice()
    out.push(String(v[i]).toLowerCase())
  }
  return out
}
function KX_grade(overall) {
  const n = Number(overall)
  if (!Number.isFinite(n)) return '—'
  if (n >= 92) return 'S+'
  if (n >= 84) return 'S'
  if (n >= 76) return 'A'
  if (n >= 68) return 'B'
  if (n >= 60) return 'C'
  if (n >= 50) return 'D'
  return 'E'
}
function KX_downloadJson(obj, filename) {
  try {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename || 'kovax-export.json'
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    a.remove()
    globalThis.setTimeout(() => { try { URL.revokeObjectURL(url) } catch (e) { /* ignore */ } }, 2000)
    return true
  } catch (e) {
    return false
  }
}
function KX_toggleFullscreen(el) {
  try {
    if (document.fullscreenElement) document.exitFullscreen()
    else if (el && typeof el.requestFullscreen === 'function') el.requestFullscreen()
  } catch (e) { /* fullscreen may be blocked; ignore */ }
}

// ---------------------------------------------------------------------------
// Settings model
// ---------------------------------------------------------------------------

function KX_defaultSettings() {
  return {
    cm360: 30,
    dpi: 800,
    xMult: 1,
    yMult: 1,
    fovRef: 103,
    simLagMs: 0,
    countdown: true,
    arenaTheme: 'midnight',
    paletteId: 'standard',
    customTargetColors: ['#22d3ee', '#fbbf24', '#fb7185', '#a3e635'],
    customCueColors: ['#60a5fa', '#fb923c', '#f472b6', '#4ade80'],
    targetOutline: true,
    targetGlow: 0.55,
    particles: true,
    shake: true,
    reducedMotion: false,
    hideHud: false,
    showTimer: true,
    showScore: true,
    showAccuracy: true,
    showCombo: true,
    showFps: false,
    showPerf: false,
    crosshair: {
      style: 'cross', color: '#f5f7fa', size: 8, thickness: 2, gap: 4, dot: true, dotSize: 2,
      outline: true, opacity: 0.9, dynamic: false, hitmarker: true, hitmarkerColor: '#ffffff'
    },
    audio: { enabled: true, master: 0.8, effects: 0.8, ui: 0.5 },
    resolution: 'auto',
    fpsCap: 'display'
  }
}

function KX_mergeSettings(raw) {
  const d = KX_defaultSettings()
  if (!raw || typeof raw !== 'object') return d
  const s = Object.assign({}, d)
  s.cm360 = KX_clampNum(raw.cm360, 5, 100, d.cm360)
  s.dpi = Math.round(KX_clampNum(raw.dpi, 100, 32000, d.dpi))
  s.xMult = KX_clampNum(raw.xMult, 0.25, 2, d.xMult)
  s.yMult = KX_clampNum(raw.yMult, 0.25, 2, d.yMult)
  s.fovRef = KX_clampNum(raw.fovRef, 70, 130, d.fovRef)
  s.simLagMs = Math.round(KX_clampNum(raw.simLagMs, 0, 100, d.simLagMs))
  s.countdown = raw.countdown !== false
  s.arenaTheme = KX_THEME_IDS.indexOf(raw.arenaTheme) >= 0 ? raw.arenaTheme : d.arenaTheme
  s.paletteId = KX_PALETTE_IDS.indexOf(raw.paletteId) >= 0 ? raw.paletteId : d.paletteId
  s.customTargetColors = KX_colorList(raw.customTargetColors, d.customTargetColors)
  s.customCueColors = KX_colorList(raw.customCueColors, d.customCueColors)
  const bools = ['targetOutline', 'particles', 'shake', 'reducedMotion', 'hideHud', 'showTimer', 'showScore', 'showAccuracy', 'showCombo', 'showFps', 'showPerf']
  for (let i = 0; i < bools.length; i++) {
    const k = bools[i]
    s[k] = raw[k] === undefined ? d[k] : !!raw[k]
  }
  s.targetGlow = KX_clampNum(raw.targetGlow, 0, 1, d.targetGlow)
  s.resolution = KX_RES_IDS.indexOf(raw.resolution) >= 0 ? raw.resolution : d.resolution
  s.fpsCap = KX_FPS_CAPS.indexOf(String(raw.fpsCap)) >= 0 ? String(raw.fpsCap) : d.fpsCap
  const ch = raw.crosshair && typeof raw.crosshair === 'object' ? raw.crosshair : {}
  const dc = d.crosshair
  s.crosshair = {
    style: KX_XHAIR_IDS.indexOf(ch.style) >= 0 ? ch.style : dc.style,
    color: KX_color(ch.color, dc.color),
    size: KX_clampNum(ch.size, 2, 30, dc.size),
    thickness: KX_clampNum(ch.thickness, 1, 6, dc.thickness),
    gap: KX_clampNum(ch.gap, 0, 20, dc.gap),
    dot: ch.dot === undefined ? dc.dot : !!ch.dot,
    dotSize: KX_clampNum(ch.dotSize, 1, 6, dc.dotSize),
    outline: ch.outline === undefined ? dc.outline : !!ch.outline,
    opacity: KX_clampNum(ch.opacity, 0.1, 1, dc.opacity),
    dynamic: ch.dynamic === undefined ? dc.dynamic : !!ch.dynamic,
    hitmarker: ch.hitmarker === undefined ? dc.hitmarker : !!ch.hitmarker,
    hitmarkerColor: KX_color(ch.hitmarkerColor, dc.hitmarkerColor)
  }
  const au = raw.audio && typeof raw.audio === 'object' ? raw.audio : {}
  s.audio = {
    enabled: au.enabled === undefined ? d.audio.enabled : !!au.enabled,
    master: KX_clampNum(au.master, 0, 1, d.audio.master),
    effects: KX_clampNum(au.effects, 0, 1, d.audio.effects),
    ui: KX_clampNum(au.ui, 0, 1, d.audio.ui)
  }
  return s
}

function KX_sensitivity(s) {
  return { cm360: s.cm360, dpi: s.dpi, xMult: s.xMult, yMult: s.yMult, fovRef: s.fovRef }
}

function KX_resolveColors(s) {
  const pal = KX_PALETTES[s.paletteId] || KX_PALETTES.standard
  if (s.paletteId === 'custom') {
    return {
      targetColors: KX_colorList(s.customTargetColors, KX_PALETTES.standard.target),
      cueColors: KX_colorList(s.customCueColors, KX_PALETTES.standard.cue)
    }
  }
  return { targetColors: pal.target.slice(), cueColors: pal.cue.slice() }
}

// Renderer/audio settings object (docs/CONTRACTS.md §4.1) built from client settings.
function KX_rendererSettings(s) {
  const cols = KX_resolveColors(s)
  return {
    arenaTheme: s.arenaTheme,
    paletteId: s.paletteId,
    targetColors: cols.targetColors,
    cueColors: cols.cueColors,
    targetOutline: !!s.targetOutline,
    targetGlow: Number(s.targetGlow) || 0,
    crosshair: Object.assign({}, s.crosshair),
    particles: !!s.particles,
    shake: !!s.shake,
    reducedMotion: !!s.reducedMotion,
    showHud: !s.hideHud,
    showTimer: !!s.showTimer,
    showScore: !!s.showScore,
    showAccuracy: !!s.showAccuracy,
    showCombo: !!s.showCombo,
    showFps: !!s.showFps,
    showPerf: !!s.showPerf,
    audio: Object.assign({}, s.audio)
  }
}

// ---------------------------------------------------------------------------
// Storage, REST, module state, request bridge
// ---------------------------------------------------------------------------

const KX_state = {
  ctx: null,
  boot: null,
  bootAt: 0,
  settings: null,
  pending: null,
  listeners: new Set(),
  game: null,  // live KX_createGame controller (so ctx.onDispose can detach it without React)
  audio: null  // shared lazy audio object (UI cues outside the arena + arena audio)
}

function KX_storageGet(key, dflt) {
  try {
    const ctx = KX_state.ctx
    if (ctx && ctx.storage && typeof ctx.storage.get === 'function') {
      const v = ctx.storage.get(key, dflt)
      return v === undefined || v === null ? dflt : v
    }
  } catch (e) { /* ignore */ }
  return dflt
}
function KX_storageSet(key, value) {
  try {
    const ctx = KX_state.ctx
    if (!ctx || !ctx.storage) return
    if (value === null || value === undefined) {
      if (typeof ctx.storage.remove === 'function') ctx.storage.remove(key)
      else if (typeof ctx.storage.set === 'function') ctx.storage.set(key, null)
    } else if (typeof ctx.storage.set === 'function') {
      ctx.storage.set(key, value)
    }
  } catch (e) { /* ignore */ }
}
function KX_loadList(key, max) {
  const v = KX_storageGet(key, [])
  if (!Array.isArray(v)) return []
  const out = []
  for (let i = 0; i < v.length && out.length < (max || 200); i++) {
    if (typeof v[i] === 'string' && v[i] && out.indexOf(v[i]) < 0) out.push(v[i])
  }
  return out
}
function KX_loadSettings() {
  return KX_mergeSettings(KX_storageGet('settings_v1', null))
}

// Every backend call goes through here; never throws, normalises failures to {ok:false,error}.
async function KX_rest(path, opts) {
  const ctx = KX_state.ctx
  if (!ctx || typeof ctx.rest !== 'function') return { ok: false, error: 'Backend not available' }
  try {
    const res = await ctx.rest(path, opts || {})
    if (res === null || res === undefined) return { ok: false, error: 'Empty response from backend' }
    if (typeof res !== 'object') return { ok: true, data: res }
    if (res.ok === false) {
      return { ok: false, error: String(res.error || res.detail || 'Request failed'), code: res.code, status: Number(res.status) || 0 }
    }
    return res
  } catch (err) {
    let msg = err && err.message ? String(err.message) : String(err || 'Request failed')
    msg = msg.replace(/^Error:\s*/, '')
    let status = 0
    if (err && typeof err.status === 'number') status = err.status
    else if (err && typeof err.statusCode === 'number') status = err.statusCode
    else {
      const m = /(?:\bHTTP\b|\bstatus\b)\D{0,4}(\d{3})\b/i.exec(msg) || /^\s*(\d{3})\b/.exec(msg)
      if (m) status = Number(m[1])
    }
    return { ok: false, error: msg, status: status, code: err && err.code !== undefined ? String(err.code) : undefined }
  }
}

// Queue-vs-drop policy for run submissions: queue only for transient failures
// (network errors, timeouts, 408/429, 5xx); permanently rejected 4xx responses must
// never be retried forever.
function KX_isTransientFailure(res) {
  if (!res) return true
  const status = Number(res.status) || 0
  if (status === 408 || status === 429 || status >= 500) return true
  if (status >= 400 && status < 500) return false
  const code = String(res.code || '').toLowerCase()
  if (code) {
    if (code === 'validation_error' || code === 'out_of_order' || code === 'conflict' || code === 'not_found' || code === 'bad_request' || code === 'invalid' || code === 'forbidden' || code === 'unauthorized' || code === 'daily_closed' || code === 'daily_expired' || code === 'benchmark_complete' || code === 'duplicate_conflict') return false
    if (code === 'timeout' || code === 'unavailable' || code === 'backend_unavailable' || code === 'server_error' || code === 'network_error' || code === 'http_error' || code === 'gateway_error') return true
  }
  const msg = String(res.error || '').toLowerCase()
  if (/\b(408|429|500|502|503|504)\b|timeout|timed out|network|offline|failed to fetch|fetch failed|econn|socket|gateway|unavailable|backend not|connection (?:lost|closed|refused)/.test(msg)) return true
  if (/\b(400|401|403|404|409|410|422)\b|validation|out[_ ]of[_ ]order|conflict|rejected|invalid|unknown scenario|must be|not found|already recorded|already complete/.test(msg)) return false
  return true
}

// Audio: one lazy object shared by arena cues and light UI ticks.
function KX_ensureAudio() {
  if (KX_state.audio) return KX_state.audio
  try {
    const a = typeof VA_create === 'function' ? VA_create() : null
    if (!a) return null
    const s = KX_state.settings || KX_defaultSettings()
    try { VA_set(a, s.audio || KX_defaultSettings().audio) } catch (e) { /* ignore */ }
    KX_state.audio = a
    return a
  } catch (e) {
    return null
  }
}
function KX_playCue(name) {
  const a = KX_ensureAudio()
  if (!a) return
  try {
    const s = KX_state.settings || KX_defaultSettings()
    VA_set(a, s.audio || KX_defaultSettings().audio)
    VA_unlock(a)
    VA_play(a, name)
  } catch (e) { /* audio is best-effort */ }
}
function KX_uiSound(name) { KX_playCue(name || 'ui') }

function KX_disposeAudio() {
  const a = KX_state.audio
  KX_state.audio = null
  if (a) { try { VA_dispose(a) } catch (e) { /* ignore */ } }
}

// Deterministic Quick Play pick: least-recently-played built-in from the mixed shortlist
// (never played first; ties broken by fewer plays, then by shortlist order).
function KX_pickQuickPlay(boot) {
  const b = boot || KX_state.boot || {}
  const shortlist = Array.isArray(KX_QUICKPLAY_IDS) ? KX_QUICKPLAY_IDS : []
  const cands = []
  for (let i = 0; i < shortlist.length; i++) {
    const sc = KX_findScenario(b, shortlist[i])
    if (!sc || sc.custom) continue
    const at = sc.last_played_at ? Date.parse(sc.last_played_at) : 0
    cands.push({ sc: sc, at: Number.isFinite(at) ? at : 0, plays: Number(sc.plays) || 0, order: i })
  }
  if (!cands.length) {
    // Shortlist ids missing from an older catalog: fall back to the first non-custom scenario.
    const all = Array.isArray(b.scenarios) ? b.scenarios.filter(sc => sc && !sc.custom) : []
    for (let i = 0; i < all.length; i++) {
      const sc = all[i]
      const at = sc.last_played_at ? Date.parse(sc.last_played_at) : 0
      cands.push({ sc: sc, at: Number.isFinite(at) ? at : 0, plays: Number(sc.plays) || 0, order: 100 + i })
    }
  }
  if (!cands.length) return null
  cands.sort((x, y) => (x.at - y.at) || (x.plays - y.plays) || (x.order - y.order))
  return cands[0].sc
}

// ui_v1: last non-game view (CONTRACTS §5). Read at page init; written on view changes.
function KX_loadUi() {
  const v = KX_storageGet('ui_v1', null)
  if (!v || typeof v !== 'object') return null
  if (typeof v.view !== 'string' || KX_UI_VIEWS.indexOf(v.view) < 0) return null
  return v
}
function KX_saveUi(view) {
  if (KX_UI_VIEWS.indexOf(view) < 0) return
  KX_storageSet('ui_v1', { view: view, at: Date.now() })
}
async function KX_post(path, body, opts) {
  return KX_rest(path, Object.assign({ method: 'POST', body: body || {} }, opts || {}))
}
async function KX_del(path) {
  return KX_rest(path, { method: 'DELETE' })
}

async function KX_fetchBoot() {
  const res = await KX_rest('/bootstrap', { timeoutMs: 12000 })
  if (!res || res.ok === false) return { ok: false, error: (res && res.error) || 'Backend unavailable' }
  KX_state.boot = res
  KX_state.bootAt = Date.now()
  return { ok: true, boot: res }
}

function KX_findScenario(boot, id) {
  if (!boot || !Array.isArray(boot.scenarios) || !id) return null
  for (let i = 0; i < boot.scenarios.length; i++) {
    if (boot.scenarios[i] && boot.scenarios[i].id === id) return boot.scenarios[i]
  }
  return null
}
function KX_findRoutine(boot, id) {
  if (!boot || !Array.isArray(boot.routines) || !id) return null
  for (let i = 0; i < boot.routines.length; i++) {
    if (boot.routines[i] && boot.routines[i].id === id) return boot.routines[i]
  }
  return null
}
// Routine items expanded by reps: [{scenario_id, duration_s, round}] in play order.
function KX_routineFlat(routine) {
  const out = []
  if (!routine || !Array.isArray(routine.items)) return out
  for (let i = 0; i < routine.items.length; i++) {
    const it = routine.items[i]
    const rounds = Math.max(1, Math.min(5, Math.round(Number(it.rounds) || 1)))
    for (let r = 0; r < rounds; r++) {
      out.push({ scenario_id: it.scenario_id, name: it.name || it.scenario_id, duration_s: Number(it.duration_s) || 30, round: r + 1, rounds })
    }
  }
  return out
}

// `trainer.open` request handler: records a pending intent and navigates. The
// page (mounted now or after navigation) consumes the intent.
function KX_handleRequest(request) {
  try {
    if (request && request.windowServesProfile === false) {
      if (typeof request.decline === 'function') return request.decline()
      return { ok: false, error: 'Wrong profile' }
    }
    const payload = request && request.payload && typeof request.payload === 'object' ? request.payload : {}
    const alias = { home: 'play', play: 'play', scenarios: 'scenarios', scenario: 'scenario', routines: 'routines', benchmark: 'benchmark', progress: 'progress', history: 'history', lab: 'lab', settings: 'settings' }
    const rawView = typeof payload.view === 'string' ? payload.view : 'play'
    const view = alias[rawView] || 'play'
    const scenarioId = typeof payload.scenario_id === 'string' && payload.scenario_id ? payload.scenario_id : null
    let durationS = null
    if (payload.duration_s !== undefined && payload.duration_s !== null) {
      const n = Number(payload.duration_s)
      if (Number.isFinite(n)) durationS = Math.max(5, Math.min(600, Math.round(n)))
    }
    const intent = { view: view, scenario_id: scenarioId, duration_s: durationS, at: Date.now() }
    KX_state.pending = intent
    try { host.navigate(KOVAX_ROUTE) } catch (e) { /* navigation unavailable */ }
    KX_state.listeners.forEach(fn => { try { fn(intent) } catch (e) { /* isolated */ } })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err && err.message ? String(err.message) : 'trainer.open failed' }
  }
}

// ---------------------------------------------------------------------------
// UI atoms (SDK components where natural; everything themed through var(--ui-*))
// ---------------------------------------------------------------------------

function KovaxIcon(props) {
  return KovaxH(Codicon, { name: props.name, size: props.size || 14 })
}
function KovaxTag(props) {
  return KovaxH('span', { className: 'kvx-tag' + (props.tone ? ' kvx-' + props.tone : ''), title: props.title, children: props.children })
}
function KovaxBtn(props) {
  return KovaxH(Button, {
    variant: props.variant || 'outline',
    size: props.size || 'sm',
    disabled: props.disabled,
    title: props.title,
    onClick: props.onClick,
    className: props.className,
    children: props.children
  })
}
function KovaxDots(props) {
  const n = Math.max(0, Math.min(5, Math.round(Number(props.n) || 0)))
  const out = []
  for (let i = 0; i < 5; i++) out.push(KovaxH('i', { key: i, className: 'kvx-dot' + (i < n ? ' on' : '') }))
  return KovaxH('span', { className: 'kvx-dots', 'aria-label': 'Difficulty ' + n + ' of 5', title: 'Difficulty ' + n + ' / 5', children: out })
}
function KovaxToggle(props) {
  return KovaxHs('label', { className: 'kvx-tgl', title: props.title, children: [
    KovaxH('input', { type: 'checkbox', className: 'kvx-check', checked: !!props.checked, onChange: e => props.onChange(!!(e && e.target && e.target.checked)) }),
    KovaxH('span', { children: props.label })
  ] })
}
function KovaxEmpty(props) {
  return KovaxH('div', { className: 'kvx-empty', children: props.children })
}
function KovaxBar(props) {
  const max = Number(props.max) > 0 ? Number(props.max) : 100
  const pct = Math.max(0, Math.min(100, (Number(props.value) || 0) / max * 100))
  return KovaxH('div', { className: 'kvx-bar' + (props.thin ? ' kvx-thin' : ''), children: KovaxH('i', { style: { width: pct.toFixed(1) + '%' } }) })
}
function KovaxField(props) {
  return KovaxHs('label', { className: 'kvx-field', children: [
    KovaxH('span', { className: 'kvx-flabel', children: props.label }),
    props.children
  ] })
}
function KovaxSlider(props) {
  const min = props.min, max = props.max, step = props.step || 1
  const v = Number(props.value)
  return KovaxHs('div', { className: 'kvx-slider', children: [
    KovaxH('input', {
      type: 'range', className: 'kvx-range', min: min, max: max, step: step,
      value: Number.isFinite(v) ? v : min, 'aria-label': props.label,
      onChange: e => props.onChange(Number(e.target.value))
    }),
    KovaxH('span', { className: 'kvx-num', children: props.format ? props.format(Number.isFinite(v) ? v : min) : String(Number.isFinite(v) ? v : min) })
  ] })
}
function KovaxLoading(props) {
  return KovaxH('div', { className: 'kvx-empty', children: props && props.label ? props.label : 'Loading\u2026' })
}
function KovaxErrorState(props) {
  return KovaxHs('div', { className: 'kvx-card', style: { maxWidth: 520, margin: '40px auto' }, children: [
    KovaxHs('div', { className: 'kvx-row', style: { marginBottom: 8 }, children: [
      KovaxH(KovaxIcon, { name: 'warning' }),
      KovaxH('b', { children: props.title || 'Something went wrong' })
    ] }),
    KovaxH('div', { className: 'kvx-sub', style: { marginBottom: 12 }, children: props.message || '' }),
    props.onRetry ? KovaxH(KovaxBtn, { onClick: props.onRetry, children: props.retryLabel || 'Retry' }) : null
  ] })
}
function KovaxSection(props) {
  return KovaxHs('section', { className: 'kvx-card', children: [
    props.title || props.right ? KovaxHs('div', { className: 'kvx-row kvx-between', style: { marginBottom: 8 }, children: [
      KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: props.title }),
      KovaxH('div', { className: 'kvx-row', children: props.right })
    ] }) : null,
    props.children
  ] })
}

// ---------------------------------------------------------------------------
// SVG charts (no external chart libs)
// ---------------------------------------------------------------------------

function KovaxRadar(props) {
  const sz = 240
  const cx = sz / 2
  const cy = sz / 2
  const R = 74
  const keys = KX_PILLARS
  const scores = props.scores || {}
  const val = k => KX_clampNum(scores[k], 0, 100, 0)
  const pt = (i, frac) => {
    const a = -Math.PI / 2 + i * Math.PI * 2 / keys.length
    return [cx + Math.cos(a) * R * frac, cy + Math.sin(a) * R * frac]
  }
  const rings = [0.25, 0.5, 0.75, 1].map((f, ri) => KovaxH('polygon', { key: 'r' + ri, className: 'kvx-grid', points: keys.map((k, i) => pt(i, f).join(',')).join(' ') }))
  const axes = keys.map((k, i) => {
    const p = pt(i, 1)
    return KovaxH('line', { key: 'a' + i, className: 'kvx-axis', x1: cx, y1: cy, x2: p[0], y2: p[1] })
  })
  const poly = keys.map((k, i) => pt(i, val(k) / 100).join(',')).join(' ')
  const lbls = keys.map((k, i) => {
    const p = pt(i, 1.2)
    const anchor = p[0] > cx + 6 ? 'start' : (p[0] < cx - 6 ? 'end' : 'middle')
    return KovaxH('text', { key: 'l' + i, className: 'kvx-lbl', x: p[0].toFixed(1), y: (p[1] + 3).toFixed(1), textAnchor: anchor, children: KX_PILLAR_LABELS[k] })
  })
  const aria = 'Skill radar: ' + keys.map(k => KX_PILLAR_LABELS[k] + ' ' + Math.round(val(k))).join(', ')
  return KovaxHs('svg', {
    className: 'kvx-radar', viewBox: '-30 -6 300 252', style: { maxWidth: 300 }, role: 'img', 'aria-label': aria,
    children: [
      KovaxH('g', { key: 'g', children: rings }),
      KovaxH('g', { key: 'x', children: axes }),
      KovaxH('polygon', { key: 's', className: 'kvx-shape', points: poly }),
      KovaxH('g', { key: 't', children: lbls })
    ]
  })
}

function KovaxRing(props) {
  const sz = props.size || 96
  const r = sz / 2 - 8
  const c = 2 * Math.PI * r
  const p = Math.max(0, Math.min(1, Number(props.pct) || 0))
  return KovaxHs('svg', {
    className: 'kvx-ring', viewBox: '0 0 ' + sz + ' ' + sz, style: { width: sz }, role: 'img',
    'aria-label': (props.label || 'Progress') + ' ' + Math.round(p * 100) + '%',
    children: [
      KovaxH('circle', { key: 'bg', className: 'kvx-ring-bg', cx: sz / 2, cy: sz / 2, r: r }),
      KovaxH('circle', {
        key: 'fg', className: 'kvx-ring-fg', cx: sz / 2, cy: sz / 2, r: r,
        strokeDasharray: c.toFixed(2), strokeDashoffset: (c * (1 - p)).toFixed(2),
        transform: 'rotate(-90 ' + (sz / 2) + ' ' + (sz / 2) + ')'
      }),
      KovaxH('text', { key: 't', className: 'kvx-ring-t', x: sz / 2, y: sz / 2 + 2, textAnchor: 'middle', children: props.valueText || '' }),
      KovaxH('text', { key: 's', className: 'kvx-ring-s', x: sz / 2, y: sz / 2 + 15, textAnchor: 'middle', children: props.labelText || '' })
    ]
  })
}

function KovaxSpark(props) {
  const w = 240
  const hgt = props.height || 44
  const vals = Array.isArray(props.values) ? props.values.filter(v => typeof v === 'number' && Number.isFinite(v)) : []
  if (vals.length < 2) return KovaxH('div', { className: 'kvx-sub kvx-small', children: 'Not enough runs yet' })
  const min = Math.min.apply(null, vals)
  const max = Math.max.apply(null, vals)
  const span = max - min || 1
  const pad = 5
  const xs = i => pad + (w - pad * 2) * (i / (vals.length - 1))
  const ys = v => hgt - pad - (hgt - pad * 2) * ((v - min) / span)
  const pts = vals.map((v, i) => xs(i).toFixed(1) + ',' + ys(v).toFixed(1)).join(' ')
  const lx = xs(vals.length - 1)
  const ly = ys(vals[vals.length - 1])
  return KovaxHs('svg', {
    className: 'kvx-spark', viewBox: '0 0 ' + w + ' ' + hgt, preserveAspectRatio: 'none',
    style: { width: '100%', height: hgt + 'px' }, 'aria-hidden': 'true',
    children: [
      KovaxH('polyline', { key: 'p', className: 'kvx-sp', points: pts }),
      KovaxH('circle', { key: 'd', className: 'kvx-spdot', cx: lx.toFixed(1), cy: ly.toFixed(1), r: 3 })
    ]
  })
}

function KovaxMomentum(props) {
  const hgt = props.height || 150
  const w = 600
  const segs = Array.isArray(props.segments) ? props.segments : []
  if (!segs.length) return KovaxH('div', { className: 'kvx-empty', children: 'No per-second data for this run.' })
  let acc = 0
  const cum = [0]
  for (let i = 0; i < segs.length; i++) {
    acc += Number(segs[i] && segs[i].score) || 0
    cum.push(acc)
  }
  const pb = typeof props.pbScore === 'number' && props.pbScore > 0 ? props.pbScore : 0
  const maxV = Math.max(acc, pb, 1)
  const padL = 6, padR = 6, padT = 8, padB = 8
  const n = cum.length
  const xy = (i, v) => {
    const x = padL + (w - padL - padR) * (n > 1 ? i / (n - 1) : 0)
    const y = hgt - padB - (hgt - padT - padB) * (Math.max(0, v) / maxV)
    return [x, y]
  }
  const pts = cum.map((v, i) => xy(i, v).map(k => k.toFixed(1)).join(',')).join(' ')
  const area = '0,' + (hgt - padB) + ' ' + pts + ' ' + (w - padR) + ',' + (hgt - padB)
  const kids = [
    KovaxH('line', { key: 'ax', className: 'kvx-axis', x1: padL, y1: hgt - padB, x2: w - padR, y2: hgt - padB }),
    KovaxH('line', { key: 'mid', className: 'kvx-grid', x1: padL, y1: padT + (hgt - padT - padB) / 2, x2: w - padR, y2: padT + (hgt - padT - padB) / 2 }),
    KovaxH('polygon', { key: 'a', className: 'kvx-area', points: area }),
    KovaxH('polyline', { key: 'l', className: 'kvx-line', points: pts })
  ]
  if (pb > 0) {
    const py = hgt - padB - (hgt - padT - padB) * (Math.min(pb, maxV) / maxV)
    kids.push(KovaxH('line', { key: 'pb', className: 'kvx-pbline', x1: padL, y1: py, x2: w - padR, y2: py }))
  }
  return KovaxHs('div', { className: 'kvx-chart-wrap', children: [
    KovaxH('svg', { className: 'kvx-chart', viewBox: '0 0 ' + w + ' ' + hgt, preserveAspectRatio: 'none', style: { height: hgt + 'px' }, role: 'img', 'aria-label': 'Score momentum, final ' + Math.round(acc), children: kids }),
    KovaxHs('div', { className: 'kvx-cap', children: [
      KovaxH('span', { key: 'a', children: '0s' }),
      KovaxH('span', { key: 'b', children: 'Final ' + KX_fmtNum(acc) + (pb > 0 ? ' \u00b7 previous PB ' + KX_fmtNum(pb) : '') }),
      KovaxH('span', { key: 'c', children: segs.length + 's' })
    ] })
  ] })
}

function KovaxLineChart(props) {
  const hgt = props.height || 120
  const w = 600
  const vals = Array.isArray(props.values) ? props.values.map(v => (typeof v === 'number' && Number.isFinite(v) ? v : null)) : []
  const nums = vals.filter(v => v !== null)
  if (nums.length < 2) return KovaxH('div', { className: 'kvx-empty', children: 'Not enough data in this range yet.' })
  const min = Math.min.apply(null, nums)
  const max = Math.max.apply(null, nums)
  const span = max - min || 1
  const padL = 6, padR = 6, padT = 8, padB = 8
  const pts = []
  for (let i = 0; i < vals.length; i++) {
    if (vals[i] === null) continue
    const x = padL + (w - padL - padR) * (vals.length > 1 ? i / (vals.length - 1) : 0)
    const y = hgt - padB - (hgt - padT - padB) * ((vals[i] - min) / span)
    pts.push(x.toFixed(1) + ',' + y.toFixed(1))
  }
  return KovaxHs('div', { className: 'kvx-chart-wrap', children: [
    KovaxHs('svg', { className: 'kvx-chart', viewBox: '0 0 ' + w + ' ' + hgt, preserveAspectRatio: 'none', style: { height: hgt + 'px' }, role: 'img', 'aria-label': (props.label || 'Trend') + ', latest ' + KX_fmtNum(nums[nums.length - 1]), children: [
      KovaxH('line', { key: 'ax', className: 'kvx-axis', x1: padL, y1: hgt - padB, x2: w - padR, y2: hgt - padB }),
      KovaxH('line', { key: 'g', className: 'kvx-grid', x1: padL, y1: padT + (hgt - padT - padB) / 2, x2: w - padR, y2: padT + (hgt - padT - padB) / 2 }),
      KovaxH('polyline', { key: 'l', className: 'kvx-line' + (props.cls ? ' ' + props.cls : ''), points: pts.join(' ') })
    ] }),
    KovaxHs('div', { className: 'kvx-cap', children: [
      KovaxH('span', { key: 'a', children: KX_fmtNum(min) }),
      KovaxH('span', { key: 'b', children: props.label || '' }),
      KovaxH('span', { key: 'c', children: KX_fmtNum(max) })
    ] })
  ] })
}

function KovaxBars(props) {
  const hgt = props.height || 110
  const w = 600
  const list = Array.isArray(props.items) ? props.items : []
  const total = list.reduce((s, it) => s + (Number(it.value) || 0), 0)
  if (!list.length || total <= 0) return KovaxH('div', { className: 'kvx-empty', children: props.emptyText || 'No activity in this range yet.' })
  const maxV = Math.max.apply(null, list.map(it => Number(it.value) || 0)) || 1
  const n = list.length
  const gap = n > 60 ? 0 : 1.2
  const bw = Math.max(1, (w - 8) / n - gap)
  const rects = list.map((it, i) => {
    const v = Number(it.value) || 0
    const bh = (hgt - 10) * (v / maxV)
    return KovaxH('rect', { key: i, className: 'kvx-bar' + (i === n - 1 ? '' : ' kvx-dimbar'), x: (4 + i * (bw + gap)).toFixed(2), y: (hgt - 4 - bh).toFixed(2), width: bw.toFixed(2), height: Math.max(0.5, bh).toFixed(2), rx: n > 60 ? 0 : 1 })
  })
  return KovaxHs('div', { className: 'kvx-chart-wrap', children: [
    KovaxH('svg', { className: 'kvx-chart', viewBox: '0 0 ' + w + ' ' + hgt, preserveAspectRatio: 'none', style: { height: hgt + 'px' }, role: 'img', 'aria-label': (props.label || 'Chart') + ', peak ' + KX_fmtNum(maxV), children: rects }),
    KovaxHs('div', { className: 'kvx-cap', children: [
      KovaxH('span', { key: 'a', children: (list[0] && list[0].label) || '' }),
      KovaxH('span', { key: 'b', children: props.label || '' }),
      KovaxH('span', { key: 'c', children: (list[n - 1] && list[n - 1].label) || '' })
    ] })
  ] })
}

// Crosshair preview: colours come from user settings (game content) as inline styles.
function KovaxCrosshairPreview(props) {
  const c = props.ch || KX_defaultSettings().crosshair
  const col = KX_isHexColor(c.color) ? c.color : '#f5f7fa'
  const t = KX_clampNum(c.thickness, 1, 6, 2)
  const size = KX_clampNum(c.size, 2, 30, 8)
  const gap = KX_clampNum(c.gap, 0, 20, 4)
  const op = KX_clampNum(c.opacity, 0.1, 1, 0.9)
  const base = {
    position: 'absolute', background: col, opacity: op, borderRadius: 1,
    boxShadow: c.outline ? '0 0 0 1px var(--ui-bg-editor, var(--ui-bg-chrome))' : 'none'
  }
  const arms = []
  const style = c.style || 'cross'
  if (style !== 'dot' && style !== 'circle') {
    arms.push({ left: '50%', top: 'calc(50% - ' + (gap + size) + 'px)', width: t + 'px', height: size + 'px', marginLeft: (-t / 2) + 'px' })
    arms.push({ left: '50%', top: 'calc(50% + ' + gap + 'px)', width: t + 'px', height: size + 'px', marginLeft: (-t / 2) + 'px' })
    if (style !== 't') {
      arms.push({ top: '50%', left: 'calc(50% - ' + (gap + size) + 'px)', height: t + 'px', width: size + 'px', marginTop: (-t / 2) + 'px' })
      arms.push({ top: '50%', left: 'calc(50% + ' + gap + 'px)', height: t + 'px', width: size + 'px', marginTop: (-t / 2) + 'px' })
    }
  }
  const kids = arms.map((st, i) => KovaxH('i', { key: 'a' + i, style: Object.assign({}, base, st) }))
  if (style === 'circle') {
    const d = (gap + t) * 2 + 4
    kids.push(KovaxH('i', { key: 'c', style: Object.assign({}, base, { width: d + 'px', height: d + 'px', left: '50%', top: '50%', marginLeft: (-d / 2 + 2) + 'px', marginTop: (-d / 2 + 2) + 'px', borderRadius: '50%', background: 'transparent', border: t + 'px solid ' + col }) }))
  }
  if (c.dot || style === 'dot') {
    const ds = KX_clampNum(c.dotSize, 1, 6, 2)
    kids.push(KovaxH('i', { key: 'd', style: Object.assign({}, base, { width: ds + 'px', height: ds + 'px', left: '50%', top: '50%', marginLeft: (-ds / 2) + 'px', marginTop: (-ds / 2) + 'px', borderRadius: '50%' }) }))
  }
  return KovaxH('div', { className: 'kvx-chprev', role: 'img', 'aria-label': 'Crosshair preview', children: kids })
}

// ===========================================================================
// Game controller: pointer lock/raw input, simulated input lag, rAF loop,
// renderer/audio wiring. React state is touched only on phase transitions,
// never per frame.
// ===========================================================================

function KX_estRefresh(hist) {
  if (!Array.isArray(hist) || !hist.length) return 60
  const sorted = hist.slice().sort((a, b) => a - b)
  const med = sorted[Math.floor(sorted.length / 2)]
  if (!(med > 0)) return 60
  return Math.max(30, Math.min(360, Math.round(1000 / med)))
}

function KX_createGame(bridge) {
  const ctx = bridge.ctx
  let canvas = null
  let overlay = null
  let wrap = null
  let ro = null
  let renderer = null
  let audio = null
  let engine = null
  let attached = false
  let phase = 'staging'
  let spec = null
  let settings = null
  let rsettings = null
  let raf = 0
  let offs = []
  let cssW = 0
  let cssH = 0
  let dpr = 1
  let aspect = 16 / 9
  let locked = false
  let lockAt = 0
  let lockPurpose = null
  let lockResolve = null
  let rawInput = false
  let useRaw = false
  let rawSupported = false
  // Set once a raw ({unadjustedMovement:true}) pointer-lock attempt fails: it is a session flag so the
  // next click (a fresh user gesture) calls the plain requestPointerLock() directly, inside the gesture.
  let rawLockUnsupported = false
  let lockAttemptRaw = false
  let lockTriedRaw = false
  // Cursor mode fallback: set when neither raw nor plain pointer lock can be acquired (e.g. a host
  // whose Electron session denies the pointerLock permission). Sticky for this controller session:
  // the engine runs a cursor-camera scenario copy and the OS pointer aims inside the arena.
  let lockFallback = false
  let engineScenario = null
  let engineCursorCam = false
  let cursorNx = 0
  let cursorNy = 0
  let heldFire = false
  let lagQueue = []
  let lagHead = 0
  let lastInputTs = 0
  let countdown = null
  let runUid = ''
  let startedAt = ''
  let last = 0
  let lastRender = 0
  let lastHud = 0
  let lastFpsAt = 0
  let renderedFrames = 0
  let fpsCount = 0
  let fps = 0
  let frameMs = 0
  let simMs = 0
  let inputLagMs = 0
  let intervalHist = []
  let refreshHz = 60
  let runFrames = 0
  let slowStreak = 0
  let autoScale = 1
  let completionPending = false
  let restartPending = false
  let audioLatMs = null
  let lastLatAt = 0

  // Reused per-frame objects: zero per-frame allocation in the hot loop.
  const hud = { timeText: '', scoreText: '', accuracyText: '', comboText: '', cueText: '', phaseHint: '', fpsText: '', perfText: '', rawText: '' }
  const perfObj = { fps: 0, frameMs: 0, simMs: 0, inputLagMs: 0, capFps: 0, refreshHz: 60, rawInput: false, autoScale: false }
  const frameObj = { view: null, targets: null, live: null, mode: 'cursor', kind: 'static', dtMs: 0, firing: false, settings: null, hud: hud, perf: perfObj }

  // ---- render scale / canvas sizing ---------------------------------------

  function currentScale(s) {
    if (s.resolution === 'auto') return autoScale
    const n = Number(s.resolution)
    return Number.isFinite(n) && n > 0 ? Math.max(0.4, Math.min(1, n / 100)) : 1
  }

  function configureRenderer() {
    if (!renderer) return
    const s = settings || bridge.getSettings()
    if (cssW > 0 && cssH > 0) {
      try { VR_configure(renderer, { width: cssW, height: cssH, dpr: dpr, scale: currentScale(s) }) } catch (e) { /* keep going */ }
    }
    perfObj.autoScale = s.resolution === 'auto'
  }

  function measure() {
    if (!wrap) return
    const w = Math.max(1, Math.round(wrap.clientWidth || 0))
    const h = Math.max(1, Math.round(wrap.clientHeight || 0))
    const nd = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2)
    if (w === cssW && h === cssH && nd === dpr) return
    cssW = w
    cssH = h
    dpr = nd
    aspect = w / h
    if (engine) { try { engine.configure({ aspect: aspect }) } catch (e) { /* ignore */ } }
    configureRenderer()
  }

  // ---- pointer lock / raw input ------------------------------------------

  // Pointer lock, once per user gesture. MUST be called directly from a click/keydown handler: the
  // browser consumes transient user activation for requestPointerLock, so a fallback issued from a
  // rejection microtask (or a timeout) has no activation left and always fails.
  //
  // - First attempt (per controller session): requestPointerLock({ unadjustedMovement: true }) when
  //   the browser supports raw input. If it resolves, rawInput = true.
  // - If that attempt rejects / throws / raises pointerlockerror: set the session flag
  //   rawLockUnsupported and resolve(false). Nothing else is requested in this gesture.
  // - Every later attempt goes straight to the plain requestPointerLock() inside the fresh gesture
  //   (rawInput = false).
  // Legacy browsers return undefined from requestPointerLock: pointerlockchange / pointerlockerror
  // (or the timeout) settle the promise.
  function requestLock() {
    return new Promise(resolve => {
      if (!canvas || typeof canvas.requestPointerLock !== 'function') { resolve(false); return }
      let settled = false
      const finish = ok => {
        if (settled) return
        settled = true
        if (lockResolve === finish) lockResolve = null
        resolve(ok)
      }
      lockResolve = finish
      rawInput = false
      const attemptRaw = !rawLockUnsupported
      lockAttemptRaw = attemptRaw
      lockTriedRaw = attemptRaw
      let p = null
      if (attemptRaw) {
        try {
          p = canvas.requestPointerLock({ unadjustedMovement: true })
        } catch (e) {
          // Synchronous refusal of the options form: remember it; plain lock is used on the next click.
          rawLockUnsupported = true
          lockAttemptRaw = false
          finish(false)
          return
        }
      } else {
        try {
          p = canvas.requestPointerLock()
        } catch (e2) {
          lockAttemptRaw = false
          finish(false)
          return
        }
      }
      if (p && typeof p.then === 'function') {
        p.then(
          () => { rawInput = attemptRaw; lockAttemptRaw = false; finish(true) },
          () => {
            // Raw (unadjusted) movement unsupported or denied (plain lock failed too): do NOT issue a
            // second request from this microtask — the next click will use the other mode inside its gesture.
            if (attemptRaw) rawLockUnsupported = true
            lockAttemptRaw = false
            finish(false)
          }
        )
      }
      // Undefined return (legacy): pointerlockchange / pointerlockerror resolve via lockResolve.
      try {
        ctx.setTimeout(() => {
          if (!settled) {
            if (attemptRaw && typeof document !== 'undefined' && document.pointerLockElement !== canvas) rawLockUnsupported = true
            finish(typeof document !== 'undefined' && document.pointerLockElement === canvas)
          }
        }, 1200)
      } catch (e3) { finish(false) }
    })
  }

  function onLockChange() {
    const el = typeof document !== 'undefined' ? document.pointerLockElement : null
    if (canvas && el === canvas) {
      locked = true
      lockAt = performance.now()
      lockAttemptRaw = false
      const purpose = lockPurpose
      lockPurpose = null
      // Settle a legacy (promise-less) requestLock() as soon as the lock is acquired; promise-based
      // callers resolve through their own promise. Either way the transition below runs exactly once.
      if (lockResolve) {
        const fn = lockResolve
        lockResolve = null
        fn(true)
      }
      if (purpose === 'resume') doResume()
      else if (purpose === 'start' || purpose === 'restart') startCountdown()
      return
    }
    const was = locked
    locked = false
    if (phase === 'countdown') {
      countdown = null
      lockPurpose = null
      phase = 'staging'
      bridge.emit('staging', { lockLost: true })
      bridge.onLockError('Pointer lock lost \u2014 click Start to try again')
    } else if (was && phase === 'running') {
      pauseNow('lock')
    }
  }

  function onLockErrorEvent() {
    if (lockAttemptRaw) rawLockUnsupported = true
    lockAttemptRaw = false
    if (lockResolve) {
      const fn = lockResolve
      lockResolve = null
      fn(false)
    }
  }

  function lockFailed() {
    restartPending = false
    bridge.onLockError('Pointer lock unavailable \u2014 click Start again (retries standard pointer lock, or Cursor mode if that is blocked)')
  }

  function finishAcquire(purpose) {
    lockPurpose = null
    if (purpose === 'resume') doResume()
    else startCountdown()
  }

  // (Re)build the engine for the current spec. In Cursor mode fallback the scenario is passed as a
  // cursor-camera copy; the stored definition (spec.scenario) and its scenario_id stay untouched.
  function buildEngine() {
    engine = null
    engineScenario = null
    engineCursorCam = false
    if (!spec || !spec.scenario) return
    const sc = lockFallback ? Object.assign({}, spec.scenario, { camera: 'cursor' }) : spec.scenario
    engineScenario = sc
    const kindStr = typeof sc.kind === 'string' ? sc.kind : 'static'
    const camEff = (sc.camera === 'look' || sc.camera === 'cursor') ? sc.camera
      : ((kindStr === 'flick' || kindStr === 'switch' || kindStr === 'track_smooth' ||
          kindStr === 'track_reactive' || kindStr === 'strafe_track') ? 'look' : 'cursor')
    engineCursorCam = camEff === 'cursor'
    try {
      const seed = Number.isFinite(Number(spec.seed)) ? (Number(spec.seed) >>> 0) : 0
      engine = VX_createEngine({
        scenario: sc,
        seed: seed,
        mode: spec.mode || 'free',
        durationMs: spec.durationMs,
        sensitivity: bridge.getSensitivity(),
        aspect: aspect || 16 / 9
      })
      try { engine.configure({ aspect: aspect, sensitivity: bridge.getSensitivity() }) } catch (e) { /* ignore */ }
    } catch (err) {
      engine = null
      engineCursorCam = false
      bridge.onRenderError('Engine error: ' + (err && err.message ? String(err.message) : String(err)))
    }
  }

  // Neither raw nor plain pointer lock could be acquired: never dead-end — run in Cursor mode.
  function enterCursorFallback(purpose) {
    // If the engine already runs the cursor camera (cursor-native scenario) keep it and its run
    // state; only look-camera scenarios need the cursor-camera copy rebuilt.
    const hadCursorEngine = engineCursorCam && !!engine && !!engineScenario && engineScenario.camera === 'cursor'
    lockFallback = true
    locked = false
    heldFire = false
    clearLag()
    if (!hadCursorEngine) buildEngine()
    if (typeof bridge.onCursorMode === 'function') bridge.onCursorMode()
    if (purpose === 'resume' && phase === 'paused' && hadCursorEngine) {
      doResume()
      return
    }
    if (phase === 'paused') restartPending = true
    startCountdown()
  }

  function acquire(purpose) {
    if (lockFallback) {
      // Cursor mode is sticky for this controller session: skip pointer-lock attempts entirely.
      lockPurpose = null
      if (purpose === 'resume') doResume()
      else startCountdown()
      return
    }
    if (typeof document !== 'undefined' && locked && document.pointerLockElement === canvas) {
      if (purpose === 'resume') doResume()
      else startCountdown()
      return
    }
    lockPurpose = purpose
    requestLock().then(ok => {
      if (lockPurpose !== purpose) return // pointerlockchange already completed this transition
      const el = typeof document !== 'undefined' ? document.pointerLockElement : null
      if (ok && el === canvas) { finishAcquire(purpose); return }
      if (ok) {
        // The promise resolved before the pointerlockchange event was dispatched: leave the purpose to
        // onLockChange (which starts the countdown exactly once) and only fall back to the error if the
        // event never arrives.
        try {
          ctx.setTimeout(() => {
            if (lockPurpose !== purpose) return
            const el2 = typeof document !== 'undefined' ? document.pointerLockElement : null
            if (el2 === canvas) finishAcquire(purpose)
            else { lockPurpose = null; lockFailed() }
          }, 500)
        } catch (e) { /* onLockChange still owns the transition */ }
        return
      }
      lockPurpose = null
      const triedRaw = lockTriedRaw
      lockTriedRaw = false
      // Raw rejected → the next Start click tries plain lock. Plain rejected (or raw already marked
      // unsupported) → pointer lock is unavailable in this host: enter Cursor mode automatically.
      if (triedRaw) { lockFailed(); return }
      enterCursorFallback(purpose)
    })
  }

  // ---- phase transitions --------------------------------------------------

  function clearLag() {
    lagQueue.length = 0
    lagHead = 0
  }

  function startCountdown() {
    if (phase === 'countdown' || phase === 'running') return
    if (phase === 'paused') {
      // Only a Restart from the pause overlay may restart while paused.
      if (!restartPending) return
    }
    restartPending = false
    if (!spec || !engine) return
    if (audio) { try { VA_unlock(audio) } catch (e) { /* ignore */ } }
    if (settings && settings.countdown === false) { startRunning(); return }
    countdown = { n: 3, t0: performance.now() }
    phase = 'countdown'
    bridge.emit('countdown', { n: 3, cursorMode: lockFallback })
    if (audio) { try { VA_play(audio, 'countdown') } catch (e) { /* ignore */ } }
  }

  function startRunning() {
    if (!engine || !spec) return
    try { engine.start() } catch (e) { /* ignore */ }
    try { engine.setPaused(false) } catch (e) { /* ignore */ }
    if (renderer) { try { VR_reset(renderer) } catch (e) { /* ignore */ } }
    runUid = KX_uid()
    startedAt = new Date().toISOString()
    runFrames = 0
    slowStreak = 0
    autoScale = 1
    completionPending = false
    heldFire = false
    clearLag()
    if (audio) { try { VA_set(audio, (settings || bridge.getSettings()).audio) } catch (e) { /* ignore */ } }
    audioLatMs = null
    lastLatAt = 0
    inputLagMs = 0
    lockAt = performance.now()
    lastHud = 0
    configureRenderer()
    phase = 'running'
    bridge.emit('running', { cursorMode: lockFallback })
  }

  function pauseNow(reason) {
    if (phase !== 'running' || !engine) return
    restartPending = false
    try { engine.setPaused(true) } catch (e) { /* ignore */ }
    try { engine.fireUp() } catch (e) { /* ignore */ }
    heldFire = false
    clearLag()
    phase = 'paused'
    bridge.emit('paused', { reason: reason || 'manual', cursorMode: lockFallback })
  }

  function doResume() {
    if (phase !== 'paused' || !engine) return
    restartPending = false
    try { engine.setPaused(false) } catch (e) { /* ignore */ }
    lockAt = performance.now()
    phase = 'running'
    bridge.emit('running', { cursorMode: lockFallback })
  }

  function begin() {
    if (phase !== 'staging' || !spec || !engine) return
    restartPending = false
    if (audio) {
      try { VA_unlock(audio) } catch (e) { /* ignore */ }
      try { VA_play(audio, 'click') } catch (e2) { /* ignore */ }
    }
    acquire('start')
  }

  function resume() {
    if (phase !== 'paused') return
    acquire('resume')
  }

  function restartFromPaused() {
    if (!spec || !engine) return
    if (phase !== 'paused' && phase !== 'staging') return
    restartPending = true
    acquire('restart')
  }

  function finishEndless() {
    if (!engine || !spec || spec.durationMs !== 0) return
    if (phase !== 'running' && phase !== 'paused') return
    const wasPaused = phase === 'paused'
    if (wasPaused) { try { engine.setPaused(false) } catch (e) { /* ignore */ } }
    try { engine.finish() } catch (e) { /* ignore */ }
    let evs = null
    try { evs = engine.drainEvents ? engine.drainEvents() : null } catch (e2) { evs = null }
    if (evs && evs.length) handleEvents(evs)
    if (phase !== 'results') {
      let summary = null
      try { summary = engine.getSummary ? engine.getSummary() : null } catch (e3) { summary = null }
      if (summary) completeRun(summary)
      else if (wasPaused) { try { engine.setPaused(true) } catch (e4) { /* ignore */ } }
    }
  }

  // ---- events / completion ------------------------------------------------

  function handleEvents(evs) {
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i]
      if (!ev || typeof ev !== 'object') continue
      const t = ev.type
      if (t === 'hit') {
        if (audio) { try { VA_play(audio, ev.headshot ? 'headshot' : 'hit', ev.headshot ? undefined : { precision: ev.precision }) } catch (e) { /* ignore */ } }
        if (renderer) {
          try { VR_burst(renderer, ev.x, ev.y, ev.z, ev.colorIdx || 0, 0) } catch (e2) { /* ignore */ }
          try { VR_hitmarker(renderer, ev.headshot ? 2 : 0) } catch (e3) { /* ignore */ }
        }
      } else if (t === 'kill') {
        if (audio) { try { VA_play(audio, 'kill') } catch (e) { /* ignore */ } }
        if (renderer) {
          try { VR_burst(renderer, ev.x, ev.y, ev.z, ev.colorIdx || 0, 1) } catch (e2) { /* ignore */ }
          try { VR_hitmarker(renderer, ev.headshot ? 2 : 1) } catch (e3) { /* ignore */ }
          try { VR_tracer(renderer, ev.x, ev.y, ev.z, ev.colorIdx || 0) } catch (e4) { /* ignore */ }
        }
      } else if (t === 'miss') {
        if (audio) { try { VA_play(audio, 'miss') } catch (e) { /* ignore */ } }
      } else if (t === 'expire') {
        if (audio) { try { VA_play(audio, 'expire') } catch (e) { /* ignore */ } }
        if (renderer) { try { VR_burst(renderer, ev.x, ev.y, ev.z, ev.colorIdx || 0, 2) } catch (e2) { /* ignore */ } }
      } else if (t === 'wrong') {
        if (audio) { try { VA_play(audio, 'wrong') } catch (e) { /* ignore */ } }
      } else if (t === 'early') {
        if (audio) { try { VA_play(audio, 'early') } catch (e) { /* ignore */ } }
      } else if (t === 'round_missed') {
        if (audio) { try { VA_play(audio, 'expire') } catch (e) { /* ignore */ } }
      } else if (t === 'complete') {
        completionPending = true
      }
    }
    if (completionPending) {
      completionPending = false
      completeRun(null)
    }
  }

  function completeRun(directSummary) {
    if (phase === 'results') return
    let summary = directSummary || null
    if (!summary) {
      try { summary = engine && engine.getSummary ? engine.getSummary() : null } catch (e) { summary = null }
    }
    if (!summary) return
    clearLag()
    heldFire = false
    phase = 'results'
    if (typeof document !== 'undefined' && canvas && document.pointerLockElement === canvas) {
      locked = false
      try { document.exitPointerLock() } catch (e) { /* ignore */ }
    }
    locked = false
    if (audio) { try { VA_play(audio, 'complete') } catch (e) { /* ignore */ } }
    const meta = { runUid: runUid, startedAt: startedAt }
    bridge.emit('results', { summary: summary })
    bridge.onComplete(summary, meta)
  }

  // ---- input --------------------------------------------------------------

  function applyInput(kind, dx, dy) {
    if (!engine || phase !== 'running') return
    if (kind === 'move') {
      if (dx !== 0 || dy !== 0) { try { engine.mouseDelta(dx, dy) } catch (e) { /* ignore */ } }
    } else if (kind === 'ndc') {
      try { engine.setCursorNDC(dx, dy) } catch (e) { /* ignore */ }
    } else if (kind === 'down') {
      try { engine.fireDown() } catch (e) { /* ignore */ }
    } else if (kind === 'up') {
      try { engine.fireUp() } catch (e) { /* ignore */ }
    }
  }

  function pushInput(kind, dx, dy) {
    const s = settings || bridge.getSettings()
    const lag = Number(s.simLagMs) || 0
    if (lag <= 0) { applyInput(kind, dx, dy); return }
    if (!engine || phase !== 'running') return
    lagQueue.push({ t: performance.now() + lag, kind: kind, dx: dx, dy: dy })
    if (lagQueue.length - lagHead > 4000) lagHead = lagQueue.length - 4000
  }

  function feedLag(now) {
    if (!lagQueue.length || lagHead >= lagQueue.length) return
    while (lagHead < lagQueue.length && lagQueue[lagHead].t <= now) {
      const ev = lagQueue[lagHead]
      lagHead++
      applyInput(ev.kind, ev.dx, ev.dy)
    }
    if (lagHead >= lagQueue.length) { lagQueue.length = 0; lagHead = 0 }
    else if (lagHead > 256) { lagQueue = lagQueue.slice(lagHead); lagHead = 0 }
  }

  // One movement sample -> engine (after the post-lock guard; browser movementY is
  // down-positive, the engine's pitch is up-positive, so dy is negated here and the
  // already-corrected value travels through the simulated-lag queue too).
  function processMoveSample(sample) {
    if (!sample) return
    const now = performance.now()
    if (now - lockAt < 150) return
    const dx = Number(sample.movementX) || 0
    const dy = -(Number(sample.movementY) || 0)
    if (dx === 0 && dy === 0) return
    if (typeof sample.timeStamp === 'number' && sample.timeStamp > 0) lastInputTs = sample.timeStamp
    pushInput('move', dx, dy)
  }

  function onMouseMove(e) {
    if (!locked || phase !== 'running' || !e) return
    // Single channel: pointerrawupdate when available (raw, uncoalesced). Otherwise this
    // is a mousemove listener and we replay getCoalescedEvents() samples in order when the
    // browser provides them, falling back to the event itself.
    if (!useRaw && typeof e.getCoalescedEvents === 'function') {
      let list = null
      try { list = e.getCoalescedEvents() } catch (err) { list = null }
      if (list && list.length) {
        for (let i = 0; i < list.length; i++) processMoveSample(list[i])
        return
      }
    }
    processMoveSample(e)
  }

  function onMouseDown(e) {
    if (!e || e.button !== 0) return
    if (!locked || phase !== 'running') return
    if (performance.now() - lockAt < 150) return
    if (heldFire) return
    heldFire = true
    if (typeof e.timeStamp === 'number' && e.timeStamp > 0) lastInputTs = e.timeStamp
    pushInput('down', 0, 0)
  }

  function onMouseUp(e) {
    if (e && e.button !== 0) return
    if (!heldFire) return
    heldFire = false
    if (phase !== 'running' || !locked) return
    pushInput('up', 0, 0)
  }

  // ---- Cursor mode fallback input (OS pointer over the arena) --------------
  // Maps pointermove / pointerdown client coordinates relative to the canvas rect onto
  // engine.setCursorNDC(nx, ny) (NDC, +y up) before firing. The renderer's crosshair follows
  // the projected aim ray, so it lands on the pointer.

  function readCursorNdc(e) {
    if (!canvas || !e) return false
    let rect = null
    try { rect = canvas.getBoundingClientRect() } catch (err) { rect = null }
    if (!rect || !(rect.width > 0) || !(rect.height > 0)) return false
    const x = Number(e.clientX)
    const y = Number(e.clientY)
    if (!isFinite(x) || !isFinite(y)) return false
    cursorNx = ((x - rect.left) / rect.width) * 2 - 1
    cursorNy = 1 - ((y - rect.top) / rect.height) * 2
    return true
  }

  function onCursorMove(e) {
    if (!lockFallback || phase !== 'running' || !e) return
    if (!readCursorNdc(e)) return
    if (typeof e.timeStamp === 'number' && e.timeStamp > 0) lastInputTs = e.timeStamp
    pushInput('ndc', cursorNx, cursorNy)
  }

  function onCursorDown(e) {
    if (!lockFallback || phase !== 'running' || !e || e.button !== 0) return
    if (typeof e.preventDefault === 'function') e.preventDefault()
    if (!readCursorNdc(e)) return
    if (heldFire) return
    heldFire = true
    if (typeof e.timeStamp === 'number' && e.timeStamp > 0) lastInputTs = e.timeStamp
    // Aim at the pointer first, then fire (kept in order through the simulated-lag queue too).
    pushInput('ndc', cursorNx, cursorNy)
    pushInput('down', 0, 0)
  }

  function onCursorUp(e) {
    if (e && e.button !== 0) return
    if (!lockFallback || !heldFire) return
    heldFire = false
    if (phase === 'running') pushInput('up', 0, 0)
  }

  function onKeyDown(e) {
    if (!e || !engine) return
    const code = e.code
    if (code === 'Escape' && lockFallback && phase === 'running') {
      // Cursor mode has no pointer lock to lose, so Esc pauses explicitly.
      if (e.preventDefault) e.preventDefault()
      pauseNow('escape')
      return
    }
    if (phase === 'paused') {
      // Pause overlay shortcuts: R restarts (re-locks + countdown), Enter finishes an endless run.
      if (code === 'KeyR' && !e.repeat) { restartFromPaused(); return }
      if (code === 'Enter' && spec && spec.durationMs === 0) {
        if (e.preventDefault) e.preventDefault()
        if (!e.repeat) finishEndless()
      }
      return
    }
    if (phase !== 'running') return
    if (code === 'KeyA' || code === 'KeyD') {
      try { engine.keyDown(code) } catch (er) { /* ignore */ }
      return
    }
    if (code === 'Enter' && spec && spec.durationMs === 0) {
      if (e.preventDefault) e.preventDefault()
      finishEndless()
      return
    }
    if (code === 'KeyR' && !e.repeat) {
      // Instant restart while locked (or in Cursor mode): fresh engine run, same spec, fresh run_uid.
      if (locked || lockFallback) startRunning()
    }
  }

  function onKeyUp(e) {
    if (!e || !engine) return
    const code = e.code
    if (code === 'KeyA' || code === 'KeyD') {
      try { engine.keyUp(code) } catch (er) { /* ignore */ }
    }
  }

  function onBlur() {
    if (phase === 'running') pauseNow('blur')
  }

  function onVisibility() {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden' && phase === 'running') pauseNow('hidden')
  }

  // ---- HUD strings (built ~10 Hz into the reused object) ------------------

  function buildHud(live, s) {
    if (!live) {
      hud.timeText = ''
      hud.scoreText = ''
      hud.accuracyText = ''
      hud.comboText = ''
      hud.cueText = ''
      hud.phaseHint = ''
      hud.fpsText = ''
      hud.perfText = ''
      hud.rawText = ''
      return
    }
    const rem = Number(live.remainingMs)
    hud.timeText = rem < 0 ? '\u221e ' + KX_fmtClock((Number(live.elapsedMs) || 0) / 1000) : KX_fmtClock(Math.max(0, rem) / 1000)
    hud.scoreText = String(Math.round(Number(live.score) || 0))
    hud.accuracyText = (Number(live.accuracy) || 0).toFixed(1) + '%'
    hud.comboText = Number(live.combo) > 1 ? 'x' + Math.round(Number(live.combo)) : ''
    hud.cueText = Number(live.cueIdx) >= 0 ? 'Match the cue' : ''
    hud.phaseHint = spec && spec.durationMs === 0 ? 'Enter \u2014 finish run' : ''
    hud.fpsText = Math.round(fps) + ' FPS'
    const capTxt = s.fpsCap === 'display' ? 'display' : String(s.fpsCap)
    // Audio (baseLatency + outputLatency) is sampled about once a second; non-null only while running an AudioContext.
    const nowT = performance.now()
    if (nowT - lastLatAt >= 1000) {
      lastLatAt = nowT
      if (audio) {
        try {
          const v = typeof VA_latencyMs === 'function' ? VA_latencyMs(audio) : null
          audioLatMs = typeof v === 'number' && isFinite(v) ? v : null
        } catch (e2) { audioLatMs = null }
      } else {
        audioLatMs = null
      }
    }
    const inMs = Math.round(Number(inputLagMs) || 0)
    // perfText (drawn above rawText): frame interval, sim cost, input->render delta, audio latency, cap.
    hud.perfText = frameMs.toFixed(1) + ' ms \u00b7 sim ' + simMs.toFixed(2) + ' ms \u00b7 in ' + inMs + ' ms' + (audioLatMs !== null ? ' \u00b7 audio ' + Math.round(audioLatMs) + ' ms' : '') + ' \u00b7 cap ' + capTxt
    // rawText: input channel, display refresh estimate, render-scale state.
    const scaleTxt = s.resolution === 'auto' ? 'auto ' + autoScale.toFixed(2) : 'scale ' + (Math.max(0.4, Math.min(1, (Number(s.resolution) || 100) / 100))).toFixed(2)
    hud.rawText = lockFallback
      ? 'Pointer lock unavailable \u2014 Cursor mode active \u00b7 ' + Math.round(refreshHz) + ' Hz \u00b7 ' + scaleTxt
      : (rawInput ? 'raw input' : 'pointer events') + ' \u00b7 ' + Math.round(refreshHz) + ' Hz \u00b7 ' + scaleTxt
  }

  // ---- rAF loop -----------------------------------------------------------

  function frame() {
    if (!attached) return
    raf = requestAnimationFrame(frame)
    const now = performance.now()
    const rawDt = last ? now - last : 0
    const dt = rawDt > 100 ? 100 : (rawDt > 0 ? rawDt : 0)
    last = now

    if (rawDt > 0 && intervalHist.length < 40) {
      intervalHist.push(rawDt)
      if (intervalHist.length === 40) refreshHz = KX_estRefresh(intervalHist)
    }
    fpsCount++
    const fpsSpan = now - lastFpsAt
    if (fpsSpan >= 500) {
      fps = fpsCount * 1000 / fpsSpan
      fpsCount = 0
      lastFpsAt = now
    }
    if (rawDt > 0) frameMs = frameMs > 0 ? frameMs * 0.9 + rawDt * 0.1 : rawDt

    let justStarted = false
    if (phase === 'countdown' && countdown) {
      while (countdown.n > 1 && now - countdown.t0 >= 600) {
        countdown.n -= 1
        countdown.t0 += 600
        if (audio) { try { VA_play(audio, 'countdown') } catch (e) { /* ignore */ } }
        bridge.emit('countdown', { n: countdown.n, cursorMode: lockFallback })
      }
      if (countdown && countdown.n <= 1 && now - countdown.t0 >= 600) {
        countdown = null
        if (audio) { try { VA_play(audio, 'go') } catch (e) { /* ignore */ } }
        startRunning()
        justStarted = true
      }
    }

    // The frame that ends the countdown starts the engine but does not advance it:
    // run time begins on the next frame, so a slow countdown frame can't eat run time.
    if (phase === 'running' && engine && !justStarted) {
      feedLag(now)
      const t0 = performance.now()
      try { engine.advance(dt) } catch (e) { /* keep the loop alive */ }
      let evs = null
      try { evs = engine.drainEvents ? engine.drainEvents() : null } catch (e2) { evs = null }
      const t1 = performance.now()
      simMs = simMs > 0 ? simMs * 0.9 + (t1 - t0) * 0.1 : (t1 - t0)
      if (evs && evs.length) handleEvents(evs)
    }

    // FPS cap: skip render frames when a numeric cap sits below the display refresh.
    const s = settings || bridge.getSettings()
    const capNum = s.fpsCap === 'display' || !s.fpsCap ? 0 : (Number(s.fpsCap) || 0)
    let doRender = true
    if (capNum > 0 && capNum < refreshHz * 0.98 && lastRender > 0) {
      if (now - lastRender < (1000 / capNum) * 0.92) doRender = false
    }
    if (!doRender) return

    const sinceRender = lastRender > 0 ? now - lastRender : (rawDt || 16)
    lastRender = now
    renderedFrames++

    if (renderer && engine && spec) {
      const live = engine.getLive ? engine.getLive() : null
      if (now - lastHud >= 100 || lastHud === 0) {
        buildHud(live, s)
        lastHud = now
      }
      if (lastInputTs && now - lastInputTs < 500) inputLagMs = Math.max(0, now - lastInputTs)
      else inputLagMs = 0
      perfObj.fps = fps
      perfObj.frameMs = frameMs
      perfObj.simMs = simMs
      perfObj.inputLagMs = inputLagMs
      perfObj.capFps = capNum || refreshHz
      perfObj.refreshHz = refreshHz
      perfObj.rawInput = rawInput
      perfObj.autoScale = s.resolution === 'auto'
      frameObj.view = engine.getView ? engine.getView() : null
      frameObj.targets = engine.getTargets ? engine.getTargets() : null
      frameObj.live = live
      frameObj.mode = engineCursorCam ? 'cursor' : 'look'
      frameObj.kind = engineScenario && typeof engineScenario.kind === 'string' ? engineScenario.kind : (spec.scenario ? spec.scenario.kind : 'static')
      frameObj.dtMs = dt
      frameObj.firing = !!(live && live.firing)
      frameObj.settings = rsettings
      frameObj.hud = hud
      frameObj.perf = perfObj
      try { VR_render(renderer, frameObj) } catch (e) { /* never kill the loop on a render error */ }
      // Auto resolution: frame WORK time (input feed + sim + render call) against
      // 85% of the estimated display budget for 120 consecutive rendered frames
      // (~2 s at 60 Hz); excludes the first 30 frames of a run and paused frames.
      // Never raises quality during a run; reset at the next run start.
      if (phase === 'running' && s.resolution === 'auto') {
        runFrames++
        if (runFrames > 30) {
          const budget = 1000 / Math.max(30, refreshHz)
          const workMs = performance.now() - now
          if (workMs > budget * 0.85) slowStreak++
          else slowStreak = 0
          if (slowStreak >= 120 && autoScale > 0.5) {
            autoScale = autoScale > 0.8 ? 0.8 : (autoScale > 0.65 ? 0.65 : 0.5)
            slowStreak = 0
            configureRenderer()
          }
        }
      }
    }
  }

  // ---- lifecycle ----------------------------------------------------------

  function attach(webgl, ov, wrapper) {
    if (attached) return
    canvas = webgl
    overlay = ov
    wrap = wrapper
    attached = true
    phase = 'staging'
    lockFallback = false
    engineScenario = null
    engineCursorCam = false
    settings = bridge.getSettings()
    rsettings = bridge.getRendererSettings()
    rawSupported = typeof window !== 'undefined' && ('onpointerrawupdate' in window)
    useRaw = rawSupported
    try {
      renderer = VR_create(canvas, overlay)
    } catch (err) {
      renderer = null
      bridge.onRenderError(err && err.message ? String(err.message) : 'WebGL2 is not available')
    }
    try {
      audio = KX_ensureAudio()
      if (audio) VA_set(audio, settings.audio)
    } catch (e) { audio = null }

    ro = new ResizeObserver(() => { measure() })
    try { ro.observe(wrap) } catch (e) { /* ignore */ }
    measure()

    const on = (target, type, fn, opts) => {
      try {
        const off = ctx.addEventListener(target, type, fn, opts)
        if (typeof off === 'function') offs.push(off)
      } catch (e) { /* ignore */ }
    }
    const doc = typeof document !== 'undefined' ? document : null
    const win = typeof window !== 'undefined' ? window : null
    if (doc) {
      on(doc, 'pointerlockchange', onLockChange)
      on(doc, 'pointerlockerror', onLockErrorEvent)
      // Exactly ONE mouse-move channel: pointerrawupdate when available, else mousemove.
      on(doc, useRaw ? 'pointerrawupdate' : 'mousemove', onMouseMove)
      on(doc, 'mousedown', onMouseDown)
      on(doc, 'mouseup', onMouseUp)
      // Cursor mode fallback: OS pointer over the arena (canvas-local); release listens on document
      // so a fire held while the pointer leaves the arena still ends.
      on(canvas, 'pointermove', onCursorMove)
      on(canvas, 'pointerdown', onCursorDown)
      on(doc, 'pointerup', onCursorUp)
      on(doc, 'visibilitychange', onVisibility)
      on(canvas, 'contextmenu', e => { if (e && e.preventDefault) e.preventDefault() })
    }
    if (win) {
      on(win, 'blur', onBlur)
      on(win, 'keydown', onKeyDown)
      on(win, 'keyup', onKeyUp)
    }

    last = 0
    lastRender = 0
    lastHud = 0
    lastFpsAt = performance.now()
    fpsCount = 0
    fps = 0
    frameMs = 0
    simMs = 0
    inputLagMs = 0
    intervalHist = []
    refreshHz = 60
    raf = requestAnimationFrame(frame)
  }

  function detach() {
    if (!attached) return
    attached = false
    if (raf) { try { cancelAnimationFrame(raf) } catch (e) { /* ignore */ } raf = 0 }
    for (let i = 0; i < offs.length; i++) { try { offs[i]() } catch (e) { /* ignore */ } }
    offs = []
    if (ro) { try { ro.disconnect() } catch (e) { /* ignore */ } ro = null }
    if (typeof document !== 'undefined' && canvas && document.pointerLockElement === canvas) {
      try { document.exitPointerLock() } catch (e) { /* ignore */ }
    }
    if (renderer) { try { VR_dispose(renderer) } catch (e) { /* ignore */ } renderer = null }
    if (audio) {
      if (KX_state.audio === audio) KX_disposeAudio()
      else { try { VA_dispose(audio) } catch (e) { /* ignore */ } }
      audio = null
    }
    engine = null
    engineScenario = null
    engineCursorCam = false
    spec = null
    countdown = null
    lockPurpose = null
    lockResolve = null
    audioLatMs = null
    lastLatAt = 0
    lockAttemptRaw = false
    lockTriedRaw = false
    lockFallback = false
    cursorNx = 0
    cursorNy = 0
    locked = false
    heldFire = false
    clearLag()
    phase = 'staging'
    canvas = null
    overlay = null
    wrap = null
    cssW = 0
    cssH = 0
  }

  function load(nextSpec) {
    spec = nextSpec || null
    phase = 'staging'
    countdown = null
    autoScale = 1
    runFrames = 0
    slowStreak = 0
    completionPending = false
    restartPending = false
    heldFire = false
    clearLag()
    settings = bridge.getSettings()
    rsettings = bridge.getRendererSettings()
    buildEngine()
    if (renderer) { try { VR_reset(renderer) } catch (e) { /* ignore */ } }
    configureRenderer()
  }

  function setSettings(next) {
    settings = next
    rsettings = bridge.getRendererSettings()
    if (audio) { try { VA_set(audio, next.audio) } catch (e) { /* ignore */ } }
    if (engine) { try { engine.configure({ sensitivity: bridge.getSensitivity() }) } catch (e) { /* ignore */ } }
    configureRenderer()
  }

  return {
    attach: attach,
    detach: detach,
    load: load,
    begin: begin,
    resume: resume,
    restart: restartFromPaused,
    finishEndless: finishEndless,
    setSettings: setSettings,
    isAttached: () => attached,
    getRunMeta: () => ({ runUid: runUid, startedAt: startedAt }),
    getPhase: () => phase,
    isCursorMode: () => lockFallback,
    getPerf: () => perfObj,
    toggleFullscreen: () => KX_toggleFullscreen(wrap && wrap.parentElement ? wrap.parentElement : null)
  }
}

// ===========================================================================
// Views: Play (home), Scenarios, Scenario Detail, Routines (+ editor)
// ===========================================================================

function KovaxRunRow(props) {
  const run = props.run || {}
  return KovaxHs('div', { className: 'kvx-item', children: [
    KovaxH('span', { className: 'kvx-small kvx-muted kvx-num', style: { width: 46, flex: '0 0 auto' }, children: KX_fmtDate(run.run_date || run.created_at) }),
    KovaxH('span', { className: 'kvx-grow', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }, children: run.scenario_name || run.scenario_id || 'Run' }),
    run.mode && run.mode !== 'free' ? KovaxH(KovaxTag, { tone: run.mode === 'benchmark' ? 'vio' : (run.mode === 'daily' ? 'warn' : 'info'), children: run.mode }) : null,
    run.is_pb ? KovaxH('span', { className: 'kvx-tag kvx-good', children: 'PB' }) : null,
    KovaxH('span', { className: 'kvx-num kvx-small', style: { width: 58, textAlign: 'right', flex: '0 0 auto' }, children: KX_fmtNum(run.score) }),
    KovaxH('span', { className: 'kvx-num kvx-small kvx-muted', style: { width: 48, textAlign: 'right', flex: '0 0 auto' }, children: KX_fmtPct(run.accuracy, 0) }),
    KovaxH('span', { className: 'kvx-num kvx-small kvx-dim', style: { width: 34, textAlign: 'right', flex: '0 0 auto' }, title: 'Scenario rating', children: run.rating !== undefined && run.rating !== null ? Math.round(Number(run.rating)) : '\u2014' })
  ] })
}

function KovaxViewPlay(props) {
  const boot = props.boot || {}
  const skills = boot.skills || {}
  const scores = skills.scores || {}
  const overall = Number.isFinite(Number(skills.overall)) ? Number(skills.overall) : 0
  const rank = boot.rank || {}
  const weekly = boot.weekly || {}
  const daily = boot.daily || null
  const recs = boot.recommendations || {}
  const recItems = Array.isArray(recs.items) ? recs.items : []
  const recent = Array.isArray(boot.recent_runs) ? boot.recent_runs.slice(0, 8) : []
  const profile = boot.profile || {}
  const warmup = KX_findRoutine(boot, 'builtin-warmup')
  const pbsObj = boot.pbs && typeof boot.pbs === 'object' ? boot.pbs : {}
  const scenarios = Array.isArray(boot.scenarios) ? boot.scenarios : []

  const pbRows = Object.keys(pbsObj).map(id => {
    const p = pbsObj[id] || {}
    const sc = KX_findScenario(boot, id)
    return { id: id, name: sc ? sc.name : id, score: Number(p.score) || 0, accuracy: p.accuracy, rating: p.rating, at: p.at }
  }).sort((a, b) => b.score - a.score).slice(0, 7)

  const goalMin = Math.max(1, Number(weekly.goal_min) || 120)
  const minutes = Number(weekly.minutes) || 0
  const weeklyPct = Math.min(1, minutes / goalMin)
  const dailySc = daily ? KX_findScenario(boot, daily.scenario_id) : null
  const dailyName = (daily && daily.name) || (dailySc && dailySc.name) || 'Daily Spark'

  return KovaxHs('div', { className: 'kvx-col', style: { gap: 14 }, children: [
    KovaxHs('div', { className: 'kvx-head', style: { marginBottom: 0 }, children: [
      KovaxH('div', { className: 'kvx-grow', children: [
        KovaxH('h1', { className: 'kvx-h1', children: 'Play' }),
        KovaxH('div', { className: 'kvx-sub', children: 'Welcome back, ' + (profile.name || 'Player') + '. Pick a session and warm up your aim.' })
      ] }),
      KovaxHs('div', { className: 'kvx-row', children: [
        weekly.streak_days ? KovaxH(KovaxTag, { tone: 'warn', children: 'Streak ' + weekly.streak_days + 'd' }) : null,
        KovaxH(KovaxTag, { tone: 'accent', children: profile.name || 'Player' })
      ] })
    ] }),
    KovaxHs('div', { className: 'kvx-hero', children: [
      // Overall grade
      KovaxHs('div', { className: 'kvx-card kvx-herocard', children: [
        KovaxH('span', { className: 'kvx-flabel', children: 'Overall grade' }),
        KovaxHs('div', { className: 'kvx-row kvx-top', children: [
          KovaxH('span', { className: 'kvx-grade', children: KX_grade(overall) }),
          KovaxHs('div', { className: 'kvx-col', style: { gap: 2 }, children: [
            KovaxH('span', { className: 'kvx-mid', children: overall.toFixed(1) + ' / 100' }),
            KovaxH('span', { className: 'kvx-sub kvx-small', children: rank.has_benchmark === false || !rank.tier ? 'Benchmark tier: not ranked yet' : 'Tier: ' + (rank.tier || 'Dormant') })
          ] })
        ] }),
        skills.provisional ? KovaxH('div', { className: 'kvx-sub kvx-small', children: 'Provisional \u2014 play a few more runs for a stable grade.' }) : null
      ] }),
      // Weekly goal ring
      KovaxHs('div', { className: 'kvx-card kvx-herocard', children: [
        KovaxH('span', { className: 'kvx-flabel', children: 'Weekly goal' }),
        KovaxHs('div', { className: 'kvx-row', children: [
          KovaxH(KovaxRing, { pct: weeklyPct, size: 84, valueText: Math.round(weeklyPct * 100) + '%', labelText: 'of goal' }),
          KovaxHs('div', { className: 'kvx-col', style: { gap: 2 }, children: [
            KovaxH('span', { className: 'kvx-mid', children: KX_fmtDuration(minutes * 60) }),
            KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Goal ' + goalMin + ' min' }),
            KovaxH('span', { className: 'kvx-sub kvx-small', children: (Number(weekly.days_active) || 0) + ' active days' })
          ] })
        ] })
      ] }),
      // Warmup
      KovaxHs('div', { className: 'kvx-card kvx-herocard', children: [
        KovaxH('span', { className: 'kvx-flabel', children: 'Start Warmup' }),
        KovaxH('span', { style: { fontWeight: 600 }, children: warmup ? warmup.name : 'Quick Warmup' }),
        KovaxH('span', { className: 'kvx-sub kvx-small kvx-grow', children: warmup ? (warmup.description || ((warmup.items || []).length + ' items \u00b7 ' + KX_fmtDuration(warmup.total_s || 0))) : 'Built-in routine unavailable.' }),
        KovaxH('div', { className: 'kvx-row', children: [
          KovaxH(KovaxBtn, { disabled: !warmup, onClick: () => { if (warmup) props.onStartRoutine(warmup) }, children: 'Start Warmup' })
        ] })
      ] }),
      // Daily Spark
      KovaxHs('div', { className: 'kvx-card kvx-herocard', children: [
        KovaxHs('div', { className: 'kvx-row kvx-between', children: [
          KovaxH('span', { className: 'kvx-flabel', children: 'Daily Spark' }),
          daily && daily.completed ? KovaxH(KovaxTag, { tone: 'good', children: 'Completed today' }) : (daily ? KovaxH(KovaxTag, { tone: 'accent', children: daily.date || 'Today' }) : null)
        ] }),
        KovaxH('span', { style: { fontWeight: 600 }, children: daily ? dailyName : 'No daily task' }),
        KovaxH('span', { className: 'kvx-sub kvx-small kvx-grow', children: daily ? (daily.completed ? 'Best today: ' + KX_fmtNum(daily.score) + (daily.streak_days ? ' \u00b7 ' + daily.streak_days + '-day streak' : '') : (KX_fmtDuration(daily.duration_s || 60) + ' \u00b7 same scenario for everyone today')) : 'Loads from the local backend.' }),
        KovaxH('div', { className: 'kvx-row', children: [
          KovaxH(KovaxBtn, { disabled: !daily || !dailySc, onClick: () => props.onStartDaily(), children: daily && daily.completed ? 'Replay Daily' : 'Play Daily Spark' })
        ] })
      ] }),
      // Quick Play: deterministic least-recently-played pick from a mixed shortlist, 60 s free mode
      KovaxHs('div', { className: 'kvx-card kvx-herocard', children: [
        KovaxH('span', { className: 'kvx-flabel', children: 'Quick Play' }),
        KovaxH('span', { style: { fontWeight: 600 }, children: 'One click, 60 seconds' }),
        KovaxH('span', { className: 'kvx-sub kvx-small kvx-grow', children: 'Picks the built-in scenario you have left alone longest and drops you straight into a 60 s free run.' }),
        KovaxH('div', { className: 'kvx-row', children: [
          KovaxH(KovaxBtn, { onClick: () => props.onQuickPlay(), children: 'Quick Play (60s)' })
        ] })
      ] })
    ] }),
    KovaxHs('div', { className: 'kvx-cols', children: [
      KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
        KovaxSection({
          title: 'Recommended session',
          right: recs.minutes ? KovaxH('span', { className: 'kvx-sub kvx-small', children: recs.minutes + ' min' + (recs.focus ? ' \u00b7 focus ' + recs.focus : '') }) : null,
          children: recItems.length
            ? KovaxH('div', { className: 'kvx-list', children: recItems.map((it, i) => {
              const sc = KX_findScenario(boot, it.scenario_id)
              return KovaxHs('div', { key: it.scenario_id + ':' + i, className: 'kvx-item kvx-top', style: { flexDirection: 'column', alignItems: 'stretch', gap: 4 }, children: [
                KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
                  KovaxH(KovaxTag, { tone: it.phase === 'warmup' ? 'good' : (it.phase === 'focus' ? 'accent' : 'info'), children: it.phase || 'focus' }),
                  KovaxH('b', { className: 'kvx-grow', children: it.name || (sc && sc.name) || it.scenario_id }),
                  KovaxH('span', { className: 'kvx-sub kvx-small', children: KX_fmtDuration(it.duration_s || 60) }),
                  KovaxH(KovaxBtn, { disabled: !sc, onClick: () => { if (sc) props.onPlayScenario(sc, Number(it.duration_s) || 60) }, children: 'Play' })
                ] }),
                it.reason ? KovaxH('span', { className: 'kvx-sub kvx-small', children: it.reason }) : null,
                it.coach_tip ? KovaxH('span', { className: 'kvx-sub kvx-small kvx-dim', children: 'Tip: ' + it.coach_tip }) : null
              ] })
            }) })
            : KovaxEmpty({ children: 'No recommendations yet \u2014 play a run or two and KovaX will build a session for you.' })
        }),
        KovaxSection({
          title: 'Recent runs',
          right: KovaxHs('div', { className: 'kvx-row', children: [
            KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => props.onNav('history'), children: 'History' }),
            KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => props.onNav('progress'), children: 'Progress' })
          ] }),
          children: recent.length
            ? KovaxH('div', { className: 'kvx-list', children: recent.map((r, i) => KovaxH(KovaxRunRow, { key: (r.id !== undefined ? r.id : i), run: r })) })
            : KovaxEmpty({ children: 'No runs yet. Start with the warmup or a single scenario.' })
        })
      ] }),
      KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
        KovaxSection({
          title: 'Skill radar',
          right: skills.provisional ? KovaxH(KovaxTag, { tone: 'warn', children: 'Provisional' }) : null,
          children: KovaxH(KovaxRadar, { scores: scores })
        }),
        KovaxSection({
          title: 'Personal bests',
          children: pbRows.length
            ? KovaxH('div', { className: 'kvx-list', children: pbRows.map(p => KovaxHs('div', { key: p.id, className: 'kvx-item', children: [
              KovaxH('span', { className: 'kvx-grow', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: p.name }),
              KovaxH('span', { className: 'kvx-num kvx-small kvx-muted', children: KX_fmtPct(p.accuracy, 0) }),
              KovaxH('b', { className: 'kvx-num kvx-small', children: KX_fmtNum(p.score) })
            ] })) })
            : KovaxEmpty({ children: 'Personal bests appear after your first saved run.' })
        }),
        KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
          KovaxH(KovaxBtn, { onClick: () => props.onNav('scenarios'), children: 'Browse scenarios' }),
          KovaxH(KovaxBtn, { onClick: () => props.onNav('benchmark'), children: 'Benchmark' }),
          KovaxH(KovaxBtn, { onClick: () => props.onNav('lab'), children: 'Custom Lab' })
        ] })
      ] })
    ] })
  ] })
}

function KovaxScenarioCard(props) {
  const sc = props.sc || {}
  const pb = sc.pb || null
  const bench = Number.isFinite(Number(sc.benchmark_order)) && Number(sc.benchmark_order) > 0 ? Number(sc.benchmark_order) : 0
  const open = () => props.onOpen(sc.id)
  return KovaxHs('div', {
    className: 'kvx-card kvx-click', role: 'button', tabIndex: 0, 'aria-label': sc.name,
    onClick: open,
    onKeyDown: e => { if (e && (e.key === 'Enter' || e.key === ' ')) { if (e.preventDefault) e.preventDefault(); open() } },
    children: [
      KovaxHs('div', { className: 'kvx-row kvx-top', style: { marginBottom: 4 }, children: [
        KovaxH('b', { className: 'kvx-grow', style: { fontSize: 13.5 }, children: sc.name || sc.id }),
        KovaxH('button', {
          type: 'button', className: 'kvx-btn kvx-ghost kvx-icon', title: props.fav ? 'Remove from favorites' : 'Add to favorites',
          'aria-pressed': props.fav ? 'true' : 'false', 'aria-label': props.fav ? 'Remove from favorites' : 'Add to favorites',
          onClick: e => { if (e && e.stopPropagation) e.stopPropagation(); props.onFav(sc.id) },
          children: KovaxH(KovaxIcon, { name: props.fav ? 'star-full' : 'star-empty' })
        })
      ] }),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { marginBottom: 6, gap: 4 }, children: [
        KovaxH(KovaxTag, { tone: 'accent', children: KX_CATEGORY_LABELS[sc.category] || sc.category || 'Scenario' }),
        sc.custom ? KovaxH(KovaxTag, { tone: 'vio', children: 'Custom' }) : null,
        bench ? KovaxH(Badge, { variant: 'default', size: 'xs', children: 'Benchmark ' + bench }) : null
      ] }),
      KovaxH('div', { className: 'kvx-sub kvx-small', style: { marginBottom: 8, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: 32 }, children: sc.description || KX_KIND_LABELS[sc.kind] || '' }),
      KovaxHs('div', { className: 'kvx-row kvx-between', children: [
        KovaxH(KovaxDots, { n: sc.difficulty }),
        KovaxHs('div', { className: 'kvx-row', style: { gap: 6 }, children: [
          pb ? KovaxH(Badge, { variant: 'success', size: 'xs', children: 'PB ' + KX_fmtNum(pb.score) }) : KovaxH('span', { className: 'kvx-sub kvx-small', children: 'No PB' }),
          KovaxH('span', { className: 'kvx-sub kvx-small', title: 'Plays', children: (Number(sc.plays) || 0) + ' plays' })
        ] })
      ] })
    ]
  })
}

function KovaxViewScenarios(props) {
  const boot = props.boot || {}
  const scenarios = Array.isArray(boot.scenarios) ? boot.scenarios : []
  const favorites = Array.isArray(props.favorites) ? props.favorites : []
  const recents = Array.isArray(props.recents) ? props.recents : []
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [sort, setSort] = useState('recommended')
  const [favOnly, setFavOnly] = useState(false)
  const [recentOnly, setRecentOnly] = useState(false)
  const [customOnly, setCustomOnly] = useState(false)

  const needle = q.trim().toLowerCase()
  let list = scenarios.filter(sc => {
    if (!sc) return false
    if (cat !== 'all' && sc.category !== cat) return false
    if (favOnly && favorites.indexOf(sc.id) < 0) return false
    if (recentOnly && recents.indexOf(sc.id) < 0) return false
    if (customOnly && !sc.custom) return false
    if (!needle) return true
    const hay = ((sc.name || '') + ' ' + (sc.description || '') + ' ' + (Array.isArray(sc.tags) ? sc.tags.join(' ') : '') + ' ' + (sc.category || '') + ' ' + (sc.kind || '')).toLowerCase()
    return hay.indexOf(needle) >= 0
  })
  const pbOf = sc => (sc.pb && Number.isFinite(Number(sc.pb.score)) ? Number(sc.pb.score) : -1)
  const benchOf = sc => (Number.isFinite(Number(sc.benchmark_order)) && Number(sc.benchmark_order) > 0 ? Number(sc.benchmark_order) : 999)
  if (sort === 'name') list = list.slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
  else if (sort === 'difficulty') list = list.slice().sort((a, b) => (Number(b.difficulty) || 0) - (Number(a.difficulty) || 0) || String(a.name || '').localeCompare(String(b.name || '')))
  else if (sort === 'pb') list = list.slice().sort((a, b) => pbOf(b) - pbOf(a) || String(a.name || '').localeCompare(String(b.name || '')))
  else list = list.slice().sort((a, b) => benchOf(a) - benchOf(b) || (Number(b.best_rating) || 0) - (Number(a.best_rating) || 0) || String(a.name || '').localeCompare(String(b.name || '')))

  const favSet = new Set(favorites)
  return KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
    KovaxHs('div', { className: 'kvx-head', children: [
      KovaxH('h1', { className: 'kvx-h1', children: 'Scenarios' }),
      KovaxH('span', { className: 'kvx-sub', children: list.length + ' of ' + scenarios.length + ' scenarios' })
    ] }),
    KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
      KovaxH('input', { type: 'search', className: 'kvx-input kvx-search', placeholder: 'Search scenarios, categories, tags\u2026', value: q, 'aria-label': 'Search scenarios', onChange: e => setQ(e && e.target ? e.target.value : '') }),
      KovaxH('button', { type: 'button', className: 'kvx-pill kvx-star' + (favOnly ? ' on' : ''), 'aria-pressed': favOnly ? 'true' : 'false', onClick: () => setFavOnly(v => !v), children: [KovaxH(KovaxIcon, { key: 'i', name: 'star-full' }), 'Favorites'] }),
      KovaxH('button', { type: 'button', className: 'kvx-pill' + (recentOnly ? ' on' : ''), 'aria-pressed': recentOnly ? 'true' : 'false', onClick: () => setRecentOnly(v => !v), children: 'Recent' }),
      KovaxH('button', { type: 'button', className: 'kvx-pill' + (customOnly ? ' on' : ''), 'aria-pressed': customOnly ? 'true' : 'false', title: 'Show only Custom Lab scenarios', onClick: () => setCustomOnly(v => !v), children: 'Custom only' }),
      KovaxHs('div', { className: 'kvx-row kvx-grow', style: { justifyContent: 'flex-end' }, children: [
        KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Sort' }),
        KovaxHs('select', { className: 'kvx-select', value: sort, 'aria-label': 'Sort scenarios', onChange: e => setSort(e.target.value), children: [
          KovaxH('option', { value: 'recommended', children: 'Recommended' }),
          KovaxH('option', { value: 'name', children: 'Name' }),
          KovaxH('option', { value: 'difficulty', children: 'Difficulty' }),
          KovaxH('option', { value: 'pb', children: 'PB' })
        ] })
      ] })
    ] }),
    KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
      KovaxH('button', { key: 'all', type: 'button', className: 'kvx-pill' + (cat === 'all' ? ' on' : ''), 'aria-pressed': cat === 'all' ? 'true' : 'false', onClick: () => setCat('all'), children: 'All' }),
      ...KX_CATEGORIES.map(c => KovaxH('button', { key: c, type: 'button', className: 'kvx-pill' + (cat === c ? ' on' : ''), 'aria-pressed': cat === c ? 'true' : 'false', onClick: () => setCat(c), children: KX_CATEGORY_LABELS[c] }))
    ] }),
    list.length
      ? KovaxH('div', { className: 'kvx-grid', children: list.map(sc => KovaxH(KovaxScenarioCard, {
        key: sc.id, sc: sc, fav: favSet.has(sc.id),
        onOpen: id => props.onOpen(id),
        onFav: id => props.onToggleFavorite(id)
      })) })
      : KovaxEmpty({ children: 'No scenarios match these filters.' })
  ] })
}

function KovaxViewDetail(props) {
  const boot = props.boot || {}
  const scenario = KX_findScenario(boot, props.id)
  const favorites = Array.isArray(props.favorites) ? props.favorites : []
  const fav = favorites.indexOf(props.id) >= 0
  const [dur, setDur] = useState(60)
  const [runs, setRuns] = useState(null)
  const [runsErr, setRunsErr] = useState(null)

  useEffect(() => {
    let alive = true
    setRuns(null)
    setRunsErr(null)
    if (!props.id) return
    KX_rest('/runs?scenario_id=' + encodeURIComponent(props.id) + '&limit=20', { timeoutMs: 8000 }).then(res => {
      if (!alive) return
      if (res && res.ok !== false) setRuns(Array.isArray(res.runs) ? res.runs : [])
      else setRunsErr((res && res.error) || 'Run history unavailable')
    })
    return () => { alive = false }
  }, [props.id])

  if (!scenario) {
    return KovaxHs('div', { className: 'kvx-col', children: [
      KovaxErrorState({ title: 'Scenario not found', message: 'This scenario is not in the catalog anymore (it may have been deleted from Custom Lab).', onRetry: props.onBack, retryLabel: 'Back to scenarios' })
    ] })
  }
  const pb = scenario.pb || null
  const vals = Array.isArray(runs) ? runs.slice().reverse().map(r => (Number(r.rating) ? Number(r.rating) : Number(r.score) || 0)) : []
  const bench = Number.isFinite(Number(scenario.benchmark_order)) && Number(scenario.benchmark_order) > 0 ? Number(scenario.benchmark_order) : 0
  const params = scenario.params && typeof scenario.params === 'object' ? scenario.params : {}
  const paramKeys = Object.keys(params).slice(0, 10)

  return KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
    KovaxHs('div', { className: 'kvx-head', children: [
      KovaxH(KovaxBtn, { variant: 'ghost', onClick: props.onBack, children: '\u2190 Scenarios' }),
      KovaxH('h1', { className: 'kvx-h1 kvx-grow', children: scenario.name || scenario.id }),
      KovaxH('button', {
        type: 'button', className: 'kvx-pill kvx-star' + (fav ? ' on' : ''), 'aria-pressed': fav ? 'true' : 'false',
        onClick: () => props.onToggleFavorite(scenario.id),
        children: [KovaxH(KovaxIcon, { key: 'i', name: fav ? 'star-full' : 'star-empty' }), fav ? 'Favorited' : 'Favorite']
      })
    ] }),
    KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
      KovaxH(KovaxTag, { tone: 'accent', children: KX_CATEGORY_LABELS[scenario.category] || scenario.category }),
      KovaxH(KovaxTag, { children: KX_KIND_LABELS[scenario.kind] || scenario.kind }),
      KovaxH(KovaxTag, { children: scenario.camera === 'cursor' ? 'Cursor aim' : 'Mouse-look aim' }),
      scenario.shape ? KovaxH(KovaxTag, { children: 'Shape: ' + scenario.shape }) : null,
      bench ? KovaxH('span', { className: 'kvx-tag kvx-info', children: 'Benchmark task ' + bench }) : null,
      scenario.custom ? KovaxH(KovaxTag, { tone: 'vio', children: 'Custom' }) : null,
      KovaxDots({ n: scenario.difficulty })
    ] }),
    KovaxHs('div', { className: 'kvx-cols', children: [
      KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
        KovaxHs('div', { className: 'kvx-card kvx-col', children: [
          KovaxH('p', { style: { margin: 0 }, children: scenario.description || 'No description.' }),
          scenario.coach_tip ? KovaxHs('div', { className: 'kvx-row kvx-top', style: { gap: 6 }, children: [
            KovaxH(KovaxIcon, { name: 'lightbulb' }),
            KovaxH('span', { className: 'kvx-sub', children: 'Coach cue: ' + scenario.coach_tip })
          ] }) : null
        ] }),
        KovaxHs('div', { className: 'kvx-card kvx-col', children: [
          KovaxH('span', { className: 'kvx-flabel', children: 'Run length' }),
          KovaxHs('div', { className: 'kvx-row kvx-wrap', children: KX_DURATIONS.map(d => KovaxH('button', {
            key: String(d.s), type: 'button', className: 'kvx-pill' + (dur === d.s ? ' on' : ''), 'aria-pressed': dur === d.s ? 'true' : 'false',
            onClick: () => setDur(d.s), children: d.label
          })) }),
          dur === 0 ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Endless: finish with Enter or Pause \u2192 Finish run. Runs under 5 s are not saved.' }) : null,
          KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
            KovaxH(KovaxBtn, { variant: 'default', onClick: () => props.onPlay(scenario, dur), children: 'Start \u00b7 ' + (dur === 0 ? 'Endless' : dur + 's') }),
            KovaxH(KovaxBtn, { onClick: () => props.onTune(scenario), title: 'Open in Custom Lab', children: 'Tune in Lab' })
          ] })
        ] }),
        KovaxSection({
          title: 'History for this scenario',
          children: runsErr
            ? KovaxH('div', { className: 'kvx-sub', children: runsErr })
            : runs === null
              ? KovaxLoading({ label: 'Loading runs\u2026' })
              : runs.length
                ? KovaxH('div', { className: 'kvx-list', children: runs.map((r, i) => KovaxH(KovaxRunRow, { key: r.id !== undefined ? r.id : i, run: r })) })
                : KovaxEmpty({ children: 'No runs recorded for this scenario yet.' })
        })
      ] }),
      KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
        KovaxHs('div', { className: 'kvx-card kvx-col', children: [
          KovaxH('span', { className: 'kvx-flabel', children: 'Personal best' }),
          KovaxHs('div', { className: 'kvx-row kvx-top', children: [
            KovaxH('span', { className: 'kvx-big kvx-grow', children: pb ? KX_fmtNum(pb.score) : '\u2014' }),
            pb ? KovaxH(KovaxTag, { tone: 'good', children: KX_fmtPct(pb.accuracy, 1) + ' acc' }) : null
          ] }),
          KovaxH('span', { className: 'kvx-sub kvx-small', children: pb ? ('Rating ' + Math.round(Number(pb.rating) || 0) + ' \u00b7 ' + KX_fmtDate(pb.at)) : 'No eligible PB yet (needs 15 s or longer, non-daily).' }),
          KovaxH('span', { className: 'kvx-flabel', style: { marginTop: 6 }, children: 'Recent form (rating / score)' }),
          KovaxH(KovaxSpark, { values: vals, height: 52 }),
          KovaxHs('div', { className: 'kvx-row kvx-between', children: [
            KovaxH('span', { className: 'kvx-sub kvx-small', children: (Number(scenario.plays) || 0) + ' plays' }),
            KovaxH('span', { className: 'kvx-sub kvx-small', children: scenario.last_played_at ? 'Last ' + KX_fmtAgo(scenario.last_played_at) : 'Never played' })
          ] })
        ] }),
        KovaxHs('div', { className: 'kvx-card kvx-col', children: [
          KovaxH('span', { className: 'kvx-flabel', children: 'Scenario parameters' }),
          paramKeys.length
            ? KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { gap: 4 }, children: paramKeys.map(k => KovaxH('span', { key: k, className: 'kvx-tag', children: k + ': ' + (typeof params[k] === 'boolean' ? (params[k] ? 'on' : 'off') : params[k]) })) })
            : KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Default parameters.' }),
          scenario.par_rate ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Par score rate: ' + KX_fmtNum(scenario.par_rate) + ' / min' }) : null
        ] })
      ] })
    ] })
  ] })
}

function KovaxRoutineEditor(props) {
  const draft = props.draft
  const scenarios = Array.isArray(props.scenarios) ? props.scenarios : []
  const [name, setName] = useState(draft.name || '')
  const [desc, setDesc] = useState(draft.description || '')
  const [items, setItems] = useState(Array.isArray(draft.items) && draft.items.length ? draft.items.map(it => Object.assign({}, it)) : [{ scenario_id: scenarios.length ? scenarios[0].id : 'static-grid', duration_s: 30, rounds: 1 }])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)

  const setItem = (i, patch) => setItems(prev => prev.map((it, idx) => (idx === i ? Object.assign({}, it, patch) : it)))
  const move = (i, dir) => setItems(prev => {
    const j = i + dir
    if (j < 0 || j >= prev.length) return prev
    const copy = prev.slice()
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
    return copy
  })
  const remove = i => setItems(prev => prev.filter((_, idx) => idx !== i))
  const add = () => setItems(prev => prev.length >= 12 ? prev : prev.concat([{ scenario_id: scenarios.length ? scenarios[0].id : 'static-grid', duration_s: 30, rounds: 1 }]))
  const total = items.reduce((s, it) => s + (Number(it.duration_s) || 0) * Math.max(1, Number(it.rounds) || 1), 0)

  const save = async () => {
    const nm = name.trim()
    if (!nm) { setErr('Routine name is required.'); return }
    if (!items.length) { setErr('Add at least one item.'); return }
    setBusy(true)
    setErr(null)
    try {
      await props.onSave({
        id: draft.id || null,
        name: nm.slice(0, 60),
        description: desc.trim().slice(0, 200),
        items: items.map(it => ({ scenario_id: it.scenario_id, duration_s: Number(it.duration_s) || 30, rounds: Math.max(1, Math.min(5, Number(it.rounds) || 1)) }))
      })
    } catch (e) {
      setErr(e && e.message ? String(e.message) : 'Could not save routine')
    }
    setBusy(false)
  }

  return KovaxHs('div', { className: 'kvx-modal-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': draft.id ? 'Edit routine' : 'New routine', children: [
    KovaxHs('div', { className: 'kvx-modal', children: [
      KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: draft.id ? 'Edit routine' : 'New routine' }),
      KovaxHs('div', { className: 'kvx-set', children: [
        KovaxH(KovaxField, { label: 'Name', children: KovaxH('input', { className: 'kvx-input', value: name, maxLength: 60, placeholder: 'My routine', onChange: e => setName(e.target.value) }) }),
        KovaxH(KovaxField, { label: 'Description', children: KovaxH('input', { className: 'kvx-input', value: desc, maxLength: 200, placeholder: 'What is this session for?', onChange: e => setDesc(e.target.value) }) })
      ] }),
      KovaxHs('div', { className: 'kvx-col', children: [
        KovaxH('span', { className: 'kvx-flabel', children: 'Items \u00b7 ' + items.length + ' / 12 \u00b7 total ' + KX_fmtDuration(total) }),
        ...items.map((it, i) => KovaxHs('div', { key: i, className: 'kvx-row kvx-wrap', children: [
          KovaxH('span', { className: 'kvx-sub kvx-small', style: { width: 18 }, children: String(i + 1) }),
          KovaxHs('select', { className: 'kvx-select kvx-grow', style: { minWidth: 150 }, value: it.scenario_id, 'aria-label': 'Scenario', onChange: e => setItem(i, { scenario_id: e.target.value }), children: scenarios.map(sc => KovaxH('option', { key: sc.id, value: sc.id, children: sc.name + (sc.custom ? ' (custom)' : '') })) }),
          KovaxHs('select', { className: 'kvx-select', value: Number(it.duration_s), 'aria-label': 'Duration', onChange: e => setItem(i, { duration_s: Number(e.target.value) }), children: KX_ROUTINE_DURATIONS.map(s => KovaxH('option', { key: s, value: s, children: s + 's' })) }),
          KovaxHs('select', { className: 'kvx-select', value: Math.max(1, Number(it.rounds) || 1), 'aria-label': 'Reps', onChange: e => setItem(i, { rounds: Number(e.target.value) }), children: [1, 2, 3, 4, 5].map(r => KovaxH('option', { key: r, value: r, children: r + ' \u00d7' })) }),
          KovaxH('button', { type: 'button', className: 'kvx-btn kvx-ghost kvx-icon', title: 'Move up', disabled: i === 0, onClick: () => move(i, -1), children: '\u2191' }),
          KovaxH('button', { type: 'button', className: 'kvx-btn kvx-ghost kvx-icon', title: 'Move down', disabled: i === items.length - 1, onClick: () => move(i, 1), children: '\u2193' }),
          KovaxH('button', { type: 'button', className: 'kvx-btn kvx-ghost kvx-icon', title: 'Remove item', onClick: () => remove(i), 'aria-label': 'Remove item', children: '\u2715' })
        ] }))
      ] }),
      KovaxH('div', { className: 'kvx-row', children: [
        KovaxH(KovaxBtn, { onClick: add, disabled: items.length >= 12, children: '+ Add item' })
      ] }),
      err ? KovaxH('div', { className: 'kvx-sub', style: { color: 'var(--ui-red)' }, children: err }) : null,
      KovaxHs('div', { className: 'kvx-row kvx-between', style: { marginTop: 4 }, children: [
        KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Durations 15–120 s, 1–5 reps per item, 1–12 items.' }),
        KovaxHs('div', { className: 'kvx-row', children: [
          KovaxH(KovaxBtn, { variant: 'ghost', onClick: props.onClose, children: 'Cancel' }),
          KovaxH(KovaxBtn, { variant: 'default', disabled: busy, onClick: save, children: busy ? 'Saving\u2026' : 'Save routine' })
        ] })
      ] })
    ] })
  ] })
}

function KovaxViewRoutines(props) {
  const boot = props.boot || {}
  const routines = Array.isArray(boot.routines) ? boot.routines : []
  const scenarios = Array.isArray(boot.scenarios) ? boot.scenarios : []
  const [editor, setEditor] = useState(null)
  const [confirmDel, setConfirmDel] = useState(null)

  const startNew = () => setEditor({ id: null, name: '', description: '', items: [{ scenario_id: scenarios.length ? scenarios[0].id : 'static-grid', duration_s: 30, rounds: 1 }] })
  const edit = r => setEditor({ id: r.id, name: r.name || '', description: r.description || '', items: (Array.isArray(r.items) ? r.items : []).map(it => ({ scenario_id: it.scenario_id, duration_s: Number(it.duration_s) || 30, rounds: Number(it.rounds) || 1 })) })
  const duplicate = r => setEditor({ id: null, name: (r.name || 'Routine') + ' (copy)', description: r.description || '', items: (Array.isArray(r.items) ? r.items : []).map(it => ({ scenario_id: it.scenario_id, duration_s: Number(it.duration_s) || 30, rounds: Number(it.rounds) || 1 })) })
  const saveEditor = async draft => {
    const res = await KX_post('/routines', { id: draft.id || null, name: draft.name, description: draft.description, items: draft.items })
    if (!res || res.ok === false) throw new Error((res && res.error) || 'Could not save routine')
    setEditor(null)
    if (props.onToast) props.onToast('Routine saved')
    props.onRefresh()
  }
  const del = async id => {
    setConfirmDel(null)
    const res = await KX_del('/routines/' + encodeURIComponent(id))
    if (res && res.ok !== false) { if (props.onToast) props.onToast('Routine deleted'); props.onRefresh() }
    else if (props.onToast) props.onToast((res && res.error) || 'Could not delete routine', true)
  }

  return KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
    KovaxHs('div', { className: 'kvx-head', children: [
      KovaxH('h1', { className: 'kvx-h1 kvx-grow', children: 'Routines' }),
      KovaxH(KovaxBtn, { variant: 'default', onClick: startNew, children: '+ New routine' })
    ] }),
    KovaxH('div', { className: 'kvx-sub', children: 'Built-in sessions and your own lists. Each item runs for its duration, repeated for its reps; results hand off to the next item.' }),
    routines.length
      ? KovaxH('div', { className: 'kvx-grid kvx-g2', children: routines.map(r => {
        const items = Array.isArray(r.items) ? r.items : []
        const total = Number(r.total_s) || items.reduce((s, it) => s + (Number(it.duration_s) || 0) * Math.max(1, Number(it.rounds) || 1), 0)
        return KovaxHs('div', { key: r.id, className: 'kvx-card kvx-col', children: [
          KovaxHs('div', { className: 'kvx-row kvx-top', children: [
            KovaxH('b', { className: 'kvx-grow', style: { fontSize: 14 }, children: r.name || r.id }),
            r.builtin ? KovaxH(KovaxTag, { children: 'Built-in' }) : KovaxH(KovaxTag, { tone: 'vio', children: 'Custom' }),
            KovaxH(KovaxTag, { tone: 'info', children: KX_fmtDuration(total) })
          ] }),
          r.description ? KovaxH('span', { className: 'kvx-sub kvx-small', children: r.description }) : null,
          KovaxHs('div', { className: 'kvx-list', children: items.map((it, i) => {
            const sc = KX_findScenario(boot, it.scenario_id)
            return KovaxHs('div', { key: i, className: 'kvx-row kvx-between', style: { fontSize: 12 }, children: [
              KovaxH('span', { className: 'kvx-grow', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: (i + 1) + '. ' + (it.name || (sc && sc.name) || it.scenario_id) }),
              KovaxH('span', { className: 'kvx-sub kvx-small kvx-num', children: (Number(it.duration_s) || 0) + 's' + ((Number(it.rounds) || 1) > 1 ? ' \u00d7 ' + it.rounds : '') })
            ] })
          }) }),
          KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { marginTop: 'auto' }, children: [
            KovaxH(KovaxBtn, { variant: 'default', onClick: () => props.onStart(r), children: 'Start' }),
            KovaxH(KovaxBtn, { onClick: () => duplicate(r), children: 'Duplicate' }),
            r.builtin ? null : KovaxH(KovaxBtn, { onClick: () => edit(r), children: 'Edit' }),
            r.builtin ? null : (confirmDel === r.id
              ? KovaxH(KovaxBtn, { variant: 'destructive', onClick: () => del(r.id), children: 'Confirm delete' })
              : KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => setConfirmDel(r.id), children: 'Delete' }))
          ] })
        ] })
      }) })
      : KovaxEmpty({ children: 'No routines available.' }),
    editor ? KovaxH(KovaxRoutineEditor, { draft: editor, scenarios: scenarios, onClose: () => setEditor(null), onSave: saveEditor }) : null
  ] })
}

// ===========================================================================
// Views: Benchmark, Progress, Custom Lab, Settings
// ===========================================================================

function KovaxViewBenchmark(props) {
  const boot = props.boot || {}
  const bench = boot.benchmark || {}
  const active = bench.active || null
  const latest = bench.latest || null
  const recent = Array.isArray(bench.recent) ? bench.recent : []
  const [busy, setBusy] = useState(false)
  const [confirmAbandon, setConfirmAbandon] = useState(false)
  const [err, setErr] = useState(null)

  const tasks = (Array.isArray(boot.scenarios) ? boot.scenarios : [])
    .filter(sc => !sc.custom && Number.isFinite(Number(sc.benchmark_order)) && Number(sc.benchmark_order) > 0)
    .sort((a, b) => Number(a.benchmark_order) - Number(b.benchmark_order))
  const doneMap = {}
  if (active && Array.isArray(active.done)) {
    for (let i = 0; i < active.done.length; i++) {
      const d = active.done[i]
      if (d && d.scenario_id) doneMap[d.scenario_id] = d
    }
  }
  const latestTasks = {}
  if (latest && Array.isArray(latest.task_scores)) {
    for (let i = 0; i < latest.task_scores.length; i++) {
      const t = latest.task_scores[i]
      if (t && t.scenario_id) latestTasks[t.scenario_id] = t
    }
  }
  const doneCount = active ? (Array.isArray(active.done) ? active.done.length : 0) : 0
  const nextSc = active && active.next_scenario_id ? KX_findScenario(boot, active.next_scenario_id) : null

  const startNew = async () => {
    setBusy(true)
    setErr(null)
    const res = await KX_post('/benchmarks/start', {})
    setBusy(false)
    if (!res || res.ok === false) { setErr((res && res.error) || 'Could not start benchmark'); return }
    const attempt = res.benchmark || null
    if (attempt && attempt.next_scenario_id) {
      props.onRefresh()
      props.onResumeAttempt(attempt)
    } else {
      props.onRefresh()
    }
  }
  const abandon = async () => {
    setConfirmAbandon(false)
    setBusy(true)
    setErr(null)
    const res = await props.onAbandon()
    setBusy(false)
    if (res && res.ok === false) setErr(res.error || 'Could not abandon attempt')
  }

  const latestTier = latest && latest.tier ? latest.tier : null
  const nextTier = latest && latest.next_tier ? latest.next_tier : null
  const nextAt = latest && Number.isFinite(Number(latest.next_at)) ? Number(latest.next_at) : null
  const latestScore = latest && Number.isFinite(Number(latest.score)) ? Number(latest.score) : 0
  const trendVals = recent.slice().reverse().map(r => Number(r && r.score)).filter(v => Number.isFinite(v))

  return KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
    KovaxH('h1', { className: 'kvx-h1', children: 'Benchmark' }),
    KovaxHs('div', { className: 'kvx-card kvx-col', children: [
      KovaxH('span', { style: { fontWeight: 600 }, children: 'Nine tasks, one score, eight tiers' }),
      KovaxH('span', { className: 'kvx-sub', children: 'Each task is a fixed 60-second run in a set order. Your benchmark score is the mean of the nine scenario ratings from one attempt. Tiers: ' + KX_TIERS.join(' \u2192 ') + '.' }),
      KovaxH('span', { className: 'kvx-sub kvx-small', children: 'An attempt can be paused by quitting; it stays active until finished or abandoned. Benchmark runs never replace your benchmark tier unless the whole attempt completes.' })
    ] }),
    err ? KovaxH('div', { className: 'kvx-sub', style: { color: 'var(--ui-red)' }, children: err }) : null,
    active
      ? KovaxHs('div', { className: 'kvx-card kvx-col', children: [
        KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
          KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: 'Active attempt' }),
          KovaxH(KovaxTag, { tone: 'accent', children: doneCount + ' / 9 done' }),
          KovaxH('span', { className: 'kvx-sub kvx-small', children: 'started ' + KX_fmtAgo(active.started_at) })
        ] }),
        KovaxH(KovaxBar, { value: doneCount, max: 9 }),
        KovaxH('span', { className: 'kvx-sub', children: nextSc ? ('Next task: ' + nextSc.name + ' (' + (Number(active.next_index) + 1 || doneCount + 1) + ' of 9)') : 'All nine tasks recorded \u2014 finish by completing the attempt.' }),
        KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
          KovaxH(KovaxBtn, { variant: 'default', disabled: busy || !nextSc, onClick: () => props.onResumeAttempt(active), children: nextSc ? 'Resume \u00b7 ' + nextSc.name : 'No next task' }),
          confirmAbandon
            ? KovaxH(KovaxBtn, { variant: 'destructive', disabled: busy, onClick: abandon, children: 'Confirm abandon' })
            : KovaxH(KovaxBtn, { variant: 'ghost', disabled: busy, onClick: () => setConfirmAbandon(true), children: 'Abandon attempt' })
        ] }),
        confirmAbandon ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Abandoning keeps the completed runs in history but the attempt can no longer be resumed.' }) : null
      ] })
      : KovaxHs('div', { className: 'kvx-card kvx-row kvx-wrap', children: [
        KovaxH(KovaxBtn, { variant: 'default', disabled: busy, onClick: startNew, children: busy ? 'Starting\u2026' : 'Start benchmark' }),
        KovaxH('span', { className: 'kvx-sub kvx-small', children: 'About 9 minutes. You can stop between tasks and resume later.' })
      ] }),
    KovaxHs('div', { className: 'kvx-cols', children: [
      KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
        KovaxSection({
          title: 'Tasks',
          children: KovaxHs('div', { className: 'kvx-scroll-x', children: [
            KovaxHs('table', { className: 'kvx-table', children: [
              KovaxH('thead', { children: KovaxHs('tr', { children: [KovaxH('th', { children: '#' }), KovaxH('th', { children: 'Scenario' }), KovaxH('th', { children: 'Category' }), KovaxH('th', { className: 'kvx-r', children: 'PB' }), KovaxH('th', { className: 'kvx-r', children: 'Status' })] }) }),
              KovaxH('tbody', { children: tasks.map(sc => {
                const d = doneMap[sc.id]
                const lt = latestTasks[sc.id]
                const isNext = active && active.next_scenario_id === sc.id
                return KovaxHs('tr', { key: sc.id, children: [
                  KovaxH('td', { className: 'kvx-num kvx-muted', children: String(sc.benchmark_order) }),
                  KovaxH('td', { children: sc.name }),
                  KovaxH('td', { className: 'kvx-muted', children: KX_CATEGORY_LABELS[sc.category] || sc.category }),
                  KovaxH('td', { className: 'kvx-r kvx-num', children: sc.pb ? KX_fmtNum(sc.pb.score) : '\u2014' }),
                  KovaxH('td', { className: 'kvx-r', children: d ? KovaxH('span', { className: 'kvx-tag kvx-good', children: 'Done ' + KX_fmtNum(d.score) }) : (isNext ? KovaxH('span', { className: 'kvx-tag kvx-accent', children: 'Next' }) : (lt ? KovaxH('span', { className: 'kvx-tag', children: 'Last ' + KX_fmtNum(lt.score) }) : KovaxH('span', { className: 'kvx-sub kvx-small', children: '\u2014' }))) })
                ] })
              }) })
            ] })
          ] })
        }),
        latest
          ? KovaxHs('div', { className: 'kvx-card kvx-col', children: [
            KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
              KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: 'Latest result' }),
              KovaxH(KovaxTag, { tone: 'accent', children: 'Tier: ' + (latestTier || 'Dormant') }),
              KovaxH('span', { className: 'kvx-sub kvx-small', children: latest.completed_at ? KX_fmtDate(latest.completed_at) : '' })
            ] }),
            KovaxHs('div', { className: 'kvx-row kvx-top', children: [
              KovaxH('span', { className: 'kvx-big', children: latestScore.toFixed(1) }),
              KovaxHs('div', { className: 'kvx-col', style: { gap: 2 }, children: [
                KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Benchmark score' }),
                KovaxH('span', { className: 'kvx-sub kvx-small', children: nextTier ? ('Next tier: ' + nextTier + ' at ' + (nextAt !== null ? nextAt : '?') + (nextAt !== null ? ' (' + Math.max(0, nextAt - latestScore).toFixed(1) + ' to go)' : '')) : 'Top tier reached \u2014 Singularity.' })
              ] })
            ] }),
            latest.pillars ? KovaxHs('div', { className: 'kvx-row', style: { justifyContent: 'center' }, children: [KovaxH(KovaxRadar, { scores: latest.pillars })] }) : null
          ] })
          : KovaxEmpty({ children: 'No completed benchmark yet. Finish all nine tasks to earn a tier.' })
      ] }),
      KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
        KovaxSection({
          title: 'History',
          children: recent.length
            ? KovaxH('div', { className: 'kvx-col', children: [
              trendVals.length === 0
                ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'No benchmark attempts yet' })
                : (trendVals.length === 1
                  ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Play one more benchmark to unlock the trend' })
                  : KovaxH(KovaxSpark, { values: trendVals, height: 48 })),
              KovaxH('div', { className: 'kvx-list', children: recent.map(r => KovaxHs('div', { key: String(r.id), className: 'kvx-item', children: [
                KovaxH('span', { className: 'kvx-small kvx-muted kvx-num', style: { width: 46 }, children: KX_fmtDate(r.completed_at) }),
                KovaxH('span', { className: 'kvx-grow', children: r.tier || 'Dormant' }),
                KovaxH('b', { className: 'kvx-num kvx-small', children: Number(r.score || 0).toFixed(1) })
              ] })) })
            ] })
            : KovaxEmpty({ children: 'Completed benchmarks appear here.' })
        }),
        latest && Array.isArray(latest.task_scores) && latest.task_scores.length
          ? KovaxSection({
            title: 'Task ratings',
            children: KovaxH('div', { className: 'kvx-list', children: latest.task_scores.map(t => KovaxHs('div', { key: t.scenario_id, className: 'kvx-col', style: { gap: 3 }, children: [
              KovaxHs('div', { className: 'kvx-row kvx-between', children: [
                KovaxH('span', { className: 'kvx-small', children: t.name || t.scenario_id }),
                KovaxH('span', { className: 'kvx-small kvx-num kvx-dim', children: 'Rating ' + Math.round(Number(t.rating) || 0) })
              ] }),
              KovaxH(KovaxBar, { value: Number(t.rating) || 0, max: 100, thin: true })
            ] })) })
          })
          : null
      ] })
    ] })
  ] })
}

function KovaxViewProgress(props) {
  const boot = props.boot || {}
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setErr(null)
    KX_rest('/progress?days=' + days, { timeoutMs: 10000 }).then(res => {
      if (!alive) return
      setLoading(false)
      if (res && res.ok !== false) setData(res)
      else { setErr((res && res.error) || 'Progress unavailable'); setData(null) }
    })
    return () => { alive = false }
  }, [days, props.bootAt, tick])

  const daily = data && Array.isArray(data.daily) ? data.daily : []
  const categories = data && Array.isArray(data.categories) ? data.categories : []
  const pbsRecent = data && Array.isArray(data.pbs_recent) ? data.pbs_recent : []
  const activity = data && Array.isArray(data.activity_dates) ? data.activity_dates : []
  const skills = boot.skills || {}
  const scores = skills.scores || {}
  const achievements = Array.isArray(boot.achievements) ? boot.achievements : []
  const weekly = boot.weekly || {}

  const ranked = KX_PILLARS
    .filter(k => k !== 'consistency' || Number(scores[k]) > 0)
    .map(k => ({ k: k, v: Math.round(Number(scores[k]) || 0) }))
    .sort((a, b) => b.v - a.v)
  const strengths = ranked.slice(0, 2)
  const weak = ranked.slice(-2).reverse()

  const catMap = {}
  for (let i = 0; i < categories.length; i++) { if (categories[i] && categories[i].category) catMap[categories[i].category] = categories[i] }
  const catRows = KX_CATEGORIES.map(c => Object.assign({ category: c, runs: 0, minutes: 0, avg_accuracy: 0, best_score: 0, avg_rating: 0 }, catMap[c] || {}))

  const today = new Date()
  const daySet = new Set(activity)
  const cal = []
  for (let i = 27; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
    const iso = KX_isoLocalDate(d)
    cal.push({ iso: iso, on: daySet.has(iso), today: i === 0 })
  }
  const unlocked = achievements.filter(a => a && a.unlocked_at).length

  return KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
    KovaxHs('div', { className: 'kvx-head', children: [
      KovaxH('h1', { className: 'kvx-h1 kvx-grow', children: 'Progress' }),
      KovaxHs('div', { className: 'kvx-row', children: KX_PROGRESS_RANGES.map(r => KovaxH('button', {
        key: String(r.d), type: 'button', className: 'kvx-pill' + (days === r.d ? ' on' : ''), 'aria-pressed': days === r.d ? 'true' : 'false',
        onClick: () => setDays(r.d), children: r.label
      })) })
    ] }),
    err
      ? KovaxH(KovaxErrorState, { title: 'Progress unavailable', message: err, onRetry: () => setTick(t => t + 1), retryLabel: 'Retry' })
      : KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
        KovaxH('div', { className: 'kvx-grid kvx-g4', children: [
          KovaxHs('div', { className: 'kvx-card', children: [KovaxH('span', { className: 'kvx-flabel', children: 'Runs in range' }), KovaxH('div', { className: 'kvx-big', children: String(daily.reduce((s, d) => s + (Number(d.runs) || 0), 0)) })] }),
          KovaxHs('div', { className: 'kvx-card', children: [KovaxH('span', { className: 'kvx-flabel', children: 'Minutes in range' }), KovaxH('div', { className: 'kvx-big', children: KX_fmtNum(daily.reduce((s, d) => s + (Number(d.minutes) || 0), 0)) })] }),
          KovaxHs('div', { className: 'kvx-card', children: [KovaxH('span', { className: 'kvx-flabel', children: 'Weekly goal' }), KovaxH('div', { className: 'kvx-big', children: KX_fmtNum(weekly.minutes || 0) + ' / ' + KX_fmtNum(weekly.goal_min || 120) }), KovaxH('span', { className: 'kvx-sub kvx-small', children: 'minutes' })] }),
          KovaxHs('div', { className: 'kvx-card', children: [KovaxH('span', { className: 'kvx-flabel', children: 'Streak' }), KovaxH('div', { className: 'kvx-big', children: (Number(weekly.streak_days) || 0) + 'd' }), KovaxH('span', { className: 'kvx-sub kvx-small', children: 'consecutive days' })] })
        ] }),
        KovaxHs('div', { className: 'kvx-cols', children: [
          KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
            KovaxSection({
              title: 'Training volume',
              children: loading && !data
                ? KovaxLoading({})
                : KovaxH(KovaxBars, { items: daily.map(d => ({ label: String(d.date || '').slice(5), value: Number(d.minutes) || 0 })), label: 'Minutes per active day' })
            }),
            KovaxSection({
              title: 'Accuracy trend',
              children: loading && !data
                ? KovaxLoading({})
                : KovaxH(KovaxLineChart, { values: daily.map(d => Number(d.avg_accuracy)), label: 'Average accuracy % per day' })
            }),
            KovaxSection({
              title: 'Score rate trend',
              children: loading && !data
                ? KovaxLoading({})
                : KovaxH(KovaxLineChart, { values: daily.map(d => Number(d.total_score_rate)), label: 'Score per minute per day', cls: 'kvx-l2' })
            }),
            KovaxSection({
              title: 'Categories',
              children: KovaxHs('div', { className: 'kvx-scroll-x', children: [
                KovaxHs('table', { className: 'kvx-table', children: [
                  KovaxH('thead', { children: KovaxHs('tr', { children: [KovaxH('th', { children: 'Category' }), KovaxH('th', { className: 'kvx-r', children: 'Runs' }), KovaxH('th', { className: 'kvx-r', children: 'Minutes' }), KovaxH('th', { className: 'kvx-r', children: 'Avg accuracy' }), KovaxH('th', { className: 'kvx-r', children: 'Avg rating' }), KovaxH('th', { className: 'kvx-r', children: 'Best score' })] }) }),
                  KovaxH('tbody', { children: catRows.map(c => KovaxHs('tr', { key: c.category, children: [
                    KovaxH('td', { children: KX_CATEGORY_LABELS[c.category] || c.category }),
                    KovaxH('td', { className: 'kvx-r kvx-num', children: String(Number(c.runs) || 0) }),
                    KovaxH('td', { className: 'kvx-r kvx-num', children: KX_fmtNum(c.minutes || 0) }),
                    KovaxH('td', { className: 'kvx-r kvx-num', children: Number(c.runs) > 0 ? KX_fmtPct(c.avg_accuracy, 1) : '\u2014' }),
                    KovaxH('td', { className: 'kvx-r kvx-num', children: Number(c.runs) > 0 ? String(Math.round(Number(c.avg_rating) || 0)) : '\u2014' }),
                    KovaxH('td', { className: 'kvx-r kvx-num', children: Number(c.runs) > 0 ? KX_fmtNum(c.best_score) : '\u2014' })
                  ] })) })
                ] })
              ] })
            })
          ] }),
          KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
            KovaxSection({ title: 'Skill radar', right: skills.provisional ? KovaxH(KovaxTag, { tone: 'warn', children: 'Provisional' }) : null, children: KovaxH(KovaxRadar, { scores: scores }) }),
            KovaxSection({
              title: 'Insights',
              children: KovaxHs('div', { className: 'kvx-col', style: { gap: 4 }, children: [
                KovaxH('span', { className: 'kvx-sub', children: ranked.length ? ('Strengths: ' + strengths.map(x => KX_PILLAR_LABELS[x.k] + ' (' + x.v + ')').join(', ') + '.') : 'Play a few runs to unlock insights.' }),
                KovaxH('span', { className: 'kvx-sub', children: ranked.length ? ('Focus areas: ' + weak.map(x => KX_PILLAR_LABELS[x.k] + ' (' + x.v + ')').join(', ') + '.') : '' }),
                KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Pillars use your best ratings from the last 60 days, so experimenting never lowers your profile.' })
              ] })
            }),
            KovaxSection({
              title: 'Recent personal bests',
              children: pbsRecent.length
                ? KovaxH('div', { className: 'kvx-list', children: pbsRecent.map(p => KovaxHs('div', { key: p.scenario_id + ':' + (p.at || ''), className: 'kvx-item', children: [
                  KovaxH('span', { className: 'kvx-grow', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: p.name || p.scenario_id }),
                  KovaxH('span', { className: 'kvx-small kvx-muted kvx-num', children: KX_fmtDate(p.at) }),
                  KovaxH('b', { className: 'kvx-num kvx-small', children: KX_fmtNum(p.score) })
                ] })) })
                : KovaxEmpty({ children: 'No PBs in this range.' })
            }),
            KovaxSection({
              title: 'Streak calendar',
              right: KovaxH('span', { className: 'kvx-sub kvx-small', children: 'last 28 days' }),
              children: KovaxH('div', { className: 'kvx-cal', role: 'img', 'aria-label': cal.filter(c => c.on).length + ' active days in the last 28 days', children: cal.map(c => KovaxH('i', { key: c.iso, className: (c.on ? 'on' : '') + (c.today ? ' today' : ''), title: c.iso + (c.on ? ' \u2014 trained' : '') })) })
            })
          ] })
        ] }),
        KovaxSection({
          title: 'Achievements',
          right: KovaxH('span', { className: 'kvx-sub kvx-small', children: unlocked + ' / ' + achievements.length + ' unlocked' }),
          children: achievements.length
            ? KovaxH('div', { className: 'kvx-grid', children: achievements.map(a => KovaxHs('div', { key: a.id, className: 'kvx-ach ' + (a.unlocked_at ? 'on' : 'off'), title: a.unlocked_at ? ('Unlocked ' + KX_fmtDate(a.unlocked_at)) : 'Locked', children: [
              KovaxH('span', { style: { marginTop: 1 }, children: KovaxH(KovaxIcon, { name: a.unlocked_at ? 'trophy' : 'lock' }) }),
              KovaxHs('div', { className: 'kvx-grow', children: [
                KovaxH('b', { children: a.name || a.id }),
                KovaxH('span', { className: 'kvx-sub kvx-small', children: a.description || '' })
              ] })
            ] })) })
            : KovaxEmpty({ children: 'Achievement definitions load from the backend.' })
        })
      ] })
  ] })
}

// ---- Custom Lab -----------------------------------------------------------

const KX_KNOB_LABELS = {
  radius_deg: 'Target size (deg)', spawn_cone_deg: 'Spawn cone (deg)', respawn_ms: 'Respawn delay (ms)',
  count: 'Target count', lifetime_ms: 'Target lifetime (ms)', shrink: 'Shrink by expiry',
  cue_choices: 'Colour choices', cue_count: 'Matching targets', min_sep_deg: 'Min separation (deg)',
  delay_min_ms: 'Min wait before round (ms)', delay_max_ms: 'Max wait before round (ms)',
  speed_deg_s: 'Target speed (deg/s)', turn_ms: 'Turn interval (ms)', turn_jitter_ms: 'Turn jitter (ms)',
  track_hp_ms: 'Tracking HP (ms on target)', region_half_width_deg: 'Path half-width (deg)',
  region_half_height_deg: 'Path half-height (deg)', player_speed: 'Strafe speed (units/s)',
  lane_half_width: 'Strafe lane half-width (units)', pitch_min_deg: 'Min pitch (deg)', pitch_max_deg: 'Max pitch (deg)'
}
const KX_KNOB_DEFAULTS = {
  radius_deg: 2.2, spawn_cone_deg: 35, respawn_ms: 120, count: 3, lifetime_ms: 0, shrink: 0,
  cue_choices: 3, cue_count: 1, min_sep_deg: 5, delay_min_ms: 450, delay_max_ms: 950,
  speed_deg_s: 0, turn_ms: 700, turn_jitter_ms: 250, track_hp_ms: 0, region_half_width_deg: 12,
  region_half_height_deg: 8, player_speed: 3, lane_half_width: 2.2, pitch_min_deg: -22, pitch_max_deg: 22
}

// Whitelisted tunable knobs per archetype (docs/CONTRACTS.md §6.3).
function KX_knobsForKind(kind, camera) {
  const list = []
  const add = (key, min, max, step, int, bool) => {
    list.push({ key: key, label: KX_KNOB_LABELS[key] || key, min: min, max: max, step: step || 1, int: !!int, bool: !!bool })
  }
  add('radius_deg', 0.4, 6, 0.1)
  if (camera === 'look') add('spawn_cone_deg', 5, 180, 5)
  add('respawn_ms', 0, 1000, 10, true)
  if (kind === 'static' || kind === 'popcorn' || kind === 'switch' || kind === 'perception') add('count', kind === 'perception' ? 2 : 1, 6, 1, true)
  if (kind === 'popcorn') { add('lifetime_ms', 500, 8000, 50, true); add('shrink', 0, 0.8, 0.05) }
  if (kind === 'perception') { add('lifetime_ms', 0, 8000, 50, true); add('cue_choices', 2, 5, 1, true); add('cue_count', 1, 2, 1, true); add('min_sep_deg', 0, 30, 1) }
  if (kind === 'reflex') { add('delay_min_ms', 150, 3000, 25, true); add('delay_max_ms', 150, 4000, 25, true); add('lifetime_ms', 0, 4000, 50, true) }
  if (kind === 'switch') { add('speed_deg_s', 0, 30, 0.5); add('turn_ms', 150, 2000, 25, true); add('player_strafe', 0, 0, 0, false, true); add('player_speed', 0.5, 8, 0.1); add('lane_half_width', 0.5, 5, 0.1) }
  if (kind === 'track_smooth' || kind === 'track_reactive') { add('speed_deg_s', 1, 35, 0.5); add('turn_ms', 150, 2000, 25, true); add('turn_jitter_ms', 0, 800, 25, true); add('track_hp_ms', 0, 10000, 100, true); add('region_half_width_deg', 2, 40, 1); add('region_half_height_deg', 2, 30, 1) }
  if (kind === 'strafe_track') { add('speed_deg_s', 1, 35, 0.5); add('turn_ms', 150, 2000, 25, true); add('turn_jitter_ms', 0, 800, 25, true); add('track_hp_ms', 0, 10000, 100, true); add('region_half_width_deg', 2, 40, 1); add('region_half_height_deg', 2, 30, 1); add('player_speed', 0.5, 8, 0.1); add('lane_half_width', 0.5, 5, 0.1) }
  if (camera === 'look') { add('pitch_min_deg', -75, 0, 1); add('pitch_max_deg', 0, 75, 1) }
  return list
}
function KX_shapeAllowed(kind) {
  return kind === 'static' || kind === 'flick' || kind === 'reflex' || kind === 'perception'
}
function KX_initialParams(base, override) {
  const knobs = KX_knobsForKind(base.kind, base.camera)
  const src = override && typeof override === 'object' ? override : (base.params && typeof base.params === 'object' ? base.params : {})
  const out = {}
  for (let i = 0; i < knobs.length; i++) {
    const kn = knobs[i]
    if (kn.bool) { out[kn.key] = src[kn.key] === undefined ? false : !!src[kn.key]; continue }
    const dflt = KX_KNOB_DEFAULTS[kn.key] !== undefined ? KX_KNOB_DEFAULTS[kn.key] : kn.min
    const raw = src[kn.key] === undefined ? dflt : Number(src[kn.key])
    let v = Number.isFinite(raw) ? raw : dflt
    v = Math.min(kn.max, Math.max(kn.min, v))
    out[kn.key] = kn.int ? Math.round(v) : v
  }
  if (out.delay_min_ms !== undefined && out.delay_max_ms !== undefined && out.delay_max_ms < out.delay_min_ms) out.delay_max_ms = out.delay_min_ms
  return out
}
function KX_labInit(boot, prefill) {
  const scenarios = Array.isArray(boot.scenarios) ? boot.scenarios : []
  const builtins = scenarios.filter(s => !s.custom)
  let baseId = 'static-grid'
  let editingId = null
  let name = ''
  let durationS = 60
  let shape = 'orb'
  let override = null
  if (prefill) {
    if (prefill.custom) {
      baseId = prefill.base_id || baseId
      editingId = prefill.id
      name = prefill.name || ''
      durationS = Number(prefill.duration_s) || 60
      shape = prefill.shape || 'orb'
      override = prefill.params || null
    } else {
      baseId = prefill.id
      shape = prefill.shape || 'orb'
    }
  }
  if (!builtins.some(s => s.id === baseId)) baseId = builtins[0] ? builtins[0].id : 'static-grid'
  const base = builtins.find(s => s.id === baseId) || scenarios.find(s => s.id === baseId) || null
  const params = base ? KX_initialParams(base, override) : {}
  if (base && !override) shape = base.shape || 'orb'
  return { baseId: baseId, editingId: editingId, name: name, durationS: durationS, shape: shape, params: params }
}

function KovaxViewLab(props) {
  const boot = props.boot || {}
  const scenarios = Array.isArray(boot.scenarios) ? boot.scenarios : []
  const builtins = scenarios.filter(s => !s.custom)
  const customs = scenarios.filter(s => s.custom)
  const initRef = useRef(null)
  if (!initRef.current) initRef.current = KX_labInit(boot, props.prefill || null)
  const init = initRef.current
  const [baseId, setBaseId] = useState(init.baseId)
  const [editingId, setEditingId] = useState(init.editingId)
  const [name, setName] = useState(init.name)
  const [durationS, setDurationS] = useState(init.durationS)
  const [shape, setShape] = useState(init.shape)
  const [params, setParams] = useState(init.params)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [msg, setMsg] = useState(null)
  const [share, setShare] = useState(null)
  const [importCode, setImportCode] = useState('')
  const [importPreview, setImportPreview] = useState(null)
  const [importErr, setImportErr] = useState(null)
  const [importMsg, setImportMsg] = useState(null)
  const [confirmDel, setConfirmDel] = useState(null)

  const base = builtins.find(s => s.id === baseId) || builtins[0] || null
  const kind = base ? base.kind : 'static'
  const camera = base ? base.camera : 'cursor'
  const knobs = useMemo(() => KX_knobsForKind(kind, camera), [kind, camera])
  const shapeOk = KX_shapeAllowed(kind)

  const setP = (key, value) => setParams(prev => Object.assign({}, prev, { [key]: value }))

  const onBaseChange = id => {
    setBaseId(id)
    const nb = builtins.find(s => s.id === id) || null
    if (nb) {
      setParams(KX_initialParams(nb))
      setShape(nb.shape || 'orb')
    }
    setShare(null)
    setMsg(null)
    setErr(null)
  }
  const resetBuilder = () => {
    const nb = builtins[0] || null
    setEditingId(null)
    setName('')
    setDurationS(60)
    if (nb) { setBaseId(nb.id); setParams(KX_initialParams(nb)); setShape(nb.shape || 'orb') }
    setShare(null); setMsg(null); setErr(null)
  }
  const loadCustom = sc => {
    const nb = builtins.find(s => s.id === (sc.base_id || '')) || null
    setEditingId(sc.id)
    setName(sc.name || '')
    setDurationS(Number(sc.duration_s) || 60)
    setShape(sc.shape || (nb && nb.shape) || 'orb')
    if (nb) { setBaseId(nb.id); setParams(KX_initialParams(nb, sc.params || null)) }
    setShare(null); setMsg(null); setErr(null)
  }

  const collectParams = () => {
    const out = {}
    for (let i = 0; i < knobs.length; i++) {
      const kn = knobs[i]
      if (kn.bool) { out[kn.key] = !!params[kn.key]; continue }
      const dflt = KX_KNOB_DEFAULTS[kn.key] !== undefined ? KX_KNOB_DEFAULTS[kn.key] : kn.min
      let n = params[kn.key] === undefined ? dflt : Number(params[kn.key])
      if (!Number.isFinite(n)) n = dflt
      n = Math.min(kn.max, Math.max(kn.min, n))
      out[kn.key] = kn.int ? Math.round(n) : n
    }
    if (out.delay_min_ms !== undefined && out.delay_max_ms !== undefined && out.delay_max_ms < out.delay_min_ms) out.delay_max_ms = out.delay_min_ms
    return out
  }

  const doSave = async () => {
    const nm = name.trim()
    if (!nm) { setErr('Give the scenario a name.'); return null }
    if (!base) { setErr('Pick a base scenario.'); return null }
    setBusy(true)
    setErr(null)
    setMsg(null)
    const body = {
      id: editingId || null,
      name: nm.slice(0, 40),
      base_id: base.id,
      params: collectParams(),
      duration_s: Math.max(15, Math.min(400, Math.round(Number(durationS) || 60))),
      shape: shapeOk ? shape : (base.shape || 'orb')
    }
    const res = await KX_post('/custom', body)
    setBusy(false)
    if (!res || res.ok === false) { setErr((res && res.error) || 'Could not save the scenario'); return null }
    const sc = res.scenario || null
    if (sc && sc.id) setEditingId(sc.id)
    setMsg('Saved')
    setShare(null)
    props.onRefresh()
    return sc
  }

  const play = async () => {
    const sc = await doSave()
    if (sc && sc.id) props.onPlay(sc, Math.max(15, Math.round(Number(sc.duration_s) || Number(durationS) || 60)))
  }
  const shareCode = async () => {
    const sc = await doSave()
    if (!sc || !sc.id) return
    setBusy(true)
    const res = await KX_post('/custom/encode', { id: sc.id })
    setBusy(false)
    if (!res || res.ok === false) { setErr((res && res.error) || 'Could not encode share code'); return }
    setShare({ id: sc.id, code: String(res.code || '') })
  }
  const del = async id => {
    setConfirmDel(null)
    setBusy(true)
    const res = await KX_del('/custom/' + encodeURIComponent(id))
    setBusy(false)
    if (res && res.ok !== false) {
      if (editingId === id) resetBuilder()
      if (share && share.id === id) setShare(null)
      props.onRefresh()
      if (props.onToast) props.onToast('Custom scenario deleted')
    } else {
      setErr((res && res.error) || 'Could not delete the scenario')
    }
  }
  const copyCode = async text => {
    try {
      if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text)
        if (props.onToast) props.onToast('Share code copied')
      }
    } catch (e) { /* selection fallback: the code box is select-all */ }
  }
  const decodeImport = async () => {
    setImportErr(null)
    setImportMsg(null)
    setImportPreview(null)
    const code = importCode.trim()
    if (!code) { setImportErr('Paste a KVX1- share code first.'); return }
    setBusy(true)
    const res = await KX_post('/custom/decode', { code: code })
    setBusy(false)
    if (!res || res.ok === false) { setImportErr((res && res.error) || 'Invalid share code'); return }
    setImportPreview(res.scenario || null)
    if (!res.scenario) setImportErr('The code did not contain a scenario.')
  }
  const saveImport = async () => {
    const p = importPreview
    if (!p) return
    setBusy(true)
    setImportErr(null)
    const body = { id: null, name: String(p.name || 'Imported scenario').slice(0, 40), base_id: p.base_id, params: p.params || {}, duration_s: Math.round(Number(p.duration_s) || 60), shape: p.shape || 'orb' }
    const res = await KX_post('/custom', body)
    setBusy(false)
    if (!res || res.ok === false) { setImportErr((res && res.error) || 'Could not save the imported scenario'); return }
    setImportCode('')
    setImportPreview(null)
    setImportMsg('Imported scenario saved to your Custom Lab.')
    props.onRefresh()
  }

  const baseName = id => {
    const b = KX_findScenario(boot, id)
    return b ? b.name : id
  }
  const durOptions = [15, 30, 45, 60, 90, 120, 180, 240, 300, 400]
  const durList = durOptions.indexOf(durationS) >= 0 ? durOptions : durOptions.concat([Math.round(durationS)]).sort((a, b) => a - b)

  return KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
    KovaxHs('div', { className: 'kvx-head', children: [
      KovaxH('h1', { className: 'kvx-h1 kvx-grow', children: 'Custom Lab' }),
      KovaxH(KovaxBtn, { onClick: resetBuilder, children: '+ New scenario' })
    ] }),
    KovaxH('div', { className: 'kvx-sub', children: 'Tune a copy of any built-in scenario, save it, play it in Free Play, or share it with a KVX1- code. Custom scenarios keep the base\u2019s pillars and par rate and never enter the benchmark.' }),
    KovaxHs('div', { className: 'kvx-builder', children: [
      // ---- builder form
      KovaxHs('div', { className: 'kvx-card kvx-col', children: [
        KovaxHs('div', { className: 'kvx-row kvx-between', children: [
          KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: editingId ? 'Edit custom scenario' : 'Scenario builder' }),
          editingId ? KovaxH(KovaxTag, { tone: 'vio', children: editingId }) : KovaxH(KovaxTag, { children: 'New' })
        ] }),
        KovaxHs('div', { className: 'kvx-set', children: [
          KovaxH(KovaxField, { label: 'Name', children: KovaxH('input', { className: 'kvx-input', value: name, maxLength: 40, placeholder: 'My scenario', onChange: e => setName(e.target.value) }) }),
          KovaxH(KovaxField, { label: 'Base scenario', children: KovaxHs('select', { className: 'kvx-select', value: base ? base.id : '', onChange: e => onBaseChange(e.target.value), children: builtins.map(sc => KovaxH('option', { key: sc.id, value: sc.id, children: sc.name + ' \u00b7 ' + (KX_KIND_LABELS[sc.kind] || sc.kind) })) }) }),
          KovaxH(KovaxField, { label: 'Duration', children: KovaxHs('select', { className: 'kvx-select', value: Math.round(durationS), onChange: e => setDurationS(Number(e.target.value)), children: durList.map(s => KovaxH('option', { key: s, value: s, children: s + 's' })) }) }),
          shapeOk
            ? KovaxH(KovaxField, { label: 'Target shape', children: KovaxHs('select', { className: 'kvx-select', value: shape, onChange: e => setShape(e.target.value), children: ['orb', 'diamond', 'dummy'].map(sh => KovaxH('option', { key: sh, value: sh, children: sh })) }) })
            : KovaxH(KovaxField, { label: 'Target shape', children: KovaxH('span', { className: 'kvx-sub kvx-small', children: (base && base.shape) || 'orb' }) })
        ] }),
        KovaxH('span', { className: 'kvx-flabel', children: 'Tunable knobs \u00b7 ' + (KX_KIND_LABELS[kind] || kind) + ' \u00b7 ' + (camera === 'look' ? 'mouse-look aim' : 'cursor aim') }),
        KovaxH('div', { className: 'kvx-grid kvx-g4', children: knobs.map(kn => kn.bool
          ? KovaxH('div', { key: kn.key, className: 'kvx-knob', children: KovaxH(KovaxToggle, { label: kn.label, checked: !!params[kn.key], onChange: v => setP(kn.key, v) }) })
          : KovaxHs('div', { key: kn.key, className: 'kvx-knob', children: [
            KovaxH('span', { children: [KovaxH('span', { key: 'l', children: kn.label }), KovaxH('span', { key: 'v', className: 'kvx-num', children: String(params[kn.key] !== undefined ? params[kn.key] : '') })] }),
            KovaxH('input', {
              type: 'range', className: 'kvx-range', min: kn.min, max: kn.max, step: kn.step, 'aria-label': kn.label,
              value: params[kn.key] !== undefined ? params[kn.key] : kn.min,
              onChange: e => setP(kn.key, kn.int ? Math.round(Number(e.target.value)) : Number(e.target.value))
            })
          ] })) }),
        KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { gap: 6 }, children: [
          KovaxH(KovaxTag, { children: base ? base.name : '\u2014' }),
          KovaxH(KovaxTag, { children: (KX_KIND_LABELS[kind] || kind) }),
          KovaxH(KovaxTag, { children: Math.round(durationS) + 's' }),
          KovaxH(KovaxTag, { children: shapeOk ? shape : ((base && base.shape) || 'orb') }),
          knobs.filter(kn => kn.bool && params[kn.key]).map(kn => KovaxH(KovaxTag, { key: kn.key, tone: 'info', children: kn.label }))
        ] }),
        err ? KovaxH('div', { className: 'kvx-sub', style: { color: 'var(--ui-red)' }, children: err }) : null,
        msg ? KovaxH('div', { className: 'kvx-sub', style: { color: 'var(--ui-green)' }, children: msg }) : null,
        KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
          KovaxH(KovaxBtn, { variant: 'default', disabled: busy, onClick: doSave, children: busy ? 'Saving\u2026' : 'Save' }),
          KovaxH(KovaxBtn, { disabled: busy, onClick: play, children: 'Play' }),
          KovaxH(KovaxBtn, { disabled: busy, onClick: shareCode, children: 'Share code' }),
          editingId ? (confirmDel === editingId
            ? KovaxH(KovaxBtn, { variant: 'destructive', disabled: busy, onClick: () => del(editingId), children: 'Confirm delete' })
            : KovaxH(KovaxBtn, { variant: 'ghost', disabled: busy, onClick: () => setConfirmDel(editingId), children: 'Delete' }))
            : null
        ] }),
        share
          ? KovaxHs('div', { className: 'kvx-col', children: [
            KovaxH('span', { className: 'kvx-flabel', children: 'Share code \u00b7 KVX1-' }),
            KovaxH('div', { className: 'kvx-code', children: share.code }),
            KovaxHs('div', { className: 'kvx-row', children: [
              KovaxH(KovaxBtn, { onClick: () => copyCode(share.code), children: 'Copy code' }),
              KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Anyone can paste this in Import to get the same scenario.' })
            ] })
          ] })
          : null
      ] }),
      // ---- right column: customs + import
      KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
        KovaxSection({
          title: 'Your custom scenarios',
          right: KovaxH('span', { className: 'kvx-sub kvx-small', children: customs.length + ' saved' }),
          children: customs.length
            ? KovaxH('div', { className: 'kvx-list', children: customs.map(sc => KovaxHs('div', { key: sc.id, className: 'kvx-item kvx-top', style: { flexDirection: 'column', alignItems: 'stretch', gap: 4 }, children: [
              KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
                KovaxH('b', { className: 'kvx-grow', children: sc.name }),
                KovaxH(KovaxTag, { tone: 'vio', children: 'Custom' }),
                KovaxH(KovaxTag, { children: Math.round(Number(sc.duration_s) || 60) + 's' })
              ] }),
              KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Base: ' + baseName(sc.base_id) + ' \u00b7 ' + (KX_KIND_LABELS[sc.kind] || sc.kind) + (sc.pb ? ' \u00b7 PB ' + KX_fmtNum(sc.pb.score) : '') }),
              KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
                KovaxH(KovaxBtn, { onClick: () => props.onPlay(sc, Math.round(Number(sc.duration_s) || 60)), children: 'Play' }),
                KovaxH(KovaxBtn, { onClick: () => loadCustom(sc), children: 'Edit' }),
                confirmDel === sc.id
                  ? KovaxH(KovaxBtn, { variant: 'destructive', disabled: busy, onClick: () => del(sc.id), children: 'Confirm delete' })
                  : KovaxH(KovaxBtn, { variant: 'ghost', disabled: busy, onClick: () => setConfirmDel(sc.id), children: 'Delete' })
              ] })
            ] })) })
            : KovaxEmpty({ children: 'Nothing saved yet. Tune a base scenario on the left and hit Save.' })
        }),
        KovaxSection({
          title: 'Import share code',
          children: KovaxHs('div', { className: 'kvx-col', children: [
            KovaxH('textarea', { className: 'kvx-textarea', placeholder: 'KVX1-...', value: importCode, 'aria-label': 'Share code', onChange: e => setImportCode(e.target.value) }),
            KovaxHs('div', { className: 'kvx-row', children: [
              KovaxH(KovaxBtn, { disabled: busy, onClick: decodeImport, children: 'Decode' }),
              KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Nothing is saved until you confirm the preview.' })
            ] }),
            importErr ? KovaxH('div', { className: 'kvx-sub', style: { color: 'var(--ui-red)' }, children: importErr }) : null,
            importMsg ? KovaxH('div', { className: 'kvx-sub', style: { color: 'var(--ui-green)' }, children: importMsg }) : null,
            importPreview
              ? KovaxHs('div', { className: 'kvx-card kvx-col', style: { background: 'var(--ui-bg-chrome)' }, children: [
                KovaxH('b', { children: importPreview.name || 'Imported scenario' }),
                KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Base: ' + baseName(importPreview.base_id) + ' \u00b7 ' + (Number(importPreview.duration_s) || 60) + 's \u00b7 shape ' + (importPreview.shape || 'orb') }),
                KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Params: ' + Object.keys(importPreview.params || {}).map(k => k + '=' + importPreview.params[k]).join(', ') }),
                KovaxH('div', { children: KovaxH(KovaxBtn, { variant: 'default', disabled: busy, onClick: saveImport, children: 'Save imported scenario' }) })
              ] })
              : null
          ] })
        })
      ] })
    ] })
  ] })
}

// ---- Settings -------------------------------------------------------------

function KovaxNumField(props) {
  const [text, setText] = useState(String(props.value))
  useEffect(() => { setText(String(props.value)) }, [props.value])
  const commit = () => {
    const n = Number(text)
    if (!Number.isFinite(n)) { setText(String(props.value)); return }
    let v = n
    if (props.step) v = Math.round(v / props.step) * props.step
    else v = Math.round(v)
    v = Math.max(props.min, Math.min(props.max, v))
    props.onCommit(v)
    setText(String(v))
  }
  return KovaxHs('div', { className: 'kvx-row', children: [
    KovaxH('input', {
      type: 'number', className: 'kvx-input', style: { width: 110 }, min: props.min, max: props.max, step: props.step || 1,
      value: text, 'aria-label': props.label,
      onChange: e => setText(e.target && e.target.value !== undefined ? e.target.value : ''),
      onBlur: commit,
      onKeyDown: e => { if (e && e.key === 'Enter') { if (e.preventDefault) e.preventDefault(); commit() } }
    }),
    props.suffix ? KovaxH('span', { key: 's', className: 'kvx-sub kvx-small', children: props.suffix }) : null
  ] })
}

function KovaxSensTest(props) {
  const s = props.settings
  const counts360 = Math.max(1, (Number(s.cm360) || 30) / 2.54 * (Number(s.dpi) || 800))
  const [acc, setAcc] = useState(0)
  const onMove = e => {
    if (!e) return
    const dx = Number(e.movementX) || 0
    if (dx !== 0) setAcc(v => v + dx)
  }
  const deg = acc * 360 / counts360
  const frac = (((acc % counts360) + counts360) % counts360) / counts360
  const left = 5 + frac * 90
  return KovaxHs('div', { className: 'kvx-col', children: [
    KovaxHs('div', {
      className: 'kvx-sens', onPointerMove: onMove, role: 'slider', 'aria-label': 'Sensitivity test: move your mouse left and right to rotate',
      'aria-valuemin': 0, 'aria-valuemax': 360, 'aria-valuenow': Math.round(frac * 360),
      children: [
        KovaxH('i', { className: 'kvx-sensdot', style: { left: left.toFixed(1) + '%' } }),
        KovaxH('span', { style: { fontWeight: 650, fontSize: 15, marginTop: 18, fontVariantNumeric: 'tabular-nums' }, children: Math.round(Math.abs(deg)) + '\u00b0' }),
        KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Move your mouse here \u2014 ' + Math.round(counts360) + ' counts = one full 360\u00b0 turn' }),
        KovaxH('span', { className: 'kvx-sub kvx-small kvx-num', children: Math.round(acc) + ' / ' + Math.round(counts360) + ' counts' })
      ]
    }),
    KovaxHs('div', { className: 'kvx-row kvx-between', children: [
      KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Uses this page\u2019s mouse deltas with your cm/360 and DPI; no pointer lock needed.' }),
      KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => setAcc(0), children: 'Reset card' })
    ] })
  ] })
}

function KovaxProfileEditor(props) {
  const profile = props.profile || {}
  const [name, setName] = useState(profile.name || 'Player')
  const [goal, setGoal] = useState(Number(profile.weekly_goal_min) || 120)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => { setName(profile.name || 'Player'); setGoal(Number(profile.weekly_goal_min) || 120) }, [profile.name, profile.weekly_goal_min])

  const save = async body => {
    setBusy(true); setMsg(null); setErr(null)
    const res = await KX_rest('/profile', { method: 'PUT', body: body })
    setBusy(false)
    if (!res || res.ok === false) { setErr((res && res.error) || 'Could not save profile'); return }
    setMsg('Saved')
    props.onRefresh()
  }
  const saveName = () => {
    const nm = name.trim()
    if (!nm) { setErr('Name cannot be empty.'); return }
    save({ name: nm.slice(0, 32) })
  }
  const saveGoal = () => {
    const g = Math.max(15, Math.min(1000, Math.round(Number(goal) || 120)))
    setGoal(g)
    save({ weekly_goal_min: g })
  }
  const exportData = async () => {
    setBusy(true); setMsg(null); setErr(null)
    const res = await KX_rest('/export', { timeoutMs: 20000 })
    setBusy(false)
    if (!res || res.ok === false) { setErr((res && res.error) || 'Export unavailable'); return }
    const ok = KX_downloadJson(res, 'kovax-export-' + KX_isoLocalDate() + '.json')
    if (ok) setMsg('Export downloaded')
    else setErr('Could not start the download')
  }
  return KovaxHs('div', { className: 'kvx-col', children: [
    KovaxHs('div', { className: 'kvx-set', children: [
      KovaxH(KovaxField, { label: 'Display name', children: KovaxHs('div', { className: 'kvx-row', children: [
        KovaxH('input', { className: 'kvx-input kvx-grow', value: name, maxLength: 32, 'aria-label': 'Display name', onChange: e => setName(e.target.value) }),
        KovaxH(KovaxBtn, { disabled: busy, onClick: saveName, children: 'Save name' })
      ] }) }),
      KovaxH(KovaxField, { label: 'Weekly goal (minutes, 15\u20131000)', children: KovaxHs('div', { className: 'kvx-row', children: [
        KovaxH(KovaxNumField, { value: goal, min: 15, max: 1000, step: 1, label: 'Weekly goal minutes', onCommit: v => setGoal(v) }),
        KovaxH(KovaxBtn, { disabled: busy, onClick: saveGoal, children: 'Save goal' })
      ] }) })
    ] }),
    msg ? KovaxH('div', { className: 'kvx-sub', style: { color: 'var(--ui-green)' }, children: msg }) : null,
    err ? KovaxH('div', { className: 'kvx-sub', style: { color: 'var(--ui-red)' }, children: err }) : null,
    KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
      KovaxH(KovaxBtn, { disabled: busy, onClick: exportData, children: 'Export data (JSON)' }),
      KovaxH(KovaxBtn, { variant: 'ghost', disabled: busy, onClick: props.onReset, children: 'Reset all settings' }),
      KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Run history, PBs and achievements live in the local backend; settings live in Desktop plugin storage.' })
    ] })
  ] })
}

// ---- Run History ----------------------------------------------------------

function KovaxRunDetail(props) {
  const detail = props.detail || {}
  const boot = props.boot || {}

      const sum = detail.summary && typeof detail.summary === 'object' ? detail.summary : null
      const sset = detail.settings && typeof detail.settings === 'object' ? detail.settings : {}
      const ssens = sum && sum.sensitivity && typeof sum.sensitivity === 'object' ? sum.sensitivity : {}
      const pick = (a, b, c) => (a !== undefined && a !== null ? a : (b !== undefined && b !== null ? b : c))
      const cm = pick(sset.cm360, ssens.cm360, null)
      const dpi = pick(sset.dpi, ssens.dpi, null)
      const xm = pick(sset.x_mult, sset.xMult, ssens.x_mult)
      const ym = pick(sset.y_mult, sset.yMult, ssens.y_mult)
      const fov = pick(sset.fov_ref, sset.fovRef, ssens.fov_ref)
      const segs = Array.isArray(detail.segments) ? detail.segments : (sum && Array.isArray(sum.segments) ? sum.segments : [])
      const sc = KX_findScenario(boot, detail.scenario_id)
      const durMs = Number(detail.duration_ms) || 0
      const playSec = durMs > 0 ? Math.max(15, Math.round(durMs / 1000)) : 0
      return KovaxHs('div', { className: 'kvx-card kvx-col', children: [
        KovaxHs('div', { className: 'kvx-row kvx-top kvx-between kvx-wrap', children: [
          KovaxHs('div', { className: 'kvx-col', style: { gap: 4 }, children: [
            KovaxH('span', { className: 'kvx-flabel', children: 'Run #' + detail.id + (detail.run_date ? ' \u00b7 ' + detail.run_date : '') }),
            KovaxH('h2', { className: 'kvx-h1', style: { fontSize: 17 }, children: detail.scenario_name || detail.scenario_id || 'Run' }),
            KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
              KovaxH(KovaxTag, { tone: 'accent', children: detail.mode || 'free' }),
              detail.category ? KovaxH(KovaxTag, { children: KX_CATEGORY_LABELS[detail.category] || detail.category }) : null,
              detail.is_pb ? KovaxH(KovaxTag, { tone: 'good', children: 'PB' }) : null,
              detail.tier ? KovaxH(KovaxTag, { tone: 'vio', children: 'Tier: ' + detail.tier }) : null,
              detail.routine_id ? KovaxH(KovaxTag, { children: 'Routine ' + detail.routine_id }) : null
            ] })
          ] }),
          KovaxHs('div', { className: 'kvx-col', style: { gap: 2, alignItems: 'flex-end' }, children: [
            KovaxH('span', { className: 'kvx-flabel', children: 'Score' }),
            KovaxH('span', { className: 'kvx-big', children: KX_fmtNum(detail.score) })
          ] })
        ] }),
        KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { gap: 6 }, children: [
          KovaxH(KovaxTag, { children: 'Duration ' + (durMs > 0 ? Math.round(durMs / 1000) + 's' : 'Endless') }),
          KovaxH(KovaxTag, { children: 'Elapsed ' + (Number(detail.elapsed_ms || 0) / 1000).toFixed(1) + 's' }),
          KovaxH(KovaxTag, { children: 'Rating ' + (Number(detail.rating) || 0).toFixed(1) }),
          KovaxH(KovaxTag, { children: 'Accuracy ' + KX_fmtPct(detail.accuracy, 1) }),
          KovaxH(KovaxTag, { children: 'Kills ' + KX_fmtNum(detail.kills) }),
          KovaxH(KovaxTag, { children: 'Segments ' + segs.length })
        ] }),
        sum ? KovaxH(KovaxResultMetrics, { sum: sum }) : null,
        KovaxHs('div', { className: 'kvx-card kvx-col', style: { background: 'var(--ui-bg-chrome)' }, children: [
          KovaxH('span', { className: 'kvx-flabel', children: 'Score momentum \u00b7 per second' }),
          KovaxH(KovaxMomentum, { segments: segs, pbScore: null })
        ] }),
        KovaxHs('div', { className: 'kvx-col', style: { gap: 6 }, children: [
          KovaxH('span', { className: 'kvx-flabel', children: 'Sensitivity used' }),
          KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { gap: 6 }, children: [
            KovaxH(KovaxTag, { children: cm !== null ? Number(cm).toFixed(1) + ' cm/360' : 'cm/360 \u2014' }),
            KovaxH(KovaxTag, { children: dpi !== null ? Math.round(Number(dpi)) + ' DPI' : 'DPI \u2014' }),
            KovaxH(KovaxTag, { children: 'X ' + (xm !== undefined && xm !== null ? Number(xm).toFixed(2) : '\u2014') }),
            KovaxH(KovaxTag, { children: 'Y ' + (ym !== undefined && ym !== null ? Number(ym).toFixed(2) : '\u2014') }),
            KovaxH(KovaxTag, { children: fov !== undefined && fov !== null ? 'FOV ' + Math.round(Number(fov)) + '\u00b0' : 'FOV \u2014' }),
            KovaxH(KovaxTag, { children: 'Sim lag ' + (Number(sset.sim_lag_ms !== undefined ? sset.sim_lag_ms : sset.simLagMs) || 0) + ' ms' }),
            KovaxH(KovaxTag, { children: 'Run id ' + (detail.run_uid || '\u2014') })
          ] })
        ] }),
        KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
          KovaxH(KovaxBtn, { onClick: () => props.onClose(), children: 'Close' }),
          KovaxH(KovaxBtn, { variant: 'default', disabled: !sc, title: sc ? 'Open the stage for this scenario' : 'Scenario no longer in the catalog', onClick: () => { if (sc) props.onPlay(sc, playSec) }, children: 'Play again' })
        ] })
      ] })
}

function KovaxViewHistory(props) {
  const boot = props.boot || {}
  const scenarios = Array.isArray(boot.scenarios) ? boot.scenarios : []
  const [scenarioId, setScenarioId] = useState('')
  const [cat, setCat] = useState('')
  const [mode, setMode] = useState('')
  const [days, setDays] = useState(0)
  const [limit, setLimit] = useState(50)
  const [runs, setRuns] = useState(null)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState(null)
  const [tick, setTick] = useState(0)
  const [selId, setSelId] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailErr, setDetailErr] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setErr(null)
    const q = ['limit=' + String(Math.max(1, Math.min(200, Math.round(Number(limit) || 50))))]
    if (scenarioId) q.push('scenario_id=' + encodeURIComponent(scenarioId))
    if (cat) q.push('category=' + encodeURIComponent(cat))
    if (mode) q.push('mode=' + encodeURIComponent(mode))
    if (Number(days) > 0) q.push('days=' + encodeURIComponent(String(Math.round(Number(days)))))
    KX_rest('/runs?' + q.join('&'), { timeoutMs: 10000 }).then(res => {
      if (!alive) return
      setLoading(false)
      if (res && res.ok !== false) {
        const list = Array.isArray(res.runs) ? res.runs : []
        setRuns(list)
        setTotal(Number(res.total) || list.length)
      } else {
        setErr((res && res.error) || 'Run history unavailable')
        setRuns(null)
      }
    })
    return () => { alive = false }
  }, [scenarioId, cat, mode, days, limit, tick, props.bootAt])

  useEffect(() => {
    let alive = true
    if (selId === null || selId === undefined) {
      setDetail(null)
      setDetailErr(null)
      setDetailLoading(false)
      return
    }
    setDetailLoading(true)
    setDetailErr(null)
    setDetail(null)
    KX_rest('/runs/' + encodeURIComponent(String(selId)), { timeoutMs: 10000 }).then(res => {
      if (!alive) return
      setDetailLoading(false)
      if (res && res.ok !== false) setDetail(res.run || res)
      else setDetailErr((res && res.error) || 'Run not found')
    })
    return () => { alive = false }
  }, [selId, tick])

  const filtered = !!(scenarioId || cat || mode || Number(days) > 0)
  const resetFilters = () => { setScenarioId(''); setCat(''); setMode(''); setDays(0) }

  let detailNode = null
  if (selId !== null) {
    if (detailLoading) {
      detailNode = KovaxH('div', { className: 'kvx-card', children: KovaxLoading({ label: 'Loading run\u2026' }) })
    } else if (detailErr) {
      detailNode = KovaxHs('div', { className: 'kvx-card kvx-col', children: [
        KovaxH('span', { className: 'kvx-sub', style: { color: 'var(--ui-red)' }, children: 'Could not load run ' + selId + ': ' + detailErr }),
        KovaxH('div', { children: KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => setSelId(null), children: 'Close' }) })
      ] })
    } else if (detail) {
      detailNode = KovaxH(KovaxRunDetail, { detail: detail, boot: boot, onClose: () => setSelId(null), onPlay: props.onPlay })
    }
  }

  return KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
    KovaxHs('div', { className: 'kvx-head', children: [
      KovaxH('h1', { className: 'kvx-h1 kvx-grow', children: 'History' }),
      filtered ? KovaxH(KovaxBtn, { variant: 'ghost', onClick: resetFilters, children: 'Clear filters' }) : null,
      KovaxH(KovaxBtn, { onClick: () => setTick(t => t + 1), title: 'Refresh runs', children: 'Refresh' })
    ] }),
    KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
      KovaxHs('select', { className: 'kvx-select', style: { maxWidth: 220 }, value: scenarioId, 'aria-label': 'Filter by scenario', onChange: e => setScenarioId(e.target.value), children: [
        KovaxH('option', { value: '', children: 'All scenarios' }),
        ...scenarios.map(sc => KovaxH('option', { key: sc.id, value: sc.id, children: sc.name + (sc.custom ? ' (custom)' : '') }))
      ] }),
      KovaxHs('select', { className: 'kvx-select', value: cat, 'aria-label': 'Filter by category', onChange: e => setCat(e.target.value), children: [
        KovaxH('option', { value: '', children: 'All categories' }),
        ...KX_CATEGORIES.map(c => KovaxH('option', { key: c, value: c, children: KX_CATEGORY_LABELS[c] }))
      ] }),
      KovaxHs('select', { className: 'kvx-select', value: mode, 'aria-label': 'Filter by mode', onChange: e => setMode(e.target.value), children: [
        KovaxH('option', { value: '', children: 'All modes' }),
        ...KX_RUN_MODES.map(m => KovaxH('option', { key: m, value: m, children: m }))
      ] }),
      KovaxHs('select', { className: 'kvx-select', value: String(days), 'aria-label': 'Filter by days', onChange: e => setDays(Number(e.target.value) || 0), children: [
        KovaxH('option', { value: '0', children: 'Any time' }),
        KovaxH('option', { value: '7', children: 'Last 7 days' }),
        KovaxH('option', { value: '30', children: 'Last 30 days' }),
        KovaxH('option', { value: '90', children: 'Last 90 days' })
      ] }),
      KovaxHs('select', { className: 'kvx-select', value: String(limit), 'aria-label': 'Rows to show', onChange: e => setLimit(Number(e.target.value) || 50), children: [20, 50, 100, 200].map(n => KovaxH('option', { key: n, value: String(n), children: n + ' rows' })) }),
      KovaxH('span', { className: 'kvx-sub kvx-small', children: loading ? 'Loading\u2026' : (runs ? (runs.length + ' shown' + (total > runs.length ? ' of ' + total : '') + ' runs') : '') })
    ] }),
    err
      ? KovaxH(KovaxErrorState, { title: 'Run history unavailable', message: err, onRetry: () => setTick(t => t + 1), retryLabel: 'Retry' })
      : runs === null
        ? KovaxLoading({ label: 'Loading runs\u2026' })
        : runs.length
          ? KovaxHs('div', { className: 'kvx-scroll-x', children: [
            KovaxHs('table', { className: 'kvx-table', children: [
              KovaxH('thead', { children: KovaxHs('tr', { children: [
                KovaxH('th', { children: 'Date' }), KovaxH('th', { children: 'Scenario' }), KovaxH('th', { children: 'Mode' }),
                KovaxH('th', { className: 'kvx-r', children: 'Score' }), KovaxH('th', { className: 'kvx-r', children: 'Accuracy' }),
                KovaxH('th', { className: 'kvx-r', children: 'Rating' }), KovaxH('th', { children: 'PB' }), KovaxH('th', { children: 'Tier' })
              ] }) }),
              KovaxH('tbody', { children: runs.map(r => KovaxHs('tr', {
                key: String(r.id),
                className: 'kvx-clickable' + (selId === r.id ? ' kvx-sel' : ''),
                tabIndex: 0,
                'aria-selected': selId === r.id ? 'true' : 'false',
                onClick: () => setSelId(r.id),
                onKeyDown: e => { if (e && (e.key === 'Enter' || e.key === ' ')) { if (e.preventDefault) e.preventDefault(); setSelId(r.id) } },
                children: [
                  KovaxH('td', { className: 'kvx-num', children: KX_fmtDate(r.run_date || r.created_at) }),
                  KovaxH('td', { children: r.scenario_name || r.scenario_id }),
                  KovaxH('td', { className: 'kvx-muted', children: r.mode || 'free' }),
                  KovaxH('td', { className: 'kvx-r kvx-num', children: KX_fmtNum(r.score) }),
                  KovaxH('td', { className: 'kvx-r kvx-num', children: KX_fmtPct(r.accuracy, 1) }),
                  KovaxH('td', { className: 'kvx-r kvx-num', children: (Number(r.rating) || 0).toFixed(1) }),
                  KovaxH('td', { children: r.is_pb ? KovaxH('span', { className: 'kvx-tag kvx-good', children: 'PB' }) : '' }),
                  KovaxH('td', { children: r.tier || '' })
                ]
              })) })
            ] })
          ] })
          : KovaxEmpty({ children: filtered ? 'No runs match these filters.' : 'No runs recorded yet. Play a scenario and it will show up here.' }),
    detailNode
  ] })
}

function KovaxViewSettings(props) {
  const s = props.settings
  const defaults = KX_defaultSettings()
  const setKey = (key, value) => props.onChange({ [key]: value })
  const setCh = (key, value) => props.onChange({ crosshair: Object.assign({}, s.crosshair, { [key]: value }) })
  const setAu = (key, value) => props.onChange({ audio: Object.assign({}, s.audio, { [key]: value }) })
  const setColorAt = (listKey, idx, value) => {
    const cur = Array.isArray(s[listKey]) ? s[listKey].slice() : []
    while (cur.length < 4) cur.push(defaults[listKey][cur.length])
    cur[idx] = KX_color(value, cur[idx])
    props.onChange({ [listKey]: cur })
  }
  const resetKeys = keys => {
    const patch = {}
    for (let i = 0; i < keys.length; i++) patch[keys[i]] = defaults[keys[i]]
    props.onChange(patch)
  }
  const cols = KX_resolveColors(s)

  return KovaxHs('div', { className: 'kvx-col', style: { gap: 12 }, children: [
    KovaxH('h1', { className: 'kvx-h1', children: 'Settings' }),
    KovaxHs('div', { className: 'kvx-row kvx-between kvx-wrap', children: [
      KovaxH('span', { className: 'kvx-sub kvx-small kvx-grow', children: 'Changes apply immediately and are saved to plugin storage. Each section has its own Reset; the button on the right resets every game setting.' }),
      KovaxH(KovaxBtn, { variant: 'ghost', onClick: props.onReset, title: 'Reset every game setting to defaults (history, PBs and achievements are kept)', children: 'Reset all settings' })
    ] }),

    // ---- Controls & Sensitivity
    KovaxHs('section', { className: 'kvx-card kvx-sec', children: [
      KovaxHs('div', { className: 'kvx-row kvx-between', children: [
        KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: 'Controls & Sensitivity' }),
        KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => resetKeys(['cm360', 'dpi', 'xMult', 'yMult', 'fovRef', 'simLagMs', 'countdown']), children: 'Reset section' })
      ] }),
      KovaxHs('div', { className: 'kvx-set', children: [
        KovaxH(KovaxField, { label: 'Sensitivity (cm per 360\u00b0, 5\u2013100)', children: KovaxH(KovaxSlider, { min: 5, max: 100, step: 0.1, value: s.cm360, label: 'cm per 360', format: v => v.toFixed(1) + ' cm', onChange: v => setKey('cm360', v) }) }),
        KovaxH(KovaxField, { label: 'Mouse DPI (100\u201332000)', children: KovaxH(KovaxNumField, { value: s.dpi, min: 100, max: 32000, step: 1, label: 'DPI', suffix: 'DPI', onCommit: v => setKey('dpi', v) }) }),
        KovaxH(KovaxField, { label: 'Horizontal multiplier (0.25\u20132)', children: KovaxH(KovaxSlider, { min: 0.25, max: 2, step: 0.05, value: s.xMult, label: 'X multiplier', format: v => v.toFixed(2), onChange: v => setKey('xMult', v) }) }),
        KovaxH(KovaxField, { label: 'Vertical multiplier (0.25\u20132)', children: KovaxH(KovaxSlider, { min: 0.25, max: 2, step: 0.05, value: s.yMult, label: 'Y multiplier', format: v => v.toFixed(2), onChange: v => setKey('yMult', v) }) }),
        KovaxH(KovaxField, { label: 'Field of view at 16:9 (70\u2013130)', children: KovaxH(KovaxSlider, { min: 70, max: 130, step: 1, value: s.fovRef, label: 'FOV', format: v => Math.round(v) + '\u00b0', onChange: v => setKey('fovRef', v) }) }),
        KovaxH(KovaxField, { label: 'Simulated input lag (0\u2013100 ms, 0 = off)', children: KovaxH(KovaxSlider, { min: 0, max: 100, step: 1, value: s.simLagMs, label: 'Simulated input lag', format: v => Math.round(v) + ' ms', onChange: v => setKey('simLagMs', v) }) })
      ] }),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
        KovaxH(KovaxToggle, { label: 'Countdown before each run', checked: s.countdown, onChange: v => setKey('countdown', v) })
      ] }),
      KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Strafe keys: A / D while holding a strafe scenario. Simulated lag queues mouse + fire events before they reach the simulation. Effective counts/360\u00b0: ' + Math.round((s.cm360 / 2.54) * s.dpi) + ' counts.' }),
      KovaxH('span', { className: 'kvx-flabel', children: 'Live sensitivity test' }),
      KovaxH(KovaxSensTest, { settings: s })
    ] }),

    // ---- Crosshair
    KovaxHs('section', { className: 'kvx-card kvx-sec', children: [
      KovaxHs('div', { className: 'kvx-row kvx-between', children: [
        KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: 'Crosshair' }),
        KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => props.onChange({ crosshair: Object.assign({}, defaults.crosshair) }), children: 'Reset section' })
      ] }),
      KovaxHs('div', { className: 'kvx-cols', children: [
        KovaxHs('div', { className: 'kvx-card kvx-col', style: { background: 'var(--ui-bg-chrome)' }, children: [
          KovaxH(KovaxCrosshairPreview, { ch: s.crosshair }),
          KovaxHs('div', { className: 'kvx-row kvx-wrap', children: KX_XHAIR_IDS.map(id => KovaxH('button', {
            key: id, type: 'button', className: 'kvx-pill' + (s.crosshair.style === id ? ' on' : ''), 'aria-pressed': s.crosshair.style === id ? 'true' : 'false',
            onClick: () => setCh('style', id), children: KX_XHAIR_LABELS[id]
          })) })
        ] }),
        KovaxHs('div', { className: 'kvx-card kvx-sec', style: { background: 'var(--ui-bg-chrome)' }, children: [
          KovaxHs('div', { className: 'kvx-set', children: [
            KovaxH(KovaxField, { label: 'Colour', children: KovaxH('input', { type: 'color', className: 'kvx-input', style: { width: 60, padding: 2, height: 28 }, value: s.crosshair.color, 'aria-label': 'Crosshair colour', onChange: e => setCh('color', KX_color(e.target.value, s.crosshair.color)) }) }),
            KovaxH(KovaxField, { label: 'Size (2\u201330)', children: KovaxH(KovaxSlider, { min: 2, max: 30, step: 1, value: s.crosshair.size, label: 'Crosshair size', format: v => Math.round(v) + ' px', onChange: v => setCh('size', v) }) }),
            KovaxH(KovaxField, { label: 'Thickness (1\u20136)', children: KovaxH(KovaxSlider, { min: 1, max: 6, step: 1, value: s.crosshair.thickness, label: 'Crosshair thickness', format: v => Math.round(v) + ' px', onChange: v => setCh('thickness', v) }) }),
            KovaxH(KovaxField, { label: 'Gap (0\u201320)', children: KovaxH(KovaxSlider, { min: 0, max: 20, step: 1, value: s.crosshair.gap, label: 'Crosshair gap', format: v => Math.round(v) + ' px', onChange: v => setCh('gap', v) }) }),
            KovaxH(KovaxField, { label: 'Centre dot size (1\u20136)', children: KovaxH(KovaxSlider, { min: 1, max: 6, step: 1, value: s.crosshair.dotSize, label: 'Dot size', format: v => Math.round(v) + ' px', onChange: v => setCh('dotSize', v) }) }),
            KovaxH(KovaxField, { label: 'Opacity (0.1\u20131)', children: KovaxH(KovaxSlider, { min: 0.1, max: 1, step: 0.05, value: s.crosshair.opacity, label: 'Crosshair opacity', format: v => Math.round(v * 100) + '%', onChange: v => setCh('opacity', v) }) }),
            KovaxH(KovaxField, { label: 'Hitmarker colour', children: KovaxH('input', { type: 'color', className: 'kvx-input', style: { width: 60, padding: 2, height: 28 }, value: s.crosshair.hitmarkerColor, 'aria-label': 'Hitmarker colour', onChange: e => setCh('hitmarkerColor', KX_color(e.target.value, s.crosshair.hitmarkerColor)) }) })
          ] }),
          KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
            KovaxH(KovaxToggle, { label: 'Centre dot', checked: s.crosshair.dot, onChange: v => setCh('dot', v) }),
            KovaxH(KovaxToggle, { label: 'Outline', checked: s.crosshair.outline, onChange: v => setCh('outline', v) }),
            KovaxH(KovaxToggle, { label: 'Dynamic gap (blooms while firing)', checked: s.crosshair.dynamic, onChange: v => setCh('dynamic', v) }),
            KovaxH(KovaxToggle, { label: 'Hitmarker flash', checked: s.crosshair.hitmarker, onChange: v => setCh('hitmarker', v) })
          ] })
        ] })
      ] })
    ] }),

    // ---- Visuals & Accessibility
    KovaxHs('section', { className: 'kvx-card kvx-sec', children: [
      KovaxHs('div', { className: 'kvx-row kvx-between', children: [
        KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: 'Visuals & Accessibility' }),
        KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => resetKeys(['arenaTheme', 'paletteId', 'customTargetColors', 'customCueColors', 'targetOutline', 'targetGlow', 'particles', 'shake', 'reducedMotion', 'hideHud', 'showTimer', 'showScore', 'showAccuracy', 'showCombo', 'showFps', 'showPerf']), children: 'Reset section' })
      ] }),
      KovaxH('span', { className: 'kvx-flabel', children: 'Arena theme' }),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', children: KX_THEMES.map(t => KovaxH('button', {
        key: t.id, type: 'button', className: 'kvx-pill' + (s.arenaTheme === t.id ? ' on' : ''), 'aria-pressed': s.arenaTheme === t.id ? 'true' : 'false',
        onClick: () => setKey('arenaTheme', t.id), children: t.label
      })) }),
      KovaxH('span', { className: 'kvx-flabel', children: 'Target palette' }),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', children: KX_PALETTE_IDS.map(id => KovaxH('button', {
        key: id, type: 'button', className: 'kvx-pill' + (s.paletteId === id ? ' on' : ''), 'aria-pressed': s.paletteId === id ? 'true' : 'false',
        onClick: () => setKey('paletteId', id), children: KX_PALETTES[id].label
      })) }),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { gap: 12 }, children: cols.targetColors.map((c, i) => KovaxH('span', { key: 't' + i, className: 'kvx-row', style: { gap: 4 }, children: [
        KovaxH('i', { className: 'kvx-dot', style: { width: 14, height: 14, background: c } }),
        s.paletteId === 'custom' ? KovaxH('input', { type: 'color', className: 'kvx-input', style: { width: 44, padding: 1, height: 24 }, value: c, 'aria-label': 'Target colour ' + (i + 1), onChange: e => setColorAt('customTargetColors', i, e.target.value) }) : null
      ] })) }),
      s.paletteId === 'custom'
        ? KovaxH('div', { className: 'kvx-col', children: [
          KovaxH('span', { className: 'kvx-flabel', children: 'Custom perception cue colours (4)' }),
          KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { gap: 10 }, children: (s.customCueColors || []).map((c, i) => KovaxH('input', { key: 'c' + i, type: 'color', className: 'kvx-input', style: { width: 44, padding: 1, height: 24 }, value: c, 'aria-label': 'Cue colour ' + (i + 1), onChange: e => setColorAt('customCueColors', i, e.target.value) })) })
        ] })
        : null,
      KovaxHs('div', { className: 'kvx-set', children: [
        KovaxH(KovaxField, { label: 'Target glow (0\u20131)', children: KovaxH(KovaxSlider, { min: 0, max: 1, step: 0.05, value: s.targetGlow, label: 'Target glow', format: v => Math.round(v * 100) + '%', onChange: v => setKey('targetGlow', v) }) }),
        KovaxH('div', { className: 'kvx-row kvx-wrap', children: [
          KovaxH(KovaxToggle, { label: 'Target outline', checked: s.targetOutline, onChange: v => setKey('targetOutline', v) }),
          KovaxH(KovaxToggle, { label: 'Particles', checked: s.particles, onChange: v => setKey('particles', v) }),
          KovaxH(KovaxToggle, { label: 'Screen shake', checked: s.shake, onChange: v => setKey('shake', v) })
        ] })
      ] }),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
        KovaxH(KovaxToggle, { label: 'Reduced motion', checked: s.reducedMotion, onChange: v => setKey('reducedMotion', v) }),
        KovaxH(KovaxToggle, { label: 'Hide HUD during runs', checked: s.hideHud, onChange: v => setKey('hideHud', v) })
      ] }),
      KovaxH('span', { className: 'kvx-flabel', children: 'HUD elements' }),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
        KovaxH(KovaxToggle, { label: 'Timer', checked: s.showTimer, onChange: v => setKey('showTimer', v) }),
        KovaxH(KovaxToggle, { label: 'Score', checked: s.showScore, onChange: v => setKey('showScore', v) }),
        KovaxH(KovaxToggle, { label: 'Accuracy', checked: s.showAccuracy, onChange: v => setKey('showAccuracy', v) }),
        KovaxH(KovaxToggle, { label: 'Combo', checked: s.showCombo, onChange: v => setKey('showCombo', v) }),
        KovaxH(KovaxToggle, { label: 'FPS', checked: s.showFps, onChange: v => setKey('showFps', v) }),
        KovaxH(KovaxToggle, { label: 'Perf strip', checked: s.showPerf, onChange: v => setKey('showPerf', v) })
      ] }),
      KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Reduced motion turns off camera shake and tones down particle bursts in the arena.' })
    ] }),

    // ---- Audio
    KovaxHs('section', { className: 'kvx-card kvx-sec', children: [
      KovaxHs('div', { className: 'kvx-row kvx-between', children: [
        KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: 'Audio' }),
        KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => props.onChange({ audio: Object.assign({}, defaults.audio) }), children: 'Reset section' })
      ] }),
      KovaxHs('div', { className: 'kvx-set', children: [
        KovaxH('div', { className: 'kvx-row kvx-wrap', children: [
          KovaxH(KovaxToggle, { label: 'Mute all sounds', checked: !s.audio.enabled, onChange: v => setAu('enabled', !v) })
        ] }),
        KovaxH('span', { className: 'kvx-sub kvx-small', children: 'All sounds are synthesized locally \u2014 no audio files.' }),
        KovaxH(KovaxField, { label: 'Master volume', children: KovaxH(KovaxSlider, { min: 0, max: 100, step: 1, value: Math.round(s.audio.master * 100), label: 'Master volume', format: v => Math.round(v) + '%', onChange: v => setAu('master', v / 100) }) }),
        KovaxH(KovaxField, { label: 'Effects volume', children: KovaxH(KovaxSlider, { min: 0, max: 100, step: 1, value: Math.round(s.audio.effects * 100), label: 'Effects volume', format: v => Math.round(v) + '%', onChange: v => setAu('effects', v / 100) }) }),
        KovaxH(KovaxField, { label: 'UI sounds volume', children: KovaxH(KovaxSlider, { min: 0, max: 100, step: 1, value: Math.round(s.audio.ui * 100), label: 'UI volume', format: v => Math.round(v) + '%', onChange: v => setAu('ui', v / 100) }) })
      ] })
    ] }),

    // ---- Performance
    KovaxHs('section', { className: 'kvx-card kvx-sec', children: [
      KovaxHs('div', { className: 'kvx-row kvx-between', children: [
        KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: 'Performance' }),
        KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => resetKeys(['resolution', 'fpsCap']), children: 'Reset section' })
      ] }),
      KovaxHs('div', { className: 'kvx-set', children: [
        KovaxH(KovaxField, { label: 'Resolution', children: KovaxHs('select', { className: 'kvx-select', value: s.resolution, 'aria-label': 'Resolution', onChange: e => setKey('resolution', e.target.value), children: [
          KovaxH('option', { value: 'auto', children: 'Auto (drops scale if frames run slow)' }),
          KovaxH('option', { value: '50', children: '50%' }),
          KovaxH('option', { value: '75', children: '75%' }),
          KovaxH('option', { value: '100', children: '100%' })
        ] }) }),
        KovaxH(KovaxField, { label: 'FPS cap', children: KovaxHs('select', { className: 'kvx-select', value: s.fpsCap, 'aria-label': 'FPS cap', onChange: e => setKey('fpsCap', e.target.value), children: KX_FPS_CAPS.map(c => KovaxH('option', { key: c, value: c, children: c === 'display' ? 'Display refresh (uncapped)' : c + ' FPS' })) }) })
      ] }),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
        KovaxH(KovaxBtn, { onClick: props.onFocusMode, children: 'Toggle Focus Mode (fullscreen)' }),
        KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Focus Mode fills the screen with the arena. The renderer never exceeds the display refresh; caps below the display skip render frames while the simulation keeps its 240 Hz step.' })
      ] })
    ] }),

    // ---- Profile & Data
    KovaxHs('section', { className: 'kvx-card kvx-sec', children: [
      KovaxHs('div', { className: 'kvx-row kvx-between', children: [
        KovaxH('h2', { className: 'kvx-h2', style: { margin: 0 }, children: 'Profile & Data' }),
        KovaxH(KovaxBtn, { variant: 'ghost', onClick: props.onReset, children: 'Reset all settings' })
      ] }),
      KovaxH(KovaxProfileEditor, { profile: props.boot ? props.boot.profile : null, onRefresh: props.onRefresh, onReset: props.onReset })
    ] })
  ] })
}

// ===========================================================================
// Stage / countdown / pause / results overlays, page shell, registration
// ===========================================================================

function KX_localInsights(sum) {
  const out = []
  const shots = Number(sum.shots) || 0
  const acc = Number(sum.accuracy) || 0
  if (shots > 0) {
    if (acc >= 80) out.push('Accuracy was sharp (' + acc.toFixed(1) + '%) \u2014 keep the same click discipline as you speed up.')
    else if (acc < 50) out.push('Accuracy sat at ' + acc.toFixed(1) + '% \u2014 slow down slightly and aim for clean first clicks.')
    else out.push('Accuracy ' + acc.toFixed(1) + '%: a balanced run; trim your misses to push the score.')
  }
  const over = Number(sum.overflicks) || 0
  const under = Number(sum.underflicks) || 0
  if (over + under >= 4) {
    if (over > under * 1.5) out.push('Most missed flicks overshot the target (' + over + ' over vs ' + under + ' under) \u2014 ease off the flick distance.')
    else if (under > over * 1.5) out.push('Most missed flicks stopped short (' + under + ' under vs ' + over + ' over) \u2014 commit a little more to each flick.')
    else out.push('Over- and under-flicks were balanced (' + over + ' / ' + under + ') \u2014 mix distance and stop precision.')
  }
  if ((Number(sum.track_fire_ms) || 0) > 0) {
    const ta = Number(sum.track_accuracy) || 0
    if (ta >= 85) out.push('Tracking stayed on target ' + ta.toFixed(1) + '% of firing time \u2014 smooth and steady.')
    else if (ta < 60) out.push('Tracking accuracy ' + ta.toFixed(1) + '% \u2014 follow the target with smaller, continuous corrections instead of big jumps.')
    else out.push('Tracking accuracy ' + ta.toFixed(1) + '%: solid; aim for smoother velocity changes.')
  }
  const segs = Array.isArray(sum.segments) ? sum.segments : []
  if (segs.length >= 6) {
    const third = Math.floor(segs.length / 3)
    let first = 0
    let last = 0
    for (let i = 0; i < third; i++) first += Number(segs[i] && segs[i].score) || 0
    for (let i = segs.length - third; i < segs.length; i++) last += Number(segs[i] && segs[i].score) || 0
    if (first > 0 && last < first * 0.6) out.push('Scoring dropped in the last third \u2014 relax your grip and keep the same rhythm through the end.')
  }
  if ((Number(sum.headshots) || 0) > 0 && (Number(sum.headshot_pct) || 0) >= 40) out.push('Headshots made up ' + (Number(sum.headshot_pct) || 0).toFixed(0) + '% of kills \u2014 strong head-level placement.')
  return out.slice(0, 4)
}

function KovaxResultMetrics(props) {
  const sum = props.sum || {}
  const isTrack = (Number(sum.track_fire_ms) || 0) > 0
  const tiles = []
  const add = (label, value) => tiles.push({ label: label, value: value })
  add('Accuracy', KX_fmtPct(sum.accuracy, 1))
  add('Kills', KX_fmtNum(sum.kills))
  if ((Number(sum.shots) || 0) > 0) {
    add('Hits / shots', KX_fmtNum(sum.hits) + ' / ' + KX_fmtNum(sum.shots))
    add('Misses', KX_fmtNum(sum.misses))
  }
  add('Max combo', KX_fmtNum(sum.max_combo))
  if ((Number(sum.kills) || 0) > 0) add('Avg TTK', KX_fmtMs(sum.avg_ttk_ms))
  if ((Number(sum.avg_reaction_ms) || 0) > 0) add('Reaction avg / best', Math.round(Number(sum.avg_reaction_ms) || 0) + ' / ' + Math.round(Number(sum.best_reaction_ms) || 0) + ' ms')
  if ((Number(sum.rounds) || 0) > 0) {
    add('Rounds correct', KX_fmtNum(sum.correct))
    add('Wrong / early', KX_fmtNum(sum.wrong) + ' / ' + KX_fmtNum(sum.early_clicks))
  }
  if ((Number(sum.shots) || 0) > 0 || (Number(sum.hits) || 0) > 0) {
    add('Avg precision', Math.round((Number(sum.avg_precision) || 0) * 100) + '%')
    add('Flick error', KX_fmtDeg(sum.avg_flick_error_deg))
  }
  if ((Number(sum.shots) || 0) > 0) add('Over / under flicks', KX_fmtNum(sum.overflicks) + ' / ' + KX_fmtNum(sum.underflicks))
  if ((Number(sum.headshots) || 0) > 0) add('Headshot %', KX_fmtPct(sum.headshot_pct, 0))
  if (isTrack) {
    add('Tracking accuracy', KX_fmtPct(sum.track_accuracy, 1))
    add('Tracking error (avg)', KX_fmtDeg(sum.track_avg_error_deg))
    add('Smoothness', KX_fmtNum(sum.track_smoothness))
  }
  return KovaxH('div', { className: 'kvx-grid kvx-g4', children: tiles.map(t => KovaxHs('div', { key: t.label, className: 'kvx-metric', children: [KovaxH('span', { children: t.label }), KovaxH('b', { children: t.value })] })) })
}

function KovaxResults(props) {
  const g = props.game || {}
  const sum = g.summary || {}
  const srv = g.server || null
  const pb = srv && srv.pb ? srv.pb : null
  const rating = srv && srv.rating ? srv.rating : null
  const ach = srv && Array.isArray(srv.new_achievements) ? srv.new_achievements : []
  const spec = g.spec || {}
  const sc = spec.scenario || {}
  const mode = spec.mode || sum.mode || 'free'
  // Server-side insights (POST /runs returns them) are preferred; local ones cover the offline/pending case.
  const serverInsights = srv && Array.isArray(srv.insights) ? srv.insights.filter(x => typeof x === 'string' && x) : []
  const insights = serverInsights.length ? serverInsights.slice(0, 4) : KX_localInsights(sum)
  // Only a completed Daily Spark run may show the Daily Spark banner.
  const daily = mode === 'daily' && srv && srv.daily && srv.daily.completed ? srv.daily : null
  const benchRes = srv && srv.benchmark ? srv.benchmark : null
  const recsSummary = srv && srv.recommendations && srv.recommendations.summary ? srv.recommendations.summary : null
  const pbDelta = pb && typeof pb.score_delta === 'number' ? pb.score_delta : null

  return KovaxHs('div', { className: 'kvx-col', children: [
    KovaxHs('div', { className: 'kvx-row kvx-top kvx-between kvx-wrap', children: [
      KovaxHs('div', { className: 'kvx-col', style: { gap: 4 }, children: [
        KovaxH('span', { className: 'kvx-flabel', children: 'Results' + (mode !== 'free' ? ' \u00b7 ' + mode : '') }),
        KovaxH('h2', { className: 'kvx-h1', children: sc.name || 'Run complete' }),
        KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
          KovaxH(KovaxTag, { tone: 'accent', children: mode === 'free' ? 'Free play' : mode }),
          (Number(spec.durationMs) === 0) ? KovaxH(KovaxTag, { children: 'Endless' }) : KovaxH(KovaxTag, { children: Math.round((Number(spec.durationMs) || 0) / 1000) + 's' }),
          sc.category ? KovaxH(KovaxTag, { children: KX_CATEGORY_LABELS[sc.category] || sc.category }) : null
        ] })
      ] }),
      KovaxHs('div', { className: 'kvx-col', style: { gap: 2, alignItems: 'flex-end' }, children: [
        KovaxH('span', { className: 'kvx-flabel', children: 'Score' }),
        KovaxH('span', { className: 'kvx-big', children: KX_fmtNum(sum.score) }),
        pb && pb.is_pb
          ? KovaxH('span', { className: 'kvx-tag kvx-good', children: 'New PB!' + (pbDelta !== null && pbDelta > 0 ? ' +' + KX_fmtNum(pbDelta) : '') })
          : (pb && pb.after !== null && pb.after !== undefined ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'PB ' + KX_fmtNum(pb.after) + (pbDelta !== null && pbDelta < 0 ? ' (' + KX_fmtNum(pbDelta) + ')' : '') }) : null)
      ] })
    ] }),
    srv
      ? KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
        KovaxH('span', { className: 'kvx-tag kvx-good', children: 'Saved' }),
        srv.duplicate ? KovaxH(KovaxTag, { children: 'Already recorded' }) : null,
        rating ? KovaxH(KovaxTag, { tone: 'accent', children: 'Scenario rating ' + (Number(rating.scenario_rating) || 0).toFixed(1) + ((Number(rating.rating_delta) || 0) > 0 ? ' (+' + (Number(rating.rating_delta) || 0).toFixed(1) + ')' : '') }) : null,
        rating ? KovaxH(KovaxTag, { children: 'Overall ' + (Number(rating.overall) || 0).toFixed(1) }) : null,
        rating && rating.provisional ? KovaxH(KovaxTag, { tone: 'warn', children: 'Provisional' }) : null
      ] })
      : g.saving
        ? KovaxH('span', { className: 'kvx-sub', children: 'Saving\u2026' })
        : g.tooShort
          ? KovaxH('span', { className: 'kvx-sub', style: { color: 'var(--ui-orange)' }, children: 'Run too short to save \u2014 endless runs need at least 5 seconds.' })
          : g.saveError
            ? KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
              KovaxH('span', { className: 'kvx-sub', style: { color: 'var(--ui-red)' }, children: 'Not saved: ' + g.saveError }),
              g.saveErrorPermanent ? null : KovaxH(KovaxBtn, { onClick: props.onRetry, children: 'Retry save' })
            ] })
            : null,
    g.saveError && g.submission && !g.saveErrorPermanent ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'The run is queued in plugin storage and will retry automatically; Retry resends it with the same run id.' }) : null,
    g.saveError && g.saveErrorPermanent ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'The backend permanently rejected this run \u2014 it was not queued and will not be retried.' }) : null,
    daily ? KovaxH('span', { className: 'kvx-sub', children: 'Daily Spark complete \u00b7 best today ' + KX_fmtNum(daily.score) + ' \u00b7 streak ' + (Number(daily.streak_days) || 0) + ' day(s).' }) : null,
    benchRes ? KovaxHs('div', { className: 'kvx-card kvx-row kvx-wrap', style: { background: 'var(--ui-bg-chrome)' }, children: [
      KovaxH(KovaxTag, { tone: 'accent', children: 'Benchmark complete' }),
      KovaxH('span', { className: 'kvx-grow', children: 'Tier: ' + (benchRes.tier || 'Dormant') + ' \u00b7 score ' + (Number(benchRes.score) || 0).toFixed(1) + (benchRes.next_tier ? ' \u00b7 next tier ' + benchRes.next_tier + ' at ' + (benchRes.next_at !== null && benchRes.next_at !== undefined ? benchRes.next_at : '?') : ' \u2014 top tier!') })
    ] }) : null,
    KovaxH(KovaxResultMetrics, { sum: sum }),
    KovaxHs('div', { className: 'kvx-card kvx-col', style: { background: 'var(--ui-bg-chrome)' }, children: [
      KovaxH('span', { className: 'kvx-flabel', children: 'Score momentum \u00b7 per second' }),
      KovaxH(KovaxMomentum, { segments: sum.segments, pbScore: pb && typeof pb.before === 'number' ? pb.before : null })
    ] }),
    insights.length
      ? KovaxHs('div', { className: 'kvx-card kvx-col', style: { background: 'var(--ui-bg-chrome)' }, children: [
        KovaxH('span', { className: 'kvx-flabel', children: 'Coach insight' }),
        ...insights.map((line, i) => KovaxHs('div', { key: i, className: 'kvx-row kvx-top', children: [
          KovaxH('span', { style: { marginTop: 2 }, children: KovaxH(KovaxIcon, { name: 'lightbulb' }) }),
          KovaxH('span', { className: 'kvx-sub', children: line })
        ] }))
      ] })
      : null,
    recsSummary ? KovaxH('span', { className: 'kvx-sub kvx-small', children: recsSummary }) : null,
    ach.length
      ? KovaxHs('div', { className: 'kvx-card kvx-col', style: { background: 'var(--ui-bg-chrome)' }, children: [
        KovaxH('span', { className: 'kvx-flabel', children: 'New achievements' }),
        ...ach.map(a => KovaxHs('div', { key: a.id || a.name, className: 'kvx-row', children: [
          KovaxH(KovaxIcon, { name: 'trophy' }),
          KovaxH('b', { children: a.name || a.id }),
          KovaxH('span', { className: 'kvx-sub kvx-small', children: a.description || '' })
        ] }))
      ] })
      : null,
    KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { marginTop: 4 }, children: [
      // Free play: Rematch + Back. Routine/benchmark: Next + Back (Rematch is never offered for
      // benchmark tasks — each task may only be played once per attempt).
      mode === 'benchmark' ? null : KovaxH(KovaxBtn, { variant: 'default', disabled: !!g.saving, onClick: props.onRematch, children: g.saving ? 'Saving…' : 'Rematch' }),
      (mode === 'routine' || mode === 'benchmark')
        ? KovaxH(KovaxBtn, { variant: mode === 'benchmark' ? 'default' : 'outline', disabled: !!g.saving, onClick: props.onNext, children: props.nextLabel || 'Next' })
        : null,
      KovaxH(KovaxBtn, { variant: 'ghost', onClick: props.onBack, children: 'Back' })
    ] }),
    g.saving ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Waiting for the run to save before the next action…' }) : null
  ] })
}

function KovaxGameView(props) {
  const game = props.game || {}
  const ctrl = props.ctrl
  const wrapRef = useRef(null)
  const glRef = useRef(null)
  const ovRef = useRef(null)

  useEffect(() => {
    const gl = glRef.current
    const ov = ovRef.current
    const wrap = wrapRef.current
    if (gl && ov && wrap) {
      ctrl.attach(gl, ov, wrap)
      ctrl.load(props.initialSpec)
    }
    return () => { try { ctrl.detach() } catch (e) { /* ignore */ } }
  }, [])

  const spec = game.spec || {}
  const sc = spec.scenario || {}
  const phase = game.phase || 'staging'
  const mode = spec.mode || 'free'
  const isEndless = Number(spec.durationMs) === 0
  const s = props.settings || {}

  let overlay = null
  if (game.renderError) {
    overlay = KovaxH('div', { className: 'kvx-backdrop', children: KovaxH('div', { className: 'kvx-panel kvx-panel-sm', children: [
      KovaxH('h2', { className: 'kvx-h2', children: 'Arena unavailable' }),
      KovaxH('span', { className: 'kvx-sub', children: game.renderError }),
      KovaxHs('div', { className: 'kvx-row', children: [KovaxH(KovaxBtn, { onClick: props.onExit, children: 'Back' })] })
    ] }) })
  } else if (phase === 'staging') {
    overlay = KovaxH('div', { className: 'kvx-backdrop', children: KovaxHs('div', { className: 'kvx-panel', children: [
      KovaxHs('div', { className: 'kvx-row kvx-top kvx-wrap', children: [
        KovaxHs('div', { className: 'kvx-col kvx-grow', style: { gap: 4 }, children: [
          KovaxH('span', { className: 'kvx-flabel', children: mode === 'daily' ? 'Daily Spark' : (mode === 'benchmark' ? 'Benchmark task' : (mode === 'routine' && game.routine ? game.routine.name : 'Stage')) }),
          KovaxH('h2', { className: 'kvx-h1', children: sc.name || 'Scenario' }),
          KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
            sc.category ? KovaxH(KovaxTag, { tone: 'accent', children: KX_CATEGORY_LABELS[sc.category] || sc.category }) : null,
            sc.kind ? KovaxH(KovaxTag, { children: KX_KIND_LABELS[sc.kind] || sc.kind }) : null,
            sc.camera ? KovaxH(KovaxTag, { children: sc.camera === 'cursor' ? 'Cursor aim' : 'Mouse-look aim' }) : null,
            sc.shape ? KovaxH(KovaxTag, { children: sc.shape }) : null
          ] })
        ] }),
        KovaxH('div', { className: 'kvx-col', style: { alignItems: 'flex-end', gap: 4 }, children: [
          mode === 'benchmark' && spec.benchmark_id ? KovaxH(KovaxTag, { tone: 'vio', children: 'Attempt #' + spec.benchmark_id }) : null,
          mode === 'routine' && game.routine ? KovaxH(KovaxTag, { tone: 'info', children: 'Item ' + ((Number(game.routine.index) || 0) + 1) + ' of ' + (game.routine.flat ? game.routine.flat.length : 1) }) : null,
          mode === 'daily' && spec.daily_date ? KovaxH(KovaxTag, { tone: 'warn', children: spec.daily_date }) : null
        ] })
      ] }),
      sc.description ? KovaxH('p', { style: { margin: 0 }, children: sc.description }) : null,
      sc.coach_tip ? KovaxH('span', { className: 'kvx-sub', children: 'Coach cue: ' + sc.coach_tip }) : null,
      mode === 'free'
        ? KovaxHs('div', { className: 'kvx-col', style: { gap: 4 }, children: [
          KovaxH('span', { className: 'kvx-flabel', children: 'Run length' }),
          KovaxHs('div', { className: 'kvx-row kvx-wrap', children: KX_DURATIONS.map(d => KovaxH('button', {
            key: String(d.s), type: 'button', className: 'kvx-pill' + ((Number(spec.durationMs) / 1000) === d.s ? ' on' : ''), 'aria-pressed': (Number(spec.durationMs) / 1000) === d.s ? 'true' : 'false',
            onClick: () => props.onDuration(d.s), children: d.label
          })) })
        ] })
        : KovaxH('span', { className: 'kvx-sub kvx-small', children: isEndless ? 'Endless run \u2014 finish any time with Enter.' : ('Fixed length: ' + Math.round((Number(spec.durationMs) || 0) / 1000) + ' s.') }),
      isEndless ? KovaxH('span', { className: 'kvx-sub kvx-small', children: 'Endless: press Enter (or Pause \u2192 Finish run) to end. Runs shorter than 5 s are not saved.' }) : null,
      KovaxHs('div', { className: 'kvx-row kvx-wrap', style: { gap: 6 }, children: [
        KovaxH(KovaxTag, { children: (Number(s.cm360) || 30).toFixed(1) + ' cm/360' }),
        KovaxH(KovaxTag, { children: Math.round(Number(s.dpi) || 800) + ' DPI' }),
        KovaxH(KovaxTag, { children: 'FOV ' + Math.round(Number(s.fovRef) || 103) + '\u00b0' }),
        (Number(s.simLagMs) || 0) > 0 ? KovaxH(KovaxTag, { tone: 'warn', children: 'Simulated lag ' + Math.round(s.simLagMs) + ' ms' }) : null
      ] }),
      game.cursorMode
        ? KovaxH('span', { className: 'kvx-sub', style: { color: 'var(--ui-orange)' }, children: 'Pointer lock unavailable \u2014 Cursor mode active. Move the pointer inside the arena to aim; the crosshair follows it.' })
        : (game.lockError ? KovaxH('span', { className: 'kvx-sub', style: { color: 'var(--ui-orange)' }, children: game.lockError }) : null),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
        KovaxH(KovaxBtn, { variant: 'default', onClick: props.onStart, children: 'Start' }),
        KovaxH(KovaxBtn, { variant: 'ghost', onClick: () => ctrl.toggleFullscreen(), children: 'Focus Mode (fullscreen)' }),
        KovaxH(KovaxBtn, { variant: 'ghost', onClick: props.onExit, children: 'Back' })
      ] }),
      KovaxH('span', { className: 'kvx-sub kvx-small', children: game.cursorMode ? 'Cursor mode: the OS pointer aims inside the arena and left mouse fires. Esc pauses; R restarts.' : 'Start requests pointer lock (raw input when supported) and runs a 3-2-1 countdown; if the host blocks pointer lock, KovaX uses Cursor mode instead. Esc pauses; A / D strafe in strafe scenarios.' })
    ] }) })
  } else if (phase === 'paused') {
    overlay = KovaxH('div', { className: 'kvx-backdrop', children: KovaxHs('div', { className: 'kvx-panel kvx-panel-sm', children: [
      KovaxH('h2', { className: 'kvx-h1', style: { margin: 0 }, children: 'Paused' }),
      KovaxH('span', { className: 'kvx-sub', children: (sc.name || 'Run') + (isEndless ? ' \u00b7 endless' : ' \u00b7 ' + Math.round((Number(spec.durationMs) || 0) / 1000) + 's') }),
      game.lockError ? KovaxH('span', { className: 'kvx-sub', style: { color: 'var(--ui-orange)' }, children: game.lockError }) : null,
      KovaxH('span', { className: 'kvx-sub kvx-small', children: game.cursorMode ? 'Resume continues in Cursor mode where you left off. Restart begins a fresh run with a countdown.' : 'Resume re-locks the pointer and continues where you left off. Restart begins a fresh run with a countdown.' }),
      KovaxHs('div', { className: 'kvx-row kvx-wrap', children: [
        KovaxH(KovaxBtn, { variant: 'default', onClick: () => ctrl.resume(), children: 'Resume' }),
        KovaxH(KovaxBtn, { onClick: () => ctrl.restart(), children: 'Restart' }),
        isEndless ? KovaxH(KovaxBtn, { onClick: () => ctrl.finishEndless(), children: 'Finish run' }) : null,
        KovaxH(KovaxBtn, { variant: 'ghost', onClick: props.onExit, children: 'Quit' })
      ] }),
      KovaxH('span', { className: 'kvx-sub kvx-small', children: 'R restarts \u00b7 Enter finishes an endless run' })
    ] }) })
  } else if (phase === 'results' && game.summary) {
    overlay = KovaxH('div', { className: 'kvx-backdrop', style: { alignItems: 'flex-start' }, children: KovaxH('div', { className: 'kvx-panel kvx-panel-wide', children: [
      KovaxH(KovaxResults, { game: game, nextLabel: props.nextLabel, onRematch: props.onRematch, onNext: props.onNext, onBack: props.onExit, onRetry: props.onRetry })
    ] }) })
  }

  return KovaxH('div', { className: 'kvx-game', children: KovaxHs('div', { className: 'kvx-arena', ref: wrapRef, children: [
    KovaxH('canvas', { ref: glRef, className: 'kvx-canvas' + (phase === 'running' ? ' kvx-lock' : ''), 'aria-label': 'KovaX arena' }),
    KovaxH('canvas', { ref: ovRef, className: 'kvx-overlay', 'aria-hidden': 'true' }),
    phase === 'countdown' ? KovaxH('div', { className: 'kvx-count', 'aria-live': 'assertive', children: [KovaxH('span', { key: String(game.countdown || 3), children: String(game.countdown || 3) })] }) : null,
    overlay
  ] }) })
}

// ===========================================================================
// Page shell
// ===========================================================================

function KovaxPage() {
  const ctx = KX_state.ctx
  const rootRef = useRef(null)
  const [boot, setBoot] = useState(KX_state.boot)
  const [bootAt, setBootAt] = useState(KX_state.bootAt)
  const [loading, setLoading] = useState(!KX_state.boot)
  const [bootErr, setBootErr] = useState(null)
  const [view, setView] = useState(() => {
    const ui = KX_loadUi()
    return ui && KX_UI_VIEWS.indexOf(ui.view) >= 0 ? ui.view : 'play'
  })
  const [selectedId, setSelectedId] = useState(null)
  const [labPrefill, setLabPrefill] = useState(null)
  const [settings, setSettings] = useState(() => {
    const s = KX_state.settings || KX_loadSettings()
    KX_state.settings = s
    return s
  })
  const [favorites, setFavorites] = useState(() => KX_loadList('favorites_v1'))
  const [recents, setRecents] = useState(() => KX_loadList('recent_v1', 12))
  const [game, setGame] = useState(null)
  const [toast, setToast] = useState(null)

  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const bootRef = useRef(boot)
  bootRef.current = boot
  const viewRef = useRef(view)
  viewRef.current = view
  const favRef = useRef(favorites)
  favRef.current = favorites
  const recentsRef = useRef(recents)
  recentsRef.current = recents
  const pendingSpecRef = useRef(null)
  const completeRef = useRef(null)
  const applyRef = useRef(null)
  const toastTimer = useRef(0)
  const gameRef = useRef(null)
  // Submission bookkeeping: the in-flight POST /runs promise, its outcome and a run token
  // so a late save can never attach its result to a different run.
  const submitPromiseRef = useRef(null)
  const submitOutcomeRef = useRef(null)
  const runSeqRef = useRef(0)
  const nextBusyRef = useRef(false)

  if (!gameRef.current) {
    gameRef.current = KX_createGame({
      ctx: ctx,
      getSettings: () => settingsRef.current,
      getRendererSettings: () => KX_rendererSettings(settingsRef.current),
      getSensitivity: () => KX_sensitivity(settingsRef.current),
      emit: (phase, extra) => setGame(prev => (prev ? Object.assign({}, prev, extra || {}, { phase: phase }, extra && extra.n !== undefined ? { countdown: extra.n } : null, (phase === 'countdown' || phase === 'running') ? { lockError: null } : null) : prev)),
      onCursorMode: () => setGame(prev => (prev ? Object.assign({}, prev, { cursorMode: true, lockError: null }) : prev)),
      onLockError: msg => setGame(prev => (prev ? Object.assign({}, prev, { lockError: msg, phase: prev.phase === 'countdown' ? 'staging' : prev.phase }) : prev)),
      onComplete: (summary, meta) => { if (completeRef.current) completeRef.current(summary, meta) },
      onRenderError: msg => setGame(prev => (prev ? Object.assign({}, prev, { renderError: msg }) : prev))
    })
    KX_state.game = gameRef.current
  }

  let pendingRetryBusy = false

  function showToast(text, isErr) {
    setToast({ text: String(text), err: !!isErr, at: Date.now() })
    if (toastTimer.current) { try { toastTimer.current() } catch (e) { /* ignore */ } }
    try {
      toastTimer.current = ctx.setTimeout(() => { toastTimer.current = 0; setToast(null) }, 3400)
    } catch (e) { toastTimer.current = 0 }
    if (isErr && host && typeof host.notify === 'function') {
      try { host.notify({ kind: 'error', message: 'KovaX: ' + text }) } catch (e) { /* ignore */ }
    }
  }

  async function loadBoot(force) {
    if (!force && KX_state.boot && Date.now() - KX_state.bootAt < 10000) {
      setBoot(KX_state.boot)
      setBootAt(KX_state.bootAt)
      return
    }
    const res = await KX_fetchBoot()
    if (res.ok) {
      setBoot(res.boot)
      setBootAt(KX_state.bootAt)
      setBootErr(null)
      setLoading(false)
    } else {
      setLoading(false)
      setBootErr(res.error || 'Backend unavailable')
    }
  }

  async function retryPending() {
    const pending = KX_storageGet('pending_run_v1', null)
    if (!pending || !pending.submission) return
    const ctrl = gameRef.current
    if (ctrl && ctrl.isAttached() && ctrl.getPhase() !== 'staging') return
    if (pendingRetryBusy) return
    pendingRetryBusy = true
    try {
      const res = await KX_rest('/runs', { method: 'POST', body: pending.submission, timeoutMs: 15000 })
      if (res && res.ok !== false) {
        KX_storageSet('pending_run_v1', null)
        if (res.pb && res.pb.is_pb) KX_playCue('pb')
        showToast('Saved a queued run')
        loadBoot(true)
      } else if (!KX_isTransientFailure(res)) {
        // Permanently rejected (4xx: wrong-date daily, out-of-order benchmark, validation).
        // Drop it with a clear message instead of retrying it on every focus forever.
        KX_storageSet('pending_run_v1', null)
        showToast('Discarded a queued run the backend rejected: ' + ((res && res.error) || 'invalid submission'), true)
        loadBoot(true)
      }
    } finally {
      pendingRetryBusy = false
    }
  }

  function rememberRecent(id) {
    if (!id) return
    const prev = recentsRef.current || []
    const next = [id].concat(prev.filter(x => x !== id)).slice(0, 12)
    recentsRef.current = next
    setRecents(next)
    KX_storageSet('recent_v1', next)
  }

  function toggleFavorite(id) {
    const prev = favRef.current || []
    const next = prev.indexOf(id) >= 0 ? prev.filter(x => x !== id) : [id].concat(prev)
    favRef.current = next
    setFavorites(next)
    KX_storageSet('favorites_v1', next)
  }

  function updateSettings(patch) {
    const next = KX_mergeSettings(Object.assign({}, settingsRef.current, patch))
    settingsRef.current = next
    KX_state.settings = next
    setSettings(next)
    KX_storageSet('settings_v1', next)
    const ctrl = gameRef.current
    if (ctrl && ctrl.isAttached()) ctrl.setSettings(next)
  }

  function resetAllSettings() {
    updateSettings(KX_defaultSettings())
    showToast('Settings reset to defaults')
  }

  // All view changes go through here: keeps render + ui_v1 (last non-game view) in step.
  function changeView(next, persist) {
    const v = KX_VIEW_IDS.indexOf(next) >= 0 ? next : 'play'
    setView(v)
    if (persist !== false) KX_saveUi(v)
  }

  function closeGame() {
    runSeqRef.current++
    pendingSpecRef.current = null
    submitOutcomeRef.current = null
    setGame(null)
  }

  function go(id) {
    // Rail navigation while a game is active leaves the game cleanly (GameView unmounts and
    // the controller detaches: rAF, listeners, pointer lock, renderer, audio, ResizeObserver).
    KX_uiSound('ui')
    setLabPrefill(null)
    if (game) closeGame()
    changeView(id)
  }

  function openSpec(spec, originView) {
    if (!spec || !spec.scenario) return
    runSeqRef.current++
    submitOutcomeRef.current = null
    const st = {
      spec: spec,
      phase: 'staging',
      countdown: 0,
      lockError: null,
      cursorMode: !!(gameRef.current && typeof gameRef.current.isCursorMode === 'function' && gameRef.current.isCursorMode()),
      renderError: null,
      routine: spec.routine || null,
      originView: originView || viewRef.current,
      summary: null,
      saving: false,
      server: null,
      saveError: null,
      saveErrorPermanent: false,
      tooShort: false,
      submission: null,
      benchmarkComplete: false
    }
    pendingSpecRef.current = spec
    KX_uiSound('ui')
    const ctrl = gameRef.current
    if (ctrl && ctrl.isAttached()) ctrl.load(spec)
    setGame(st)
    rememberRecent(spec.scenario.id)
  }

  function exitGame() {
    const origin = game && game.originView ? game.originView : 'play'
    closeGame()
    changeView(origin)
  }

  function startQuickPlay(origin) {
    const b = bootRef.current || KX_state.boot || {}
    const sc = KX_pickQuickPlay(b)
    if (!sc) { showToast('No free-play scenarios available right now', true); return }
    openSpec({ scenario: sc, durationMs: 60000, mode: 'free', seed: KX_newSeed() }, origin || 'play')
  }

  function setStageDuration(sec) {
    const cur = pendingSpecRef.current
    if (!cur || cur.mode !== 'free') return
    const next = Object.assign({}, cur, { durationMs: Math.max(0, Math.round(Number(sec) || 0)) * 1000 })
    pendingSpecRef.current = next
    const ctrl = gameRef.current
    if (ctrl && ctrl.isAttached()) ctrl.load(next)
    setGame(prev => (prev ? Object.assign({}, prev, { spec: next, phase: 'staging', lockError: null }) : prev))
  }

  function playScenario(scenario, durationS, origin) {
    if (!scenario) return
    const sec = Math.max(0, Math.round(Number(durationS)))
    openSpec({ scenario: scenario, durationMs: sec * 1000, mode: 'free', seed: KX_newSeed() }, origin || 'play')
  }

  function startDaily() {
    const b = bootRef.current || {}
    const daily = b.daily
    if (!daily) { showToast('Daily Spark is not available right now', true); return }
    const sc = KX_findScenario(b, daily.scenario_id)
    if (!sc) { showToast('Daily scenario not found', true); return }
    openSpec({
      scenario: sc,
      durationMs: Math.round(Number(daily.duration_s) || 60) * 1000,
      mode: 'daily',
      seed: Number(daily.seed) >>> 0,
      daily_date: daily.date
    }, viewRef.current === 'play' ? 'play' : viewRef.current)
  }

  function startRoutine(routine, index, origin) {
    if (!routine) return
    const flat = KX_routineFlat(routine)
    if (!flat.length) { showToast('Routine has no items', true); return }
    const b = bootRef.current || {}
    let i = index || 0
    while (i < flat.length && !KX_findScenario(b, flat[i].scenario_id)) i++
    if (i >= flat.length) { showToast('Routine scenarios are missing from the catalog', true); return }
    const item = flat[i]
    const sc = KX_findScenario(b, item.scenario_id)
    openSpec({
      scenario: sc,
      durationMs: Math.round(Number(item.duration_s) || 30) * 1000,
      mode: 'routine',
      routine_id: routine.id,
      seed: KX_newSeed(),
      routine: { id: routine.id, name: routine.name, flat: flat, index: i }
    }, origin || (viewRef.current === 'routines' ? 'routines' : 'play'))
  }

  function beginBenchmarkAttempt(attempt) {
    if (!attempt) return
    const b = bootRef.current || {}
    const sc = KX_findScenario(b, attempt.next_scenario_id)
    if (!sc) { showToast('Benchmark task scenario not found', true); return }
    openSpec({ scenario: sc, durationMs: 60000, mode: 'benchmark', benchmark_id: attempt.id, seed: KX_newSeed() }, 'benchmark')
  }

  async function abandonBenchmark() {
    const res = await KX_del('/benchmarks/active')
    if (res && res.ok !== false) {
      showToast('Benchmark attempt abandoned')
      await loadBoot(true)
    }
    return res
  }

  async function waitForSubmit() {
    const pr = submitPromiseRef.current
    if (pr) { try { await pr } catch (e) { /* submitRun never throws; outcome is in the ref */ } }
    return submitOutcomeRef.current
  }

  // POST /runs with the race-safe bookkeeping: returns a promise resolving to {ok, res, transient, permanent}.
  // Queue pending_run_v1 only for transient failures (network, timeout, 408/429, 5xx); a permanent
  // 4xx rejection clears the queue, surfaces the error and is never retried.
  function submitRun(submission, seq) {
    const mySeq = seq === undefined ? runSeqRef.current : seq
    const pr = (async () => {
      const res = await KX_rest('/runs', { method: 'POST', body: submission, timeoutMs: 15000 })
      const ok = !!(res && res.ok !== false)
      const outcome = { ok: ok, res: ok ? res : null, transient: false, permanent: false }
      if (ok) {
        KX_storageSet('pending_run_v1', null)
        submitOutcomeRef.current = outcome
        if (runSeqRef.current === mySeq) {
          setGame(prev => (prev ? Object.assign({}, prev, { saving: false, server: res, saveError: null, saveErrorPermanent: false, benchmarkComplete: !!res.benchmark_complete }) : prev))
        }
        if (res && res.pb && res.pb.is_pb) KX_playCue('pb')
        const r = await KX_fetchBoot()
        if (r.ok) {
          setBoot(r.boot)
          setBootAt(KX_state.bootAt)
        }
      } else {
        const msg = (res && res.error) || 'Could not save this run'
        const transient = KX_isTransientFailure(res)
        outcome.transient = transient
        outcome.permanent = !transient
        submitOutcomeRef.current = outcome
        if (transient) {
          try { KX_storageSet('pending_run_v1', { submission: submission, at: Date.now() }) } catch (e) { /* ignore */ }
        } else {
          KX_storageSet('pending_run_v1', null)
        }
        if (runSeqRef.current === mySeq) {
          setGame(prev => (prev ? Object.assign({}, prev, { saving: false, saveError: msg, saveErrorPermanent: !transient }) : prev))
        }
      }
      return outcome
    })()
    submitPromiseRef.current = pr
    const clear = () => { if (submitPromiseRef.current === pr) submitPromiseRef.current = null }
    pr.then(clear, clear)
    return pr
  }

  function handleRunComplete(summary, meta) {
    const spec = pendingSpecRef.current
    if (!spec || !summary) return
    const rm = meta && meta.runUid ? meta : (gameRef.current ? gameRef.current.getRunMeta() : {})
    const submission = {
      run_uid: rm.runUid && String(rm.runUid).length >= 8 ? String(rm.runUid) : KX_uid(),
      scenario_id: spec.scenario.id,
      mode: spec.mode || 'free',
      duration_ms: Number(spec.durationMs) || 0,
      seed: Number.isFinite(Number(spec.seed)) ? (Number(spec.seed) >>> 0) : 0,
      routine_id: spec.routine_id || null,
      benchmark_id: spec.benchmark_id || null,
      daily_date: spec.daily_date || null,
      started_at: rm.startedAt || new Date().toISOString(),
      summary: summary
    }
    const tooShort = Number(spec.durationMs) === 0 && (Number(summary.elapsed_ms) || 0) < 5000
    const seq = runSeqRef.current
    submitOutcomeRef.current = null
    setGame(prev => (prev ? Object.assign({}, prev, {
      phase: 'results', summary: summary, submission: submission, tooShort: tooShort,
      saving: !tooShort, server: null, saveError: null, saveErrorPermanent: false
    }) : prev))
    if (!tooShort) submitRun(submission, seq)
  }

  function retryRun() {
    const g = game
    if (!g || !g.submission) return
    setGame(prev => (prev ? Object.assign({}, prev, { saving: true, saveError: null, saveErrorPermanent: false }) : prev))
    submitRun(g.submission, runSeqRef.current)
  }

  async function rematch() {
    const g = game
    const cur = pendingSpecRef.current
    if (!cur) return
    // Never rematch a benchmark task, never start over while the previous save is in flight.
    if (cur.mode === 'benchmark') return
    if (g && (g.saving || submitPromiseRef.current)) return
    await waitForSubmit()
    const next = Object.assign({}, cur)
    if (cur.mode !== 'daily') next.seed = KX_newSeed()
    runSeqRef.current++
    submitOutcomeRef.current = null
    pendingSpecRef.current = next
    const ctrl = gameRef.current
    if (ctrl && ctrl.isAttached()) ctrl.load(next)
    setGame(prev => (prev ? Object.assign({}, prev, {
      spec: next, phase: 'staging', countdown: 0, lockError: null, summary: null, server: null,
      saving: false, saveError: null, saveErrorPermanent: false, tooShort: false, submission: null, benchmarkComplete: false
    }) : prev))
    if (ctrl && ctrl.isAttached()) ctrl.begin()
  }

  function nextLabel() {
    const spec = pendingSpecRef.current
    const g = game
    if (!spec) return 'Next'
    const saving = !!(g && (g.saving || submitPromiseRef.current))
    if (spec.mode === 'routine' && spec.routine) {
      if (saving) return 'Saving\u2026'
      const flat = spec.routine.flat || []
      const nxt = flat[(spec.routine.index || 0) + 1]
      return nxt ? 'Next in routine: ' + (nxt.name || nxt.scenario_id) : 'Finish routine'
    }
    if (spec.mode === 'benchmark') {
      if (saving) return 'Saving\u2026'
      if (g && g.benchmarkComplete && g.server && g.server.benchmark) return 'View benchmark results'
      return 'Next benchmark task'
    }
    return 'Next'
  }

  async function handleNext() {
    const spec = pendingSpecRef.current
    const g = game
    if (!spec || !g) return
    if (nextBusyRef.current) return
    nextBusyRef.current = true
    try {
      if (spec.mode === 'routine' && spec.routine) {
        await waitForSubmit()
        const flat = spec.routine.flat || []
        const b = bootRef.current || {}
        let i = (spec.routine.index || 0) + 1
        while (i < flat.length && !KX_findScenario(b, flat[i].scenario_id)) i++
        if (i < flat.length) {
          const item = flat[i]
          const sc = KX_findScenario(b, item.scenario_id)
          const spec2 = {
            scenario: sc, durationMs: Math.round(Number(item.duration_s) || 30) * 1000, mode: 'routine',
            routine_id: spec.routine_id, seed: KX_newSeed(),
            routine: { id: spec.routine.id, name: spec.routine.name, flat: flat, index: i }
          }
          runSeqRef.current++
          pendingSpecRef.current = spec2
          const ctrl = gameRef.current
          if (ctrl && ctrl.isAttached()) ctrl.load(spec2)
          setGame(prev => (prev ? Object.assign({}, prev, {
            spec: spec2, routine: spec2.routine, phase: 'staging', countdown: 0, summary: null, server: null,
            saving: false, saveError: null, saveErrorPermanent: false, tooShort: false, submission: null, lockError: null
          }) : prev))
          return
        }
        showToast('Routine complete')
        exitGame()
        return
      }
      if (spec.mode === 'benchmark') {
        // Never advance before the save round-trips. Wait for the in-flight POST /runs, then read
        // the attempt from a fresh bootstrap and only open the next task the server actually returned.
        if (!submitPromiseRef.current && !submitOutcomeRef.current) return
        const outcome = await waitForSubmit()
        const playedId = spec.scenario ? spec.scenario.id : null
        if (!outcome || !outcome.ok) {
          if (outcome && outcome.permanent) {
            // e.g. 409 out_of_order: this task is no longer the active one, or the attempt completed.
            showToast('This benchmark task was already recorded \u2014 refreshing the attempt', true)
            const r0 = await KX_fetchBoot()
            if (r0.ok) { setBoot(r0.boot); setBootAt(KX_state.bootAt) }
            closeGame()
            changeView('benchmark')
          } else {
            showToast('Save the run (Retry save) before starting the next benchmark task', true)
          }
          return
        }
        if (outcome.res && outcome.res.benchmark_complete) {
          const r1 = await KX_fetchBoot()
          if (r1.ok) { setBoot(r1.boot); setBootAt(KX_state.bootAt) }
          closeGame()
          changeView('benchmark')
          return
        }
        const r = await KX_fetchBoot()
        if (r.ok) { setBoot(r.boot); setBootAt(KX_state.bootAt) }
        const b = r.ok ? r.boot : (bootRef.current || {})
        let act = (b.benchmark && b.benchmark.active) || null
        let nextId = act && act.next_scenario_id ? act.next_scenario_id : null
        if (nextId && nextId === playedId) {
          // The server has not advanced yet: re-read once after a short pause; never reopen the same task.
          await new Promise(resolve => { try { ctx.setTimeout(resolve, 450) } catch (e) { resolve() } })
          const r2 = await KX_fetchBoot()
          if (r2.ok) { setBoot(r2.boot); setBootAt(KX_state.bootAt) }
          const b2 = r2.ok ? r2.boot : b
          act = (b2.benchmark && b2.benchmark.active) || null
          nextId = act && act.next_scenario_id ? act.next_scenario_id : null
        }
        const sc = nextId && nextId !== playedId ? KX_findScenario(b, nextId) : null
        if (sc && act) {
          const spec2 = { scenario: sc, durationMs: 60000, mode: 'benchmark', benchmark_id: act.id, seed: KX_newSeed() }
          runSeqRef.current++
          submitOutcomeRef.current = null
          pendingSpecRef.current = spec2
          const ctrl = gameRef.current
          if (ctrl && ctrl.isAttached()) ctrl.load(spec2)
          setGame(prev => (prev ? Object.assign({}, prev, {
            spec: spec2, phase: 'staging', countdown: 0, summary: null, server: null,
            saving: false, saveError: null, saveErrorPermanent: false, tooShort: false, submission: null, lockError: null
          }) : prev))
          return
        }
        // No next task (attempt finished / scenario gone): show the Benchmark view instead.
        closeGame()
        changeView('benchmark')
        return
      }
      exitGame()
    } finally {
      nextBusyRef.current = false
    }
  }

  function applyIntent(intent) {
    if (!intent) return
    const b = KX_state.boot || bootRef.current
    if (!b) return // keep pending until the bootstrap arrives
    if (KX_state.pending === intent) KX_state.pending = null
    if (intent.startDaily) { startDaily(); return }
    if (intent.quickPlay) { startQuickPlay('play'); return }
    const v = KX_VIEW_IDS.indexOf(intent.view) >= 0 ? intent.view : 'play'
    if (intent.scenario_id) {
      const sc = KX_findScenario(b, intent.scenario_id)
      if (sc) {
        const durMs = intent.duration_s ? Math.max(5, Math.round(intent.duration_s)) * 1000 : (Number(sc.duration_s) || 60) * 1000
        openSpec({ scenario: sc, durationMs: durMs, mode: 'free', seed: KX_newSeed() }, 'play')
        return
      }
    }
    setLabPrefill(null)
    changeView(v === 'scenario' && !intent.scenario_id ? 'scenarios' : v)
  }

  completeRef.current = handleRunComplete
  applyRef.current = applyIntent

  useEffect(() => {
    let alive = true
    loadBoot(false)
    retryPending()
    const fn = intent => { if (applyRef.current) applyRef.current(intent) }
    KX_state.listeners.add(fn)
    const offs = []
    const onActive = () => {
      if (!alive) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      const ctrl = gameRef.current
      if (ctrl && ctrl.isAttached()) {
        const ph = ctrl.getPhase()
        if (ph === 'running' || ph === 'paused' || ph === 'countdown' || ph === 'results') return
      }
      if (Date.now() - KX_state.bootAt > 10000) loadBoot(true)
      retryPending()
    }
    try { offs.push(ctx.addEventListener(window, 'focus', onActive)) } catch (e) { /* ignore */ }
    const onVis = () => { if (typeof document !== 'undefined' && document.visibilityState === 'visible') onActive() }
    try { offs.push(ctx.addEventListener(document, 'visibilitychange', onVis)) } catch (e) { /* ignore */ }
    return () => {
      alive = false
      KX_state.listeners.delete(fn)
      for (let i = 0; i < offs.length; i++) { try { if (typeof offs[i] === 'function') offs[i]() } catch (e) { /* ignore */ } }
      if (toastTimer.current) { try { toastTimer.current() } catch (e) { /* ignore */ } toastTimer.current = 0 }
      if (KX_state.game === gameRef.current) KX_state.game = null
    }
  }, [])

  // A pending `trainer.open` intent waits for the first bootstrap, then applies once.
  useEffect(() => {
    if (boot && KX_state.pending && applyRef.current) applyRef.current(KX_state.pending)
  }, [boot])

  const style = KovaxH('style', { key: 'style', children: KX_CSS })
  const toastNode = toast ? KovaxH('div', { key: 'toast', className: 'kvx-toast', role: 'status', style: toast.err ? { borderColor: 'var(--ui-red)' } : null, children: toast.text }) : null

  if (!boot) {
    return KovaxHs('div', { className: 'kvx-root', ref: rootRef, style: { display: 'block', overflow: 'auto' }, children: [
      style,
      loading
        ? KovaxH('div', { key: 'load', className: 'kvx-empty', style: { margin: 40 }, children: 'Loading KovaX\u2026' })
        : KovaxH('div', { key: 'err', children: KovaxH(KovaxErrorState, {
          title: 'Backend not enabled',
          message: 'KovaX could not reach its local backend' + (bootErr ? ' (' + bootErr + ')' : '') + '. Enable the plugin\u2019s backend in Hermes Desktop, then retry. Nothing was lost \u2014 settings stay in plugin storage.',
          retryLabel: 'Retry',
          onRetry: () => { setLoading(true); setBootErr(null); loadBoot(true) }
        }) }),
      toastNode
    ] })
  }

  const b = boot
  let body = null
  if (view === 'play') {
    body = KovaxH(KovaxViewPlay, {
      boot: b, onNav: go,
      onPlayScenario: (sc, d) => playScenario(sc, d, 'play'),
      onStartRoutine: r => startRoutine(r, 0, 'play'),
      onStartDaily: () => startDaily(),
      onQuickPlay: () => startQuickPlay('play')
    })
  } else if (view === 'scenarios') {
    body = KovaxH(KovaxViewScenarios, {
      boot: b, favorites: favorites, recents: recents, onToggleFavorite: toggleFavorite,
      onOpen: id => { setSelectedId(id); setLabPrefill(null); changeView('scenario') }
    })
  } else if (view === 'scenario') {
    body = KovaxH(KovaxViewDetail, {
      boot: b, id: selectedId, favorites: favorites, onToggleFavorite: toggleFavorite,
      onBack: () => changeView('scenarios'),
      onPlay: (sc, d) => playScenario(sc, d, 'scenario'),
      onTune: sc => { setLabPrefill(Object.assign({}, sc, { at: Date.now() })); changeView('lab') }
    })
  } else if (view === 'routines') {
    body = KovaxH(KovaxViewRoutines, { boot: b, onStart: r => startRoutine(r, 0, 'routines'), onRefresh: () => loadBoot(true), onToast: showToast })
  } else if (view === 'benchmark') {
    body = KovaxH(KovaxViewBenchmark, { boot: b, onResumeAttempt: beginBenchmarkAttempt, onAbandon: abandonBenchmark, onRefresh: () => loadBoot(true) })
  } else if (view === 'progress') {
    body = KovaxH(KovaxViewProgress, { boot: b, bootAt: bootAt })
  } else if (view === 'history') {
    body = KovaxH(KovaxViewHistory, { boot: b, bootAt: bootAt, onPlay: (sc, d) => playScenario(sc, d, 'history') })
  } else if (view === 'lab') {
    body = KovaxH(KovaxViewLab, {
      key: 'lab-' + (labPrefill ? String(labPrefill.id) + '-' + labPrefill.at : 'new'),
      boot: b, prefill: labPrefill,
      onRefresh: () => loadBoot(true),
      onPlay: (sc, d) => playScenario(sc, d, 'lab'),
      onToast: showToast
    })
  } else {
    body = KovaxH(KovaxViewSettings, {
      settings: settings, boot: b,
      onChange: updateSettings,
      onReset: resetAllSettings,
      onRefresh: () => loadBoot(true),
      onFocusMode: () => KX_toggleFullscreen(rootRef.current)
    })
  }

  const rail = KovaxHs('nav', { className: 'kvx-rail', 'aria-label': 'KovaX sections', children: [
    KovaxHs('div', { className: 'kvx-brand', children: [KovaxH('span', { className: 'kvx-dotmark' }), KovaxH('span', { children: 'KovaX' })] }),
    ...KOVAX_NAV.map(item => {
      const on = view === item.id || (view === 'scenario' && item.id === 'scenarios')
      return KovaxHs('button', {
        key: item.id, type: 'button', className: 'kvx-nav' + (on ? ' on' : ''), title: item.label,
        'aria-current': on ? 'page' : undefined,
        onClick: () => go(item.id),
        children: [
          KovaxH('span', { className: 'kvx-navicon', children: KovaxH(Codicon, { name: item.icon, size: 15 }) }),
          KovaxH('span', { className: 'kvx-navlabel', children: item.label })
        ]
      })
    }),
    KovaxH('div', { className: 'kvx-rail-foot', children: (b.profile && b.profile.name ? b.profile.name : 'Player') + (b.weekly && b.weekly.streak_days ? ' \u00b7 ' + b.weekly.streak_days + 'd' : '') })
  ] })

  let content
  if (game) {
    content = KovaxH(KovaxGameView, {
      key: 'game', game: game, ctrl: gameRef.current, initialSpec: pendingSpecRef.current || game.spec,
      settings: settings,
      onDuration: setStageDuration,
      onStart: () => { const c = gameRef.current; if (c) c.begin() },
      onRematch: rematch,
      onNext: handleNext,
      onExit: exitGame,
      onRetry: retryRun,
      nextLabel: nextLabel()
    })
  } else {
    content = KovaxH('main', { key: 'main', className: 'kvx-main', children: body })
  }

  return KovaxHs('div', { className: 'kvx-root', ref: rootRef, children: [style, rail, content, toastNode].filter(Boolean) })
}

// ===========================================================================
// Registration
// ===========================================================================

function KX_navigateView(view, extra) {
  const intent = { view: view, scenario_id: null, duration_s: null, at: Date.now() }
  if (extra && extra.startDaily) intent.startDaily = true
  if (extra && extra.quickPlay) intent.quickPlay = true
  KX_state.pending = intent
  try { host.navigate(KOVAX_ROUTE) } catch (e) { /* navigation unavailable */ }
  KX_state.listeners.forEach(fn => { try { fn(intent) } catch (e) { /* isolated */ } })
}

const KOVAX_PLUGIN = {
  id: KOVAX_ID,
  name: KOVAX_NAME,
  register(ctx) {
    KX_state.ctx = ctx
    KX_state.boot = null
    KX_state.bootAt = 0
    KX_state.settings = null
    KX_state.pending = null
    KX_state.game = null
    KX_state.audio = null
    KX_state.listeners.clear()

    const contributions = [
      { id: 'page', area: ROUTES_AREA, data: { path: KOVAX_ROUTE }, title: KOVAX_NAME, render: () => KovaxH(KovaxPage, {}) },
      { id: 'nav', area: SIDEBAR_NAV_AREA, data: { path: KOVAX_ROUTE, label: KOVAX_NAME, codicon: 'target' } },
      { id: 'cmd-open', area: PALETTE_AREA, data: { id: 'kovax.open', label: 'KovaX: Open aim trainer', keywords: ['kovax', 'aim', 'trainer', 'play'], run: () => KX_navigateView('play') } },
      { id: 'cmd-daily', area: PALETTE_AREA, data: { id: 'kovax.daily', label: 'KovaX: Start Daily Spark', keywords: ['kovax', 'daily', 'spark', 'challenge'], run: () => KX_navigateView('play', { startDaily: true }) } },
      { id: 'cmd-quickplay', area: PALETTE_AREA, data: { id: 'kovax.quickplay', label: 'KovaX: Quick Play (60s)', keywords: ['kovax', 'quick', 'play', 'aim', '60'], run: () => KX_navigateView('play', { quickPlay: true }) } },
      { id: 'cmd-benchmark', area: PALETTE_AREA, data: { id: 'kovax.benchmark', label: 'KovaX: Open Benchmark', keywords: ['kovax', 'benchmark', 'rank', 'tier'], run: () => KX_navigateView('benchmark') } },
      { id: 'cmd-progress', area: PALETTE_AREA, data: { id: 'kovax.progress', label: 'KovaX: Open Progress', keywords: ['kovax', 'progress', 'stats', 'analytics'], run: () => KX_navigateView('progress') } },
      { id: 'cmd-lab', area: PALETTE_AREA, data: { id: 'kovax.lab', label: 'KovaX: Open Custom Lab', keywords: ['kovax', 'custom', 'lab', 'builder', 'share'], run: () => KX_navigateView('lab') } }
    ]
    try {
      if (typeof ctx.registerMany === 'function') ctx.registerMany(contributions)
      else if (typeof ctx.register === 'function') contributions.forEach(c => ctx.register(c))
    } catch (e) { /* registration errors are surfaced by the host */ }

    if (typeof ctx.onRequest === 'function') {
      try { ctx.onRequest('trainer.open', KX_handleRequest) } catch (e) { /* older host */ }
    }

    if (typeof ctx.onDispose === 'function') {
      // Enforce the contract even if the host disposes the plugin without unmounting the route:
      // detach the live controller itself (rAF loop, input listeners, pointer lock, renderer,
      // audio context, ResizeObserver; idempotent), then drop module state.
      ctx.onDispose(() => {
        const g = KX_state.game
        KX_state.game = null
        if (g) { try { g.detach() } catch (e) { /* ignore */ } }
        KX_disposeAudio()
        KX_state.listeners.clear()
        KX_state.boot = null
        KX_state.bootAt = 0
        KX_state.settings = null
        KX_state.pending = null
        KX_state.ctx = null
      })
    }
  }
}
