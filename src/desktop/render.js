/* =============================================================================
 * KovaX — renderer + audio  (src/desktop/render.js)
 * =============================================================================
 * Implements docs/CONTRACTS.md §4 (renderer + audio). This file is concatenated
 * verbatim into desktop/plugin.js after core.js and before app.js, so:
 *   - NO import / export statements (everything shares the bundle scope).
 *   - EVERY top-level identifier is prefixed VR_ (renderer) or VA_ (audio).
 *   - Browser globals (window / AudioContext / canvas) are only touched INSIDE
 *     functions, never at module evaluation time.
 *   - VX_project / VX_aimPoint from core.js are available at call time.
 *
 * Public API (exact names):
 *   VR_create, VR_configure, VR_render, VR_reset, VR_hitmarker, VR_burst,
 *   VR_tracer, VR_dispose,
 *   VA_create, VA_unlock, VA_set, VA_play, VA_latencyMs, VA_dispose.
 *
 * Rendering model (≤ 6 GL draw calls per frame, typically 2–4):
 *   1. background    — fullscreen triangle, procedural arena shader (1 call)
 *   2. targets       — one instanced batch of billboard quads (orb/diamond/dummy)
 *   3. particles     — one instanced batch, additive sparks (≤ 512 instance pool)
 *   4. tracers       — one instanced batch of thin additive streaks (≤ 16 pool)
 *   Overlay Canvas2D — crosshair, tracking beam, hitmarker, HUD text.
 * Everything is procedural: no images, fonts or other external assets.
 *
 * Hot-loop rule: VR_render() performs ZERO intentional array/object/closure
 * allocations. Pools, scratch objects, instance buffers and HUD strings are
 * preallocated in VR_create(); colours are parsed only when their setting
 * string changes, and CSS colour strings are cached as opaque strings combined
 * with ctx.globalAlpha so no string is built per frame.
 * ========================================================================== */

/* -----------------------------------------------------------------------------
 * 1. GAME-CONTENT COLOURS
 * -----------------------------------------------------------------------------
 * NOTE: The colours in this section are GAME-SCENE colours (arena themes,
 * target palettes, cue colours, HUD text over the arena). They are game content
 * and deliberately NOT app chrome. App chrome uses Hermes `--ui-*` tokens in
 * app.js CSS. Do not move these into the UI theme.
 * -------------------------------------------------------------------------- */

/* Arena themes: each defines the procedural background gradient, horizon glow,
 * floor-grid colour, accent (beam/glow/combo) and relative intensities. */
const VR_THEMES = [
  { // midnight — deep navy/black, teal floor grid, violet accent
    name: 'midnight',
    bgTop: [0.020, 0.034, 0.088], bgBottom: [0.006, 0.009, 0.024], horizon: [0.040, 0.092, 0.162],
    grid: [0.130, 0.560, 0.580], accent: [0.490, 0.385, 0.985], gridAmt: 0.40, accAmt: 0.62
  },
  { // slate — neutral charcoal/graphite, blue accent
    name: 'slate',
    bgTop: [0.078, 0.084, 0.098], bgBottom: [0.030, 0.032, 0.040], horizon: [0.122, 0.132, 0.156],
    grid: [0.320, 0.360, 0.430], accent: [0.310, 0.565, 0.985], gridAmt: 0.36, accAmt: 0.44
  },
  { // ember — dark brown-black, orange/amber accent
    name: 'ember',
    bgTop: [0.090, 0.048, 0.026], bgBottom: [0.028, 0.014, 0.008], horizon: [0.205, 0.090, 0.034],
    grid: [0.440, 0.255, 0.130], accent: [0.985, 0.545, 0.165], gridAmt: 0.38, accAmt: 0.56
  },
  { // mint — deep green-black, mint accent
    name: 'mint',
    bgTop: [0.014, 0.076, 0.056], bgBottom: [0.005, 0.022, 0.017], horizon: [0.030, 0.160, 0.115],
    grid: [0.190, 0.500, 0.380], accent: [0.300, 0.925, 0.680], gridAmt: 0.38, accAmt: 0.50
  },
  { // contrast — near-black, strong white grid, yellow accent (high contrast)
    name: 'contrast',
    bgTop: [0.000, 0.000, 0.000], bgBottom: [0.000, 0.000, 0.000], horizon: [0.070, 0.070, 0.070],
    grid: [0.860, 0.860, 0.860], accent: [1.000, 0.860, 0.150], gridAmt: 0.86, accAmt: 0.52
  }
];

/* Target colour palettes (game content). The app resolves settings.paletteId /
 * settings.targetColors from these; the renderer only needs the defaults below
 * as a fallback when settings.targetColors is missing. */
const VR_PALETTES = {
  standard: ['#22d3ee', '#fbbf24', '#fb7185', '#a3e635'],
  deuteranopia: ['#38bdf8', '#fb923c', '#facc15', '#e879f9'],
  protanopia: ['#3b82f6', '#f59e0b', '#e5e7eb', '#d946ef'],
  tritanopia: ['#f87171', '#fb923c', '#f472b6', '#facc15']
};

/* Fallback target + perception-cue colours (settings.targetColors / cueColors
 * normally replace these). Standard palette is the default target fallback. */
const VR_TARGET_DEFAULT = ['#22d3ee', '#fbbf24', '#fb7185', '#a3e635'];
const VR_CUE_DEFAULT = ['#60a5fa', '#fb923c', '#f472b6', '#4ade80'];

/* Default crosshair + hitmarker colours (used only when settings omit them). */
const VR_CH_DEFAULT = '#f5f7fa';
const VR_HM_DEFAULT = '#ffffff';

/* HUD text colours (game-scene text drawn by Canvas2D over the arena). */
const VR_C_TEXT = 'rgb(245,248,252)';
const VR_C_TEXT_DIM = 'rgb(203,213,228)';
const VR_C_DARK = 'rgb(4,8,16)';

/* Overlay fonts — system UI stack only, never an external font. */
const VR_FONT_TIMER = '700 30px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const VR_FONT_SCORE = '600 15px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const VR_FONT_ACC = '700 22px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const VR_FONT_COMBO = '800 26px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const VR_FONT_CUE = '700 18px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const VR_FONT_HINT = '700 19px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const VR_FONT_SMALL = '600 12px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const VR_FONT_MONO = '500 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/* Pool / batch limits (contract §4 / PLAN §6). */
const VR_MAX_TARGETS = 64;
const VR_MAX_PARTICLES = 512;
const VR_MAX_TRACERS = 16;

/* -----------------------------------------------------------------------------
 * 2. GLSL — WebGL2 (GLSL ES 3.00) shaders
 * All geometry is generated from gl_VertexID: the background is a single
 * fullscreen triangle and every billboard is an instanced unit quad, so no
 * static vertex buffers exist at all.
 * -------------------------------------------------------------------------- */

/* Fullscreen triangle from gl_VertexID: (0,0) (2,0) (0,2) in vertex-space →
 * clip-space (-1,-1) (3,-1) (-1,3). */
const VR_BG_VS = `#version 300 es
precision highp float;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

/* Procedural arena: back-wall wash, glowing horizon, perspective floor grid,
 * soft vignette and a tick of dither to avoid 8-bit banding. All colours are
 * theme uniforms; nothing is texture-sampled. */
const VR_BG_FS = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uShake;
uniform vec3 uBgTop;
uniform vec3 uBgBottom;
uniform vec3 uHorizon;
uniform vec3 uGrid;
uniform vec3 uAccent;
uniform float uGridAmt;
uniform float uAccentAmt;

void main() {
  vec2 frag = gl_FragCoord.xy;
  // y is up; p spans [-0.5, 0.5] on the short axis (half-height units)
  vec2 p = (frag - 0.5 * uRes) / uRes.y + uShake;
  float below = -p.y;                       // > 0 on the floor (horizon at y = 0)

  // back wall wash from horizon colour up to the top colour
  vec3 col = mix(uHorizon, uBgTop, smoothstep(0.0, 0.62, p.y));
  // floor fill
  col = mix(col, uBgBottom, smoothstep(0.0, 0.34, below));

  // core glow behind the horizon centre
  vec2 q = vec2(p.x * 0.72, (p.y) * 1.65);
  col += uAccent * exp(-dot(q, q) * 9.0) * (0.30 * uAccentAmt + 0.05);

  // horizon line (soft and thin)
  float hline = exp(-abs(p.y) * 420.0);
  col += mix(uAccent, vec3(1.0), 0.25) * hline * (0.42 * uAccentAmt + 0.10);

  // perspective floor grid with screen-space anti-aliasing; scrolls slowly.
  // Computed for both halves (fb = 0 above the horizon) so fwidth() never sits
  // inside non-uniform control flow; the fade masks the sky side to zero.
  float fb = max(below, 0.0);
  float z = 1.0 / (fb + 0.045);
  float gx = p.x * z * 1.35;
  float gz = z * 1.55 - uTime * 0.055;
  float lx = abs(fract(gx + 0.5) - 0.5) / max(fwidth(gx), 1e-4);
  float lz = abs(fract(gz + 0.5) - 0.5) / max(fwidth(gz), 1e-4);
  float line = 1.0 - clamp(min(lx, lz), 0.0, 1.0);
  float fade = smoothstep(0.0, 0.055, fb) * (1.0 - smoothstep(0.30, 0.52, fb));
  col = mix(col, uGrid, line * fade * uGridAmt);
  // floor sheen just under the horizon and far fade into the horizon glow
  float floorMask = smoothstep(0.0, 0.012, below);
  col += uAccent * exp(-fb * 12.0) * 0.10 * uAccentAmt * floorMask;
  col = mix(col, uHorizon * (0.9 + 0.3 * uAccentAmt), (1.0 - smoothstep(0.0, 0.10, fb)) * 0.35 * floorMask);

  // vignette (aspect-normalised: p.x is in half-height units)
  vec2 vp = p * vec2(1.0 / max(uRes.x / uRes.y, 0.1), 1.0);
  float vig = smoothstep(0.30, 0.80, length(vp * vec2(0.90, 1.05)));
  col *= 1.0 - 0.48 * vig;

  // 1-LSB dither to hide gradient banding
  float n = fract(sin(dot(frag, vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) * (1.0 / 255.0);
  outColor = vec4(max(col, 0.0), 1.0);
}
`;

/* Target billboard vertex shader.
 * Instance layout (stride 12 floats / 48 bytes):
 *   aCenter = (ndcX, ndcY, radiusPx, viewDepth)
 *   aColor  = (r, g, b, flash 0..1)
 *   aShape  = (shape 0 orb / 1 diamond / 2 dummy, hpFrac 0..1, alpha, unused)
 * Quad extents are in units of the target radius r (= t.r), so the fragment
 * shader can evaluate signed-distance shapes in radius units. vU is the
 * fragment's offset from the anchor in units of r.
 * Dummy matches the engine hit zones: head sphere radius 0.56r at the anchor,
 * body sphere radius 0.72r centred 1.18r below the anchor. */
const VR_TGT_VS = `#version 300 es
precision highp float;
layout(location = 1) in vec4 aCenter;
layout(location = 2) in vec4 aColor;
layout(location = 3) in vec4 aShape;
uniform vec2 uRes;      // backstore pixels
uniform vec2 uShake;    // pixels
out vec2 vU;
out vec4 vColor;
out vec3 vShape;
flat out float vRadiusPx;

void main() {
  // 6 vertices = two triangles covering the unit quad:
  //   (0,1,2) = (-1,-1) (1,-1) (-1,1)   (3,4,5) = (-1,1) (1,-1) (1,1)
  int vid = gl_VertexID;
  float x = (vid == 1 || vid == 4 || vid == 5) ? 1.0 : -1.0;
  float y = (vid == 2 || vid == 3 || vid == 5) ? 1.0 : -1.0;
  float shape = aShape.x;
  vec2 ext;
  if (shape > 1.5) {
    // dummy: room for the head above, the body extending 1.18r + 0.72r below, and glow
    ext = vec2(1.25, y > 0.0 ? 1.15 : 2.50);
  } else {
    ext = vec2(1.55, 1.55);  // orb / diamond + glow halo
  }
  vec2 u = vec2(x, y) * ext;
  vec2 ndc = aCenter.xy + (u * aCenter.z + uShake) * (2.0 / uRes);
  gl_Position = vec4(ndc, 0.0, 1.0);
  vU = u;
  vColor = aColor;
  vShape = aShape.xyz;
  vRadiusPx = aCenter.z;
}
`;

/* Target fragment shader: signed-distance shapes with shader AA, prismatic
 * glow halo, optional 1–2px light rim (targetOutline), white hit flash and
 * body-damage dimming for dummies. Output is premultiplied alpha, composited
 * with blendFunc(ONE, ONE_MINUS_SRC_ALPHA) far-to-near. */
const VR_TGT_FS = `#version 300 es
precision highp float;
in vec2 vU;
in vec4 vColor;
in vec3 vShape;
flat in float vRadiusPx;
uniform vec3 uAccent;
uniform float uGlow;      // settings.targetGlow 0..1
uniform float uOutline;   // settings.targetOutline 0/1
out vec4 outColor;

void main() {
  float shape = vShape.x;
  float hpFrac = clamp(vShape.y, 0.0, 1.0);
  float alpha = clamp(vShape.z, 0.0, 1.0);
  float sd;
  float headMask;
  if (shape > 1.5) {
    float dHead = length(vU) - 0.56;                       // head sphere (anchor)
    float dBody = length(vU - vec2(0.0, -1.18)) - 0.72;    // body sphere below anchor
    sd = min(dHead, dBody);
    headMask = step(dHead, dBody);
  } else if (shape > 0.5) {
    sd = (abs(vU.x) + abs(vU.y) - 1.0) * 0.70710678;       // diamond, corners at +-1r
    headMask = 1.0;
  } else {
    sd = length(vU) - 1.0;                                 // orb, radius r
    headMask = 1.0;
  }
  // AA half-width in radius units for a ~1px transition
  float aa = 0.6 / max(vRadiusPx, 0.6);
  float fillRaw = 1.0 - smoothstep(-aa, aa, sd);
  float fill = fillRaw * alpha;
  // light rim sitting just outside the fill edge
  float ow = uOutline * clamp(2.2 / max(vRadiusPx, 1.0), 0.035, 0.14);
  float fillOut = 1.0 - smoothstep(-aa, aa, sd - ow);
  float rim = clamp(fillOut - fillRaw, 0.0, 1.0) * alpha;
  // glow halo outside the shape (decays to ~0 well before the quad edge)
  float glow = exp(-max(sd, 0.0) * 7.0) * (1.0 - fillRaw) * uGlow * 0.9 * alpha;

  vec3 base = vColor.rgb;
  vec3 fillBase = mix(base * 0.80, base, headMask);           // body slightly darker than head
  fillBase = mix(fillBase * 0.52, fillBase, hpFrac);           // body dims as its hp drops
  vec3 fillCol = mix(fillBase, vec3(1.0), clamp(vColor.a * 1.3, 0.0, 0.82));
  vec3 rimCol = mix(fillCol, vec3(1.0), 0.6);
  vec3 glowCol = base + uAccent * 0.12;

  // premultiplied "over" stacking: glow (bottom) <- rim <- body
  vec4 o = vec4(glowCol * glow, glow);
  vec4 rl = vec4(rimCol * rim, rim);
  o = rl + o * (1.0 - rim);
  vec4 body = vec4(fillCol * fill, fill);
  o = body + o * (1.0 - fill);
  if (o.a < 0.004) discard;
  outColor = o;
}
`;

/* Particle billboard vertex shader (additive sparks).
 * Instance layout (stride 8 floats / 32 bytes):
 *   aCenter = (ndcX, ndcY, radiusPx, alpha)
 *   aColor  = (r, g, b, softness unused) */
const VR_PART_VS = `#version 300 es
precision highp float;
layout(location = 1) in vec4 aCenter;
layout(location = 2) in vec4 aColor;
uniform vec2 uRes;
out vec2 vLocal;      // pixel offset from the particle centre
out vec4 vColor;
flat out float vSize;
void main() {
  // unit quad, two triangles: (0,1,2) = (-1,-1)(1,-1)(-1,1), (3,4,5) = (-1,1)(1,-1)(1,1)
  int vid = gl_VertexID;
  float x = (vid == 1 || vid == 4 || vid == 5) ? 1.0 : -1.0;
  float y = (vid == 2 || vid == 3 || vid == 5) ? 1.0 : -1.0;
  vec2 local = vec2(x, y) * aCenter.z;
  vec2 ndc = aCenter.xy + local * (2.0 / uRes);
  gl_Position = vec4(ndc, 0.0, 1.0);
  vLocal = local;
  vColor = vec4(aColor.rgb, aCenter.w);
  vSize = aCenter.z;
}
`;

/* Soft additive spark: quadratic falloff + hot white core. */
const VR_PART_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec4 vColor;
flat in float vSize;
out vec4 outColor;
void main() {
  float d = length(vLocal) / max(vSize, 0.001);
  if (d >= 1.0) discard;
  float t = 1.0 - d;
  float soft = t * t;
  float hot = soft * soft * soft;
  float a = (soft * 0.72 + hot * 0.55) * vColor.a;
  vec3 c = vColor.rgb * a + vec3(1.0) * hot * 0.35 * vColor.a;
  outColor = vec4(c, a);
}
`;

/* Tracer streak vertex shader: a thin additive quad from the near aim point
 * to the struck target, built in pixel space then mapped back to clip space.
 * Instance layout (stride 12 floats / 48 bytes):
 *   aP0    = (ndcX0, ndcY0, halfWidthPx, unused)
 *   aP1    = (ndcX1, ndcY1, alpha, unused)
 *   aColor = (r, g, b, unused) */
const VR_TRACER_VS = `#version 300 es
precision highp float;
layout(location = 1) in vec4 aP0;
layout(location = 2) in vec4 aP1;
layout(location = 3) in vec4 aColor;
uniform vec2 uRes;
out vec4 vColor;
out float vSide;
void main() {
  // streak quad: (0,1,2) = (0,-1)(1,-1)(0,1), (3,4,5) = (0,1)(1,-1)(1,1)
  int vid = gl_VertexID;
  float along = (vid == 1 || vid == 4 || vid == 5) ? 1.0 : 0.0;
  float side = (vid == 2 || vid == 3 || vid == 5) ? 1.0 : -1.0;
  vec2 p0 = (aP0.xy * 0.5 + 0.5) * uRes;
  vec2 p1 = (aP1.xy * 0.5 + 0.5) * uRes;
  vec2 d = p1 - p0;
  float len = length(d);
  vec2 dir = len > 0.0001 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 pos = mix(p0, p1, along) + nrm * side * aP0.z;
  gl_Position = vec4((pos / uRes) * 2.0 - 1.0, 0.0, 1.0);
  vColor = vec4(aColor.rgb, aP1.z);
  vSide = side;
}
`;

const VR_TRACER_FS = `#version 300 es
precision highp float;
in vec4 vColor;
in float vSide;
out vec4 outColor;
void main() {
  float e = clamp(1.0 - abs(vSide), 0.0, 1.0);
  float a = e * e * vColor.a;
  outColor = vec4(vColor.rgb * a, a);
}
`;

/* -----------------------------------------------------------------------------
 * 3. Small allocation-free helpers
 * -------------------------------------------------------------------------- */

function VR_clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }

/* Number setting with clamp + fallback (NaN / non-number → dflt). */
function VR_num(v, lo, hi, dflt) {
  return (typeof v === 'number' && v === v) ? (v < lo ? lo : (v > hi ? hi : v)) : dflt;
}

/* Tiny deterministic LCG for cosmetic particles / shake (no Math.random in the
 * render loop; keeps frames reproducible for harnesses). */
function VR_rand(r) {
  r.rng = (Math.imul(r.rng, 1664525) + 1013904223) >>> 0;
  return r.rng / 4294967296;
}

function VR_nibble(code) {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 97 && code <= 102) return code - 87;
  if (code >= 65 && code <= 70) return code - 55;
  return -1;
}

/* Writes r,g,b (0..1) into out[base..base+2]. Accepts #rgb, #rrggbb,
 * rgb(r,g,b) and rgba(r,g,b,a). Allocation-free (charCodeAt only). */
function VR_parseColor(str, out, base) {
  if (typeof str !== 'string') return false;
  const n = str.length;
  if (n < 4) return false;
  if (str.charCodeAt(0) === 35) { // '#'
    if (n === 4) {
      const a1 = VR_nibble(str.charCodeAt(1)), b1 = VR_nibble(str.charCodeAt(2)), c1 = VR_nibble(str.charCodeAt(3));
      if (a1 < 0 || b1 < 0 || c1 < 0) return false;
      out[base] = a1 * 17 / 255; out[base + 1] = b1 * 17 / 255; out[base + 2] = c1 * 17 / 255;
      return true;
    }
    if (n === 7) {
      const a1 = VR_nibble(str.charCodeAt(1)), a2 = VR_nibble(str.charCodeAt(2));
      const b1 = VR_nibble(str.charCodeAt(3)), b2 = VR_nibble(str.charCodeAt(4));
      const c1 = VR_nibble(str.charCodeAt(5)), c2 = VR_nibble(str.charCodeAt(6));
      if (a1 < 0 || a2 < 0 || b1 < 0 || b2 < 0 || c1 < 0 || c2 < 0) return false;
      out[base] = (a1 * 16 + a2) / 255; out[base + 1] = (b1 * 16 + b2) / 255; out[base + 2] = (c1 * 16 + c2) / 255;
      return true;
    }
    return false;
  }
  // rgb(...) / rgba(...)
  let i = 0;
  while (i < n && str.charCodeAt(i) !== 40) i++; // '('
  if (i >= n) return false;
  i++;
  let comp = 0;
  while (comp < 3 && i < n) {
    while (i < n) {
      const cc = str.charCodeAt(i);
      if ((cc >= 48 && cc <= 57) || cc === 45 || cc === 46) break;
      i++;
    }
    if (i >= n) return false;
    let neg = false;
    if (str.charCodeAt(i) === 45) { neg = true; i++; }
    let v = 0, dec = false, dv = 0.1;
    while (i < n) {
      const cc = str.charCodeAt(i);
      if (cc >= 48 && cc <= 57) {
        if (dec) { v += (cc - 48) * dv; dv *= 0.1; } else { v = v * 10 + (cc - 48); }
        i++;
      } else if (cc === 46 && !dec) { dec = true; i++; } else break;
    }
    if (neg) v = -v;
    if (v < 0) v = 0; else if (v > 255) v = 255;
    out[base + comp] = v / 255;
    comp++;
    i++;
  }
  return comp === 3;
}

/* Opaque CSS colour string from 0..1 floats. Only called when a setting
 * colour changes (never per frame); per-frame alpha uses ctx.globalAlpha. */
function VR_rgbCss(rr, gg, bb) {
  const r8 = (VR_clamp(rr, 0, 1) * 255 + 0.5) | 0;
  const g8 = (VR_clamp(gg, 0, 1) * 255 + 0.5) | 0;
  const b8 = (VR_clamp(bb, 0, 1) * 255 + 0.5) | 0;
  return 'rgb(' + r8 + ',' + g8 + ',' + b8 + ')';
}

/* Copies a theme's float colours/intensities into r.tm and builds cached
 * overlay accent CSS strings. Unknown theme names fall back to midnight. */
function VR_applyTheme(r, name) {
  let pick = 0;
  for (let i = 0; i < VR_THEMES.length; i++) {
    if (VR_THEMES[i].name === name) { pick = i; break; }
  }
  const t = VR_THEMES[pick];
  const tm = r.tm;
  r.themeName = t.name;
  r.themeIdx = pick;
  tm.topR = t.bgTop[0]; tm.topG = t.bgTop[1]; tm.topB = t.bgTop[2];
  tm.botR = t.bgBottom[0]; tm.botG = t.bgBottom[1]; tm.botB = t.bgBottom[2];
  tm.horR = t.horizon[0]; tm.horG = t.horizon[1]; tm.horB = t.horizon[2];
  tm.gridR = t.grid[0]; tm.gridG = t.grid[1]; tm.gridB = t.grid[2];
  tm.accR = t.accent[0]; tm.accG = t.accent[1]; tm.accB = t.accent[2];
  tm.gridAmt = t.gridAmt;
  tm.accAmt = t.accAmt;
  r.accCss = VR_rgbCss(t.accent[0], t.accent[1], t.accent[2]);
  r.accLightCss = VR_rgbCss(t.accent[0] * 0.45 + 0.55, t.accent[1] * 0.45 + 0.55, t.accent[2] * 0.45 + 0.55);
}

/* Reads the app-owned settings object into flat renderer fields. Runs every
 * frame but is allocation-free: colour strings are only re-parsed when the
 * string value actually changes; everything else is a primitive read/clamp. */
function VR_syncSettings(r, s) {
  if (!s || typeof s !== 'object') return;
  // arena theme
  const th = typeof s.arenaTheme === 'string' ? s.arenaTheme : 'midnight';
  if (th !== r.themeName) VR_applyTheme(r, th);
  // target palette (4 colours)
  const tc = s.targetColors;
  if (tc && tc.length) {
    for (let i = 0; i < 4; i++) {
      const v = tc[i];
      if (typeof v === 'string' && v !== r.tHex[i]) {
        r.tHex[i] = v;
        VR_parseColor(v, r.tRgb, i * 3);
      }
    }
  }
  // perception cue palette (4 colours + cached CSS swatches)
  const cc = s.cueColors;
  if (cc && cc.length) {
    for (let i = 0; i < 4; i++) {
      const v = cc[i];
      if (typeof v === 'string' && v !== r.cHex[i]) {
        r.cHex[i] = v;
        VR_parseColor(v, r.cRgb, i * 3);
        r.cueCss[i] = VR_rgbCss(r.cRgb[i * 3], r.cRgb[i * 3 + 1], r.cRgb[i * 3 + 2]);
      }
    }
  }
  r.tgtGlow = VR_num(s.targetGlow, 0, 1, 0.25);
  r.tgtOutline = s.targetOutline !== false;
  r.particlesOn = s.particles !== false;
  r.lowMotion = s.reducedMotion === true;
  r.shakeOn = s.shake !== false && !r.lowMotion;
  // HUD visibility flags
  r.showHud = s.showHud !== false;
  r.showTimer = s.showTimer !== false;
  r.showScore = s.showScore !== false;
  r.showAccuracy = s.showAccuracy !== false;
  r.showCombo = s.showCombo !== false;
  r.showFps = s.showFps === true;
  r.showPerf = s.showPerf === true;
  // crosshair
  const c = s.crosshair;
  if (c && typeof c === 'object') {
    const ch = r.ch;
    const sty = typeof c.style === 'string' ? c.style : 'cross';
    if (sty !== r.chStyleName) {
      r.chStyleName = sty;
      ch.style = sty === 'dot' ? 1 : sty === 'circle' ? 2 : sty === 't' ? 3 : sty === 'hybrid' ? 4 : 0;
    }
    if (typeof c.color === 'string' && c.color !== r.chColorHex) {
      r.chColorHex = c.color;
      VR_parseColor(c.color, r.col3, 0);
      r.cCss = VR_rgbCss(r.col3[0], r.col3[1], r.col3[2]);
    }
    ch.size = VR_num(c.size, 2, 30, 8);
    ch.thickness = VR_num(c.thickness, 1, 6, 2);
    ch.gap = VR_num(c.gap, 0, 20, 4);
    ch.dotSize = VR_num(c.dotSize, 1, 6, 2);
    ch.dot = c.dot !== false;
    ch.outline = c.outline !== false;
    ch.opacity = VR_num(c.opacity, 0.1, 1, 1);
    ch.dynamic = c.dynamic !== false;
    ch.hitmarker = c.hitmarker !== false;
    if (typeof c.hitmarkerColor === 'string' && c.hitmarkerColor !== r.hmColorHex) {
      r.hmColorHex = c.hitmarkerColor;
      VR_parseColor(c.hitmarkerColor, r.col3, 0);
      r.hmCss = VR_rgbCss(r.col3[0], r.col3[1], r.col3[2]);
    }
  }
}

/* -----------------------------------------------------------------------------
 * 4. WebGL setup helpers (called only from VR_create)
 * -------------------------------------------------------------------------- */

function VR_compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  if (!sh) throw new Error('KovaX renderer: could not create a shader object.');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    let log = '';
    try { log = gl.getShaderInfoLog(sh) || ''; } catch (e) { log = ''; }
    gl.deleteShader(sh);
    throw new Error('KovaX renderer: shader compile failed: ' + log);
  }
  return sh;
}

function VR_linkProgram(gl, vsSrc, fsSrc) {
  const vs = VR_compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = VR_compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) { gl.deleteShader(vs); gl.deleteShader(fs); throw new Error('KovaX renderer: could not create a program object.'); }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  const ok = gl.getProgramParameter(prog, gl.LINK_STATUS);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!ok) {
    let log = '';
    try { log = gl.getProgramInfoLog(prog) || ''; } catch (e) { log = ''; }
    gl.deleteProgram(prog);
    throw new Error('KovaX renderer: program link failed: ' + log);
  }
  return prog;
}

function VR_uloc(gl, prog, name) {
  try { return gl.getUniformLocation(prog, name); } catch (e) { return null; }
}

/* Creates a VAO with one instanced vec4-attribute buffer. locs/offsets are
 * create-time arrays only (never touched from VR_render). */
function VR_makeInstancedVao(gl, buffer, byteSize, stride, locs, offsets) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, byteSize, gl.DYNAMIC_DRAW);
  for (let i = 0; i < locs.length; i++) {
    gl.enableVertexAttribArray(locs[i]);
    gl.vertexAttribPointer(locs[i], 4, gl.FLOAT, false, stride, offsets[i]);
    gl.vertexAttribDivisor(locs[i], 1);
  }
  gl.bindVertexArray(null);
  return vao;
}

/* -----------------------------------------------------------------------------
 * 5. Overlay drawing helpers (Canvas2D, coordinates in CSS px)
 * -------------------------------------------------------------------------- */

/* Rounded rectangle path (avoids relying on ctx.roundRect). */
function VR_roundRect(o, x, y, w, h, rad) {
  let rr = rad;
  const m = (w < h ? w : h) * 0.5;
  if (rr > m) rr = m;
  if (rr < 0) rr = 0;
  o.beginPath();
  o.moveTo(x + rr, y);
  o.lineTo(x + w - rr, y);
  o.arcTo(x + w, y, x + w, y + rr, rr);
  o.lineTo(x + w, y + h - rr);
  o.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  o.lineTo(x + rr, y + h);
  o.arcTo(x, y + h, x, y + h - rr, rr);
  o.lineTo(x, y + rr);
  o.arcTo(x, y, x + rr, y, rr);
  o.closePath();
}

/* Draws crosshair geometry for one pass (outline pass uses grow > 0).
 * Styles: 0 cross, 1 dot, 2 circle, 3 t, 4 hybrid.
 *   cross / t / hybrid arms: length `size` px from `gap` px out of centre.
 *   circle radius: `size`; hybrid circle: `gap + size` (arms end on the ring).
 *   centre dot radius: max(dotSize * 0.55, 0.9) px (dot style: larger).
 * The caller sets strokeStyle / fillStyle / globalAlpha before calling. */
function VR_chDraw(o, cx, cy, style, size, gap, t, dotOn, dotSize, grow) {
  const two = 6.283185307179586;
  const lw = t + grow * 2;
  const gin = gap - grow;
  const inn = gin > 0 ? gin : 0;
  const out = gap + size + grow;
  if (style === 0 || style === 3 || style === 4) {
    o.lineWidth = lw;
    o.beginPath();
    o.moveTo(cx - out, cy); o.lineTo(cx - inn, cy);
    o.moveTo(cx + inn, cy); o.lineTo(cx + out, cy);
    if (style !== 3) { o.moveTo(cx, cy - out); o.lineTo(cx, cy - inn); }
    o.moveTo(cx, cy + inn); o.lineTo(cx, cy + out);
    o.stroke();
  }
  if (style === 2 || style === 4) {
    const R = (style === 2 ? size : gap + size);
    if (R > 0.25) {
      o.lineWidth = lw;
      o.beginPath();
      o.arc(cx, cy, R + grow * 0.5, 0, two);
      o.stroke();
    }
  }
  if (dotOn || style === 1) {
    let dr;
    if (style === 1) { dr = dotSize * 0.9; if (size * 0.4 > dr) dr = size * 0.4; if (dr < 1) dr = 1; }
    else { dr = dotSize * 0.55; if (dr < 0.9) dr = 0.9; }
    o.beginPath();
    o.arc(cx, cy, dr + grow, 0, two);
    o.fill();
  }
}

/* Hitmarker pulse: four diagonal ticks around the crosshair that expand and
 * fade out over r.hmDur ms. kind 0 hit (small), 1 kill (medium, cool white),
 * 2 headshot (larger, gold). */
function VR_drawHitmarker(r, o, cx, cy) {
  const dur = r.hmDur > 0 ? r.hmDur : 180;
  let e = 1 - r.hmT / dur;
  if (e < 0) e = 0; else if (e > 1) e = 1;
  const fade = 1 - e;
  const kind = r.hmKind;
  const big = kind === 2 ? 1.25 : 1;
  const inner = 4 + 5 * e * big;
  let arm = kind === 2 ? 9 : (kind === 1 ? 7 : 5);
  arm *= (1 - 0.25 * e);
  const lw = kind === 2 ? 2.8 : (kind === 1 ? 2.4 : 2);
  const out = inner + arm;
  o.lineCap = 'butt';
  o.beginPath();
  o.moveTo(cx - out, cy - out); o.lineTo(cx - inner, cy - inner);
  o.moveTo(cx + inner, cy + inner); o.lineTo(cx + out, cy + out);
  o.moveTo(cx + inner, cy - inner); o.lineTo(cx + out, cy - out);
  o.moveTo(cx - out, cy + out); o.lineTo(cx - inner, cy + inner);
  // dark underlay for contrast on bright themes/targets
  o.strokeStyle = 'rgb(0,0,0)';
  o.globalAlpha = 0.6 * fade;
  o.lineWidth = lw + 2;
  o.stroke();
  // coloured ticks
  o.strokeStyle = kind === 2 ? r.hmGoldCss : r.hmCss;
  o.globalAlpha = fade * fade * 0.95 + 0.05 * fade;
  o.lineWidth = lw;
  o.stroke();
  o.globalAlpha = 1;
  r.stats.overlayOps += 2;
}

/* HUD text. Uses the app-built strings in frame.hud; only drawn while
 * live.phase === 'running' and settings.showHud is on. Layout:
 *   top-left      timer (large) + accent bar + score
 *   top-centre    perception cue swatch + text, combo (when > 1)
 *   top-right     accuracy, optional FPS line beneath
 *   low centre    phaseHint pill (reflex waiting etc.)
 *   bottom-left   perf diagnostic panel (hud.rawText + hud.perfText)
 * Text widths for centred strings are cached keyed by string value so a steady
 * frame does not call measureText. */
function VR_drawHud(r, f, o, live) {
  if (!f) return;
  const hud = f.hud;
  if (!hud || typeof hud !== 'object' || !live || live.phase !== 'running') return;
  const W = r.cssW, H = r.cssH, st = r.stats;
  const pad = Math.max(10, Math.min(24, Math.min(W, H) * 0.028));
  const kind = typeof f.kind === 'string' ? f.kind : '';
  const m = r.m;
  let cueVis = false;

  // ---- top-left: timer, accent bar, score
  let timerOn = false;
  if (r.showTimer && typeof hud.timeText === 'string' && hud.timeText.length) {
    o.textAlign = 'left'; o.textBaseline = 'top';
    o.font = VR_FONT_TIMER; o.fillStyle = VR_C_TEXT; o.globalAlpha = 1;
    o.fillText(hud.timeText, pad, pad);
    st.overlayOps++;
    timerOn = true;
  }
  if (r.showScore && typeof hud.scoreText === 'string' && hud.scoreText.length) {
    const sy = timerOn ? pad + 45 : pad;
    if (timerOn) {
      o.fillStyle = r.accCss; o.globalAlpha = 1;
      o.fillRect(pad, pad + 38, 26, 2.5);
      st.overlayOps++;
    }
    o.textAlign = 'left'; o.textBaseline = 'top';
    o.font = VR_FONT_SCORE; o.fillStyle = VR_C_TEXT_DIM; o.globalAlpha = 1;
    o.fillText(hud.scoreText, pad, sy);
    st.overlayOps++;
  }

  // ---- top-right: accuracy, optional FPS
  let rightY = pad;
  if (r.showAccuracy && typeof hud.accuracyText === 'string' && hud.accuracyText.length) {
    o.textAlign = 'right'; o.textBaseline = 'top';
    o.font = VR_FONT_ACC; o.fillStyle = VR_C_TEXT; o.globalAlpha = 1;
    o.fillText(hud.accuracyText, W - pad, pad + 2);
    st.overlayOps++;
    rightY = pad + 32;
  }
  if (r.showFps && typeof hud.fpsText === 'string' && hud.fpsText.length) {
    o.textAlign = 'right'; o.textBaseline = 'top';
    o.font = VR_FONT_SMALL; o.fillStyle = VR_C_TEXT_DIM; o.globalAlpha = 0.85;
    o.fillText(hud.fpsText, W - pad, rightY);
    st.overlayOps++;
    o.globalAlpha = 1;
  }

  // ---- top-centre: perception cue swatch + text
  const cueText = hud.cueText;
  if (kind === 'perception' && typeof cueText === 'string' && cueText.length) {
    cueVis = true;
    if (m.cueStr !== cueText) {
      o.font = VR_FONT_CUE;
      m.cueW = o.measureText(cueText).width;
      m.cueStr = cueText;
    }
    const ci = typeof live.cueIdx === 'number' ? (live.cueIdx | 0) : -1;
    const hasSw = (ci >= 0 && ci < 4) ? 28 : 0;
    let x0 = (W - (hasSw + m.cueW)) * 0.5;
    if (x0 < pad) x0 = pad;
    if (hasSw) {
      const sx = x0, sy = pad + 1, ss = 20;
      VR_roundRect(o, sx - 2, sy - 2, ss + 4, ss + 4, 7);
      o.fillStyle = VR_C_DARK; o.globalAlpha = 0.55; o.fill();
      st.overlayOps++;
      VR_roundRect(o, sx, sy, ss, ss, 5);
      o.fillStyle = r.cueCss[ci]; o.globalAlpha = 1; o.fill();
      st.overlayOps++;
      o.strokeStyle = VR_C_TEXT; o.globalAlpha = 0.9; o.lineWidth = 1.5; o.stroke();
      st.overlayOps++;
    }
    o.font = VR_FONT_CUE; o.textAlign = 'left'; o.textBaseline = 'middle';
    o.fillStyle = 'rgb(0,0,0)'; o.globalAlpha = 0.55;
    o.fillText(cueText, x0 + hasSw + 1, pad + 12.5);
    st.overlayOps++;
    o.fillStyle = VR_C_TEXT; o.globalAlpha = 1;
    o.fillText(cueText, x0 + hasSw, pad + 12);
    st.overlayOps++;
    o.textBaseline = 'top';
  }

  // ---- top-centre: combo (only when the streak is > 1)
  if (r.showCombo && typeof live.combo === 'number' && live.combo > 1 &&
      typeof hud.comboText === 'string' && hud.comboText.length) {
    const y = cueVis ? pad + 34 : pad + 2;
    o.font = VR_FONT_COMBO; o.textAlign = 'center'; o.textBaseline = 'top';
    o.fillStyle = 'rgb(0,0,0)'; o.globalAlpha = 0.5;
    o.fillText(hud.comboText, W * 0.5 + 1, y + 2);
    st.overlayOps++;
    o.fillStyle = r.accLightCss; o.globalAlpha = 1;
    o.fillText(hud.comboText, W * 0.5, y);
    st.overlayOps++;
  }

  // ---- low centre: phase hint pill (e.g. reflex "wait for the target")
  const hint = hud.phaseHint;
  if (typeof hint === 'string' && hint.length) {
    if (m.hintStr !== hint) {
      o.font = VR_FONT_HINT;
      m.hintW = o.measureText(hint).width;
      m.hintStr = hint;
    }
    if (m.hintW < W - pad * 2) {
      const by = H * 0.70;
      VR_roundRect(o, (W - m.hintW) * 0.5 - 18, by, m.hintW + 36, 34, 17);
      o.fillStyle = VR_C_DARK; o.globalAlpha = 0.62; o.fill();
      st.overlayOps++;
      o.strokeStyle = r.accCss; o.globalAlpha = 0.55; o.lineWidth = 1; o.stroke();
      st.overlayOps++;
      o.font = VR_FONT_HINT; o.fillStyle = VR_C_TEXT; o.globalAlpha = 1;
      o.textAlign = 'center'; o.textBaseline = 'middle';
      o.fillText(hint, W * 0.5, by + 17.5);
      st.overlayOps++;
      o.textAlign = 'left'; o.textBaseline = 'top';
    }
  }

  // ---- bottom-left: perf diagnostics panel (rawText above perfText)
  if (r.showPerf) {
    const pt = (typeof hud.perfText === 'string' && hud.perfText.length) ? hud.perfText : '';
    const rt = (typeof hud.rawText === 'string' && hud.rawText.length) ? hud.rawText : '';
    if (pt || rt) {
      if (m.perfStr !== pt) {
        o.font = VR_FONT_MONO;
        m.perfW = pt ? o.measureText(pt).width : 0;
        m.perfStr = pt;
      }
      if (m.rawStr !== rt) {
        o.font = VR_FONT_MONO;
        m.rawW = rt ? o.measureText(rt).width : 0;
        m.rawStr = rt;
      }
      let mw = m.perfW > m.rawW ? m.perfW : m.rawW;
      const maxW = W - pad * 2;
      if (mw > maxW) mw = maxW < 0 ? 0 : maxW;
      const lines = (pt ? 1 : 0) + (rt ? 1 : 0);
      const bh = lines * 16 + 12;
      const bx = pad - 8, by = H - pad - bh;
      VR_roundRect(o, bx, by, mw + 16, bh, 7);
      o.fillStyle = VR_C_DARK; o.globalAlpha = 0.55; o.fill();
      st.overlayOps++;
      o.font = VR_FONT_MONO; o.fillStyle = VR_C_TEXT_DIM; o.globalAlpha = 0.92;
      o.textAlign = 'left'; o.textBaseline = 'top';
      let ty = by + 6;
      if (rt) { o.fillText(rt, pad, ty); st.overlayOps++; ty += 16; }
      if (pt) { o.fillText(pt, pad, ty); st.overlayOps++; }
      o.globalAlpha = 1;
    }
  }
}

/* -----------------------------------------------------------------------------
 * 6. Per-frame GL passes
 * -------------------------------------------------------------------------- */

/* Ages particles, tracers, hitmarker and the shake timer; integrates particle
 * positions. Called once per VR_render with the clamped frame dt. */
function VR_advanceFx(r, dt) {
  if (!(dt > 0)) return;
  const s = dt * 0.001;
  const drag = 1 - 0.9 * s;
  const p = r.p;
  for (let i = 0; i < VR_MAX_PARTICLES; i++) {
    let t = p.ttl[i];
    if (t > 0) {
      t -= dt;
      if (t <= 0) { p.ttl[i] = 0; continue; }
      p.ttl[i] = t;
      p.x[i] += p.vx[i] * s; p.y[i] += p.vy[i] * s; p.z[i] += p.vz[i] * s;
      p.vx[i] *= drag; p.vy[i] *= drag; p.vz[i] *= drag;
    }
  }
  const tr = r.tr;
  for (let i = 0; i < VR_MAX_TRACERS; i++) {
    const t = tr.ttl[i];
    if (t > 0) { const nt = t - dt; tr.ttl[i] = nt > 0 ? nt : 0; }
  }
  if (r.hmT > 0) { r.hmT -= dt; if (r.hmT < 0) r.hmT = 0; }
  if (r.shakeT > 0) { r.shakeT -= dt; if (r.shakeT < 0) r.shakeT = 0; }
}

/* Pass 1 — procedural arena background (fullscreen triangle). */
function VR_passBackground(r, gl) {
  gl.viewport(0, 0, r.pxW, r.pxH);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.SCISSOR_TEST);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(null);
  gl.useProgram(r.bgProg);
  const u = r.uBg, t = r.tm;
  const ch = r.cssH > 0 ? r.cssH : 1;
  gl.uniform2f(u.res, r.pxW, r.pxH);
  gl.uniform1f(u.time, r.timeMs * 0.001);
  gl.uniform2f(u.shake, r.shakeX * 2 / ch, r.shakeY * 2 / ch);
  gl.uniform3f(u.bgTop, t.topR, t.topG, t.topB);
  gl.uniform3f(u.bgBottom, t.botR, t.botG, t.botB);
  gl.uniform3f(u.horizon, t.horR, t.horG, t.horB);
  gl.uniform3f(u.grid, t.gridR, t.gridG, t.gridB);
  gl.uniform3f(u.accent, t.accR, t.accG, t.accB);
  gl.uniform1f(u.gridAmt, t.gridAmt);
  gl.uniform1f(u.accentAmt, t.accAmt);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  r.stats.drawCalls++;
}

/* Pass 2 — all live targets as one instanced billboard batch.
 * CPU side: project each target centre with VX_project (consistent with the
 * engine's FOV/aspect), convert its world radius to pixels, depth-sort
 * far→near into the upload buffer, then one drawArraysInstanced. */
function VR_passTargets(r, gl, f) {
  const view = f ? f.view : null;
  const tg = f ? f.targets : null;
  if (!view || !tg) return;
  const len = tg.length | 0;
  if (len <= 0) return;
  const tanV = (typeof view.tanHalfV === 'number' && view.tanHalfV > 0.05) ? view.tanHalfV : 0.41421356;
  const halfH = r.pxH * 0.5;
  const data = r.tgtData, depths = r.tgtDepth, order = r.tgtOrder, out = r.tgtOut;
  let n = 0;
  for (let i = 0; i < len && n < VR_MAX_TARGETS; i++) {
    const t = tg[i];
    if (!t || !t.alive) continue;
    VX_project(view, t.x, t.y, t.z, r._proj);
    if (!r._proj.visible) continue;
    const z = r._proj.z;
    let rp = (t.r / (z * tanV)) * halfH;
    if (!(rp > 0)) continue;
    if (rp > r.maxRadiusPx) rp = r.maxRadiusPx;
    if (rp < 1) rp = 1;
    let ci = t.colorIdx | 0;
    if (ci < 0 || ci > 3) ci = 0;
    let fl = t.flash;
    if (!(fl > 0)) fl = 0; else if (fl > 1) fl = 1;
    const shp = t.shape === 1 ? 1 : (t.shape === 2 ? 2 : 0);
    let hpF = 1;
    if (shp === 2) {
      const mx = t.maxHp;
      if (typeof mx === 'number' && mx > 0) {
        hpF = t.hp / mx;
        if (!(hpF >= 0)) hpF = 0; else if (hpF > 1) hpF = 1;
      }
    }
    const o = n * 12, c = ci * 3;
    data[o] = r._proj.x; data[o + 1] = r._proj.y; data[o + 2] = rp; data[o + 3] = z;
    data[o + 4] = r.tRgb[c]; data[o + 5] = r.tRgb[c + 1]; data[o + 6] = r.tRgb[c + 2]; data[o + 7] = fl;
    data[o + 8] = shp; data[o + 9] = hpF; data[o + 10] = 1; data[o + 11] = 0;
    depths[n] = z;
    n++;
  }
  if (n === 0) return;
  // insertion sort of indices, farthest (largest z) first → correct over-blend
  for (let i = 0; i < n; i++) order[i] = i;
  for (let i = 1; i < n; i++) {
    const v = order[i];
    const d = depths[v];
    let j = i - 1;
    while (j >= 0 && depths[order[j]] < d) { order[j + 1] = order[j]; j--; }
    order[j + 1] = v;
  }
  for (let i = 0; i < n; i++) {
    const a = order[i] * 12, b = i * 12;
    out[b] = data[a]; out[b + 1] = data[a + 1]; out[b + 2] = data[a + 2]; out[b + 3] = data[a + 3];
    out[b + 4] = data[a + 4]; out[b + 5] = data[a + 5]; out[b + 6] = data[a + 6]; out[b + 7] = data[a + 7];
    out[b + 8] = data[a + 8]; out[b + 9] = data[a + 9]; out[b + 10] = data[a + 10]; out[b + 11] = data[a + 11];
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // premultiplied alpha
  gl.bindVertexArray(r.tgtVao);
  gl.useProgram(r.tgtProg);
  const u = r.uTgt;
  gl.uniform2f(u.res, r.pxW, r.pxH);
  gl.uniform2f(u.shake, r.shakeX * r.ratio, r.shakeY * r.ratio);
  gl.uniform3f(u.accent, r.tm.accR, r.tm.accG, r.tm.accB);
  gl.uniform1f(u.glow, r.tgtGlow);
  gl.uniform1f(u.outline, r.tgtOutline ? 1 : 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, r.tgtBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, out, 0, n * 12);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
  r.stats.drawCalls++;
  r.stats.targetCount = n;
}

/* Pass 3 — additive particle sparks (one instanced draw when any are alive). */
function VR_passParticles(r, gl, f) {
  if (!r.particlesOn) return; // settings.particles off hides already-spawned sparks immediately
  const view = f ? f.view : null;
  if (!view) return;
  const p = r.p;
  const tanV = (typeof view.tanHalfV === 'number' && view.tanHalfV > 0.05) ? view.tanHalfV : 0.41421356;
  const halfH = r.pxH * 0.5;
  const data = r.partData;
  let n = 0;
  for (let i = 0; i < VR_MAX_PARTICLES; i++) {
    const t = p.ttl[i];
    if (!(t > 0)) continue;
    VX_project(view, p.x[i], p.y[i], p.z[i], r._proj);
    if (!r._proj.visible) continue;
    const z = r._proj.z;
    let rp = (p.size[i] / (z * tanV)) * halfH;
    if (!(rp > 0)) continue;
    if (rp < 1) rp = 1; else if (rp > 56) rp = 56;
    const t0 = p.ttl0[i] > 0 ? p.ttl0[i] : 1;
    let a = p.bright[i] * (t / t0);
    if (a > 1) a = 1;
    const o = n * 8;
    data[o] = r._proj.x; data[o + 1] = r._proj.y; data[o + 2] = rp; data[o + 3] = a;
    data[o + 4] = p.r[i]; data[o + 5] = p.g[i]; data[o + 6] = p.b[i]; data[o + 7] = 0;
    n++;
  }
  if (n === 0) return;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE); // additive
  gl.bindVertexArray(r.partVao);
  gl.useProgram(r.partProg);
  gl.uniform2f(r.uPart.res, r.pxW, r.pxH);
  gl.bindBuffer(gl.ARRAY_BUFFER, r.partBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
  r.stats.drawCalls++;
  r.stats.particleCount = n;
}

/* Pass 4 — additive tracer streaks from the near aim point to the struck
 * target (one instanced draw when any are alive). */
function VR_passTracers(r, gl, f) {
  const view = f ? f.view : null;
  if (!view) return;
  if (typeof view.x !== 'number' || typeof view.aimX !== 'number') return;
  const tr = r.tr;
  const data = r.trData;
  let n = 0;
  let sX = 0, sY = 0, startOk = false;
  for (let i = 0; i < VR_MAX_TRACERS; i++) {
    const t = tr.ttl[i];
    if (!(t > 0)) continue;
    if (!startOk) {
      // aim point on the near plane (0.9 units in front of the camera along the aim ray)
      VX_project(view, view.x + view.aimX * 0.9, view.y + view.aimY * 0.9, view.z + view.aimZ * 0.9, r._proj2);
      if (!r._proj2.visible) return; // camera looking away from the tracer start: skip the whole batch
      sX = r._proj2.x; sY = r._proj2.y;
      startOk = true;
    }
    VX_project(view, tr.x[i], tr.y[i], tr.z[i], r._proj);
    if (!r._proj.visible) continue;
    const t0 = tr.ttl0[i] > 0 ? tr.ttl0[i] : 1;
    const fade = t / t0;
    const halfW = 1.3 + 1.5 * fade;
    const a = fade * fade * 0.9;
    const o = n * 12;
    data[o] = sX; data[o + 1] = sY; data[o + 2] = halfW; data[o + 3] = 0;
    data[o + 4] = r._proj.x; data[o + 5] = r._proj.y; data[o + 6] = a; data[o + 7] = 0;
    data[o + 8] = tr.r[i]; data[o + 9] = tr.g[i]; data[o + 10] = tr.b[i]; data[o + 11] = 0;
    n++;
  }
  if (n === 0) return;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE); // additive
  gl.bindVertexArray(r.trVao);
  gl.useProgram(r.trProg);
  gl.uniform2f(r.uTr.res, r.pxW, r.pxH);
  gl.bindBuffer(gl.ARRAY_BUFFER, r.trBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 12);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
  r.stats.drawCalls++;
}

/* Overlay: clear, then (in order) tracking beam → crosshair → hitmarker → HUD.
 * Everything is drawn in CSS pixels via a single setTransform scale. */
function VR_drawOverlay(r, f, dt) {
  const o = r.octx;
  if (!o) return;
  const W = r.cssW, H = r.cssH, st = r.stats;
  const pw = r.oW, ph = r.oH;
  if (!(pw > 0) || !(ph > 0) || !(W > 0) || !(H > 0)) return;
  o.setTransform(1, 0, 0, 1, 0, 0);
  o.clearRect(0, 0, pw, ph);
  const k = pw / W;
  o.setTransform(k, 0, 0, k, 0, 0);
  o.globalCompositeOperation = 'source-over';
  o.globalAlpha = 1;
  o.lineCap = 'butt';
  o.lineJoin = 'miter';
  o.textAlign = 'left';
  o.textBaseline = 'top';

  const view = f ? f.view : null;
  const live = f ? f.live : null;
  const tg = f ? f.targets : null;
  const kind = f && typeof f.kind === 'string' ? f.kind : '';
  const firing = f ? (f.firing === true || (f.firing === undefined && live != null && live.firing === true)) : false;

  // ---- projected aim point (crosshair anchor) ----
  let cx = W * 0.5, cy = H * 0.5;
  let axN = 0, ayN = 0, haveAim = false;
  if (view && typeof view.aimX === 'number') {
    VX_aimPoint(view, 20, r._aim);
    VX_project(view, r._aim.x, r._aim.y, r._aim.z, r._proj);
    if (r._proj.visible) {
      axN = r._proj.x; ayN = r._proj.y;
      cx = (axN * 0.5 + 0.5) * W + r.shakeX;
      cy = (0.5 - ayN * 0.5) * H + r.shakeY;
      haveAim = true;
    }
  }

  // ---- tracking beam (firing && tracking archetype): crosshair → target centre
  const isTrack = kind === 'track_smooth' || kind === 'track_reactive' || kind === 'strafe_track';
  if (haveAim && firing && isTrack && tg && tg.length) {
    const n = tg.length | 0;
    let bx = 0, by = 0, best = 6, found = false;
    for (let i = 0; i < n && i < VR_MAX_TARGETS; i++) {
      const t = tg[i];
      if (!t || !t.alive) continue;
      VX_project(view, t.x, t.y, t.z, r._proj2);
      if (!r._proj2.visible) continue;
      const ddx = r._proj2.x - axN, ddy = r._proj2.y - ayN;
      const d2 = ddx * ddx + ddy * ddy;
      if (d2 < best) { best = d2; bx = r._proj2.x; by = r._proj2.y; found = true; }
    }
    if (found) {
      const tx = (bx * 0.5 + 0.5) * W + r.shakeX;
      const ty = (0.5 - by * 0.5) * H + r.shakeY;
      const pulse = 0.86 + 0.14 * Math.sin(r.timeMs * 0.02);
      o.lineCap = 'round';
      o.strokeStyle = r.accCss;
      o.globalAlpha = 0.12 * pulse; o.lineWidth = 9;
      o.beginPath(); o.moveTo(cx, cy); o.lineTo(tx, ty); o.stroke();
      o.globalAlpha = 0.30 * pulse; o.lineWidth = 3.4;
      o.beginPath(); o.moveTo(cx, cy); o.lineTo(tx, ty); o.stroke();
      o.strokeStyle = r.accLightCss;
      o.globalAlpha = 0.85 * pulse; o.lineWidth = 1.2;
      o.beginPath(); o.moveTo(cx, cy); o.lineTo(tx, ty); o.stroke();
      o.globalAlpha = 1; o.lineCap = 'butt';
      st.overlayOps += 3;
    }
  }

  // ---- crosshair ----
  const ch = r.ch;
  if (haveAim) {
    const tgtGap = ch.gap + ((ch.dynamic && firing) ? 5 : 0);
    if (dt > 0) {
      const f2 = dt >= 45 ? 1 : dt / 45;
      r.gapCur += (tgtGap - r.gapCur) * f2;
    }
    if (!(r.gapCur >= 0)) r.gapCur = ch.gap;
    if (ch.outline) {
      o.globalAlpha = ch.opacity;
      o.strokeStyle = 'rgb(0,0,0)'; o.fillStyle = 'rgb(0,0,0)';
      VR_chDraw(o, cx, cy, ch.style, ch.size, r.gapCur, ch.thickness, ch.dot, ch.dotSize, 1.15);
      st.overlayOps++;
    }
    o.globalAlpha = ch.opacity;
    o.strokeStyle = r.cCss; o.fillStyle = r.cCss;
    VR_chDraw(o, cx, cy, ch.style, ch.size, r.gapCur, ch.thickness, ch.dot, ch.dotSize, 0);
    st.overlayOps++;
    o.globalAlpha = 1;
  }

  // ---- hitmarker ----
  if (r.hmT > 0 && ch.hitmarker && haveAim) VR_drawHitmarker(r, o, cx, cy);

  // ---- HUD ----
  if (r.showHud) VR_drawHud(r, f, o, live);
}

/* -----------------------------------------------------------------------------
 * 7. Public renderer API
 * -------------------------------------------------------------------------- */

/* VR_create(canvas, overlayCanvas) → renderer object.
 * Throws Error with a clear message when WebGL2 is unavailable. */
function VR_create(canvas, overlayCanvas) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new Error('KovaX renderer: a canvas element with getContext() is required.');
  }
  const attrs = {
    alpha: false, antialias: false, depth: false, stencil: false,
    desynchronized: true, powerPreference: 'high-performance'
  };
  let gl = null;
  try { gl = canvas.getContext('webgl2', attrs); } catch (e) { gl = null; }
  if (!gl) {
    throw new Error('KovaX renderer: WebGL2 is not available on this system (the browser could not create a webgl2 context).');
  }

  const r = {
    canvas: canvas,
    overlayCanvas: overlayCanvas || null,
    gl: gl,
    octx: null,
    bgProg: null, tgtProg: null, partProg: null, trProg: null,
    uBg: null, uTgt: null, uPart: null, uTr: null,
    tgtVao: null, tgtBuf: null, partVao: null, partBuf: null, trVao: null, trBuf: null,
    maxDim: 4096, maxRadiusPx: 256,
    cssW: 640, cssH: 360, dpr: 1, scale: 1, pxW: 640, pxH: 360, ratio: 1,
    oW: 0, oH: 0,
    disposed: false,
    timeMs: 0, rng: 0x9e3779b9,
    stats: { drawCalls: 0, targetCount: 0, particleCount: 0, overlayOps: 0, nonEmptyFrames: 0 },
    themeName: '', themeIdx: 0,
    tm: { topR: 0, topG: 0, topB: 0, botR: 0, botG: 0, botB: 0, horR: 0, horG: 0, horB: 0,
          gridR: 0, gridG: 0, gridB: 0, accR: 0, accG: 0, accB: 0, gridAmt: 0, accAmt: 0 },
    accCss: 'rgb(255,255,255)', accLightCss: 'rgb(255,255,255)',
    tRgb: new Float32Array(12), cRgb: new Float32Array(12),
    cueCss: ['rgb(255,255,255)', 'rgb(255,255,255)', 'rgb(255,255,255)', 'rgb(255,255,255)'],
    tHex: ['', '', '', ''], cHex: ['', '', '', ''],
    tgtGlow: 0.25, tgtOutline: true, particlesOn: true, shakeOn: true, lowMotion: false,
    showHud: true, showTimer: true, showScore: true, showAccuracy: true, showCombo: true,
    showFps: false, showPerf: false,
    chStyleName: '', chColorHex: '', hmColorHex: '',
    ch: { style: 0, size: 8, thickness: 2, gap: 4, dotSize: 2, dot: true, outline: true,
          opacity: 1, dynamic: true, hitmarker: true },
    cCss: VR_C_TEXT, hmCss: 'rgb(255,255,255)', hmGoldCss: 'rgb(255,207,77)',
    gapCur: 4,
    hmT: 0, hmDur: 170, hmKind: 0,
    shakeT: 0, shakeDur: 170, shakeAmp: 0, shakeX: 0, shakeY: 0,
    // per-frame scratch (all preallocated; never replaced in VR_render)
    tgtData: new Float32Array(VR_MAX_TARGETS * 12),
    tgtOut: new Float32Array(VR_MAX_TARGETS * 12),
    tgtDepth: new Float32Array(VR_MAX_TARGETS),
    tgtOrder: new Int32Array(VR_MAX_TARGETS),
    partData: new Float32Array(VR_MAX_PARTICLES * 8),
    trData: new Float32Array(VR_MAX_TRACERS * 12),
    p: {
      x: new Float32Array(VR_MAX_PARTICLES), y: new Float32Array(VR_MAX_PARTICLES), z: new Float32Array(VR_MAX_PARTICLES),
      vx: new Float32Array(VR_MAX_PARTICLES), vy: new Float32Array(VR_MAX_PARTICLES), vz: new Float32Array(VR_MAX_PARTICLES),
      ttl: new Float32Array(VR_MAX_PARTICLES), ttl0: new Float32Array(VR_MAX_PARTICLES),
      size: new Float32Array(VR_MAX_PARTICLES), bright: new Float32Array(VR_MAX_PARTICLES),
      r: new Float32Array(VR_MAX_PARTICLES), g: new Float32Array(VR_MAX_PARTICLES), b: new Float32Array(VR_MAX_PARTICLES),
      cursor: 0
    },
    tr: {
      x: new Float32Array(VR_MAX_TRACERS), y: new Float32Array(VR_MAX_TRACERS), z: new Float32Array(VR_MAX_TRACERS),
      ttl: new Float32Array(VR_MAX_TRACERS), ttl0: new Float32Array(VR_MAX_TRACERS),
      r: new Float32Array(VR_MAX_TRACERS), g: new Float32Array(VR_MAX_TRACERS), b: new Float32Array(VR_MAX_TRACERS),
      cursor: 0
    },
    _aim: { x: 0, y: 0, z: 0 },
    _proj: { x: 0, y: 0, z: 0, visible: false },
    _proj2: { x: 0, y: 0, z: 0, visible: false },
    col3: new Float32Array(3),
    m: { cueStr: '', cueW: 0, hintStr: '', hintW: 0, perfStr: '', perfW: 0, rawStr: '', rawW: 0 }
  };

  try {
    // ---- device limits ----
    try {
      const ts = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if (typeof ts === 'number' && ts > 0) r.maxDim = Math.min(4096, ts);
    } catch (eLim) { r.maxDim = 4096; }

    // ---- overlay 2D context (optional: renderer still works without it) ----
    if (r.overlayCanvas && typeof r.overlayCanvas.getContext === 'function') {
      try { r.octx = r.overlayCanvas.getContext('2d', { alpha: true, desynchronized: true }); } catch (e2d) { r.octx = null; }
      if (!r.octx) {
        try { r.octx = r.overlayCanvas.getContext('2d'); } catch (e2d2) { r.octx = null; }
      }
    }

    // ---- programs + uniform locations ----
    r.bgProg = VR_linkProgram(gl, VR_BG_VS, VR_BG_FS);
    r.uBg = {
      res: VR_uloc(gl, r.bgProg, 'uRes'), time: VR_uloc(gl, r.bgProg, 'uTime'), shake: VR_uloc(gl, r.bgProg, 'uShake'),
      bgTop: VR_uloc(gl, r.bgProg, 'uBgTop'), bgBottom: VR_uloc(gl, r.bgProg, 'uBgBottom'),
      horizon: VR_uloc(gl, r.bgProg, 'uHorizon'), grid: VR_uloc(gl, r.bgProg, 'uGrid'), accent: VR_uloc(gl, r.bgProg, 'uAccent'),
      gridAmt: VR_uloc(gl, r.bgProg, 'uGridAmt'), accentAmt: VR_uloc(gl, r.bgProg, 'uAccentAmt')
    };
    r.tgtProg = VR_linkProgram(gl, VR_TGT_VS, VR_TGT_FS);
    r.uTgt = {
      res: VR_uloc(gl, r.tgtProg, 'uRes'), shake: VR_uloc(gl, r.tgtProg, 'uShake'),
      accent: VR_uloc(gl, r.tgtProg, 'uAccent'), glow: VR_uloc(gl, r.tgtProg, 'uGlow'), outline: VR_uloc(gl, r.tgtProg, 'uOutline')
    };
    r.partProg = VR_linkProgram(gl, VR_PART_VS, VR_PART_FS);
    r.uPart = { res: VR_uloc(gl, r.partProg, 'uRes') };
    r.trProg = VR_linkProgram(gl, VR_TRACER_VS, VR_TRACER_FS);
    r.uTr = { res: VR_uloc(gl, r.trProg, 'uRes') };

    // ---- instanced VAOs (no static vertex buffers: gl_VertexID generates the quad) ----
    r.tgtBuf = gl.createBuffer();
    r.tgtVao = VR_makeInstancedVao(gl, r.tgtBuf, VR_MAX_TARGETS * 12 * 4, 48, [1, 2, 3], [0, 16, 32]);
    r.partBuf = gl.createBuffer();
    r.partVao = VR_makeInstancedVao(gl, r.partBuf, VR_MAX_PARTICLES * 8 * 4, 32, [1, 2], [0, 16]);
    r.trBuf = gl.createBuffer();
    r.trVao = VR_makeInstancedVao(gl, r.trBuf, VR_MAX_TRACERS * 12 * 4, 48, [1, 2, 3], [0, 16, 32]);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  } catch (eInit) {
    VR_dispose(r);
    throw eInit;
  }

  // ---- initial canvas geometry (app will refine via VR_configure) ----
  const cw = (typeof canvas.clientWidth === 'number' && canvas.clientWidth > 0) ? canvas.clientWidth : 640;
  const chh = (typeof canvas.clientHeight === 'number' && canvas.clientHeight > 0) ? canvas.clientHeight : 360;
  r.cssW = cw; r.cssH = chh;
  r.pxW = (typeof canvas.width === 'number' && canvas.width > 0) ? Math.min(canvas.width, r.maxDim) : cw;
  r.pxH = (typeof canvas.height === 'number' && canvas.height > 0) ? Math.min(canvas.height, r.maxDim) : chh;
  r.ratio = r.pxW / r.cssW;
  r.maxRadiusPx = Math.max(8, Math.min(r.pxW, r.pxH) * 0.85);
  if (r.octx) {
    r.oW = (typeof r.overlayCanvas.width === 'number' && r.overlayCanvas.width > 0) ? r.overlayCanvas.width : r.pxW;
    r.oH = (typeof r.overlayCanvas.height === 'number' && r.overlayCanvas.height > 0) ? r.overlayCanvas.height : r.pxH;
  }
  gl.viewport(0, 0, r.pxW, r.pxH);

  // ---- default game colours (overridden by settings on the first render) ----
  VR_applyTheme(r, 'midnight');
  for (let i = 0; i < 4; i++) {
    r.tHex[i] = VR_TARGET_DEFAULT[i];
    r.cHex[i] = VR_CUE_DEFAULT[i];
    VR_parseColor(r.tHex[i], r.tRgb, i * 3);
    VR_parseColor(r.cHex[i], r.cRgb, i * 3);
    r.cueCss[i] = VR_rgbCss(r.cRgb[i * 3], r.cRgb[i * 3 + 1], r.cRgb[i * 3 + 2]);
  }
  r.chStyleName = 'cross';
  r.chColorHex = VR_CH_DEFAULT;
  VR_parseColor(VR_CH_DEFAULT, r.col3, 0);
  r.cCss = VR_rgbCss(r.col3[0], r.col3[1], r.col3[2]);
  r.hmColorHex = VR_HM_DEFAULT;
  VR_parseColor(VR_HM_DEFAULT, r.col3, 0);
  r.hmCss = VR_rgbCss(r.col3[0], r.col3[1], r.col3[2]);

  return r;
}

/* VR_configure(r, {width, height, dpr, scale}) — CSS size in px, device pixel
 * ratio and render scale (clamped 0.4..1.0). Resizes both backstores, clamped
 * to 1..min(4096, GPU max), and updates the GL viewport. Does not touch CSS. */
function VR_configure(r, cfg) {
  if (!r || r.disposed) return;
  const c = cfg || {};
  let w = +c.width;
  if (!(w > 0)) w = r.cssW > 0 ? r.cssW : 640;
  let h = +c.height;
  if (!(h > 0)) h = r.cssH > 0 ? r.cssH : 360;
  let dpr = +c.dpr;
  if (!(dpr > 0)) dpr = r.dpr > 0 ? r.dpr : 1;
  dpr = dpr < 0.5 ? 0.5 : (dpr > 4 ? 4 : dpr);
  let sc = +c.scale;
  if (!(sc > 0)) sc = r.scale > 0 ? r.scale : 1;
  sc = sc < 0.4 ? 0.4 : (sc > 1 ? 1 : sc);
  if (w > 8192) w = 8192;
  if (h > 8192) h = 8192;
  r.cssW = w; r.cssH = h; r.dpr = dpr; r.scale = sc;
  const maxD = r.maxDim > 0 ? r.maxDim : 4096;
  let pw = Math.round(w * dpr * sc);
  pw = pw < 1 ? 1 : (pw > maxD ? maxD : pw);
  let ph = Math.round(h * dpr * sc);
  ph = ph < 1 ? 1 : (ph > maxD ? maxD : ph);
  r.pxW = pw; r.pxH = ph; r.ratio = pw / w;
  r.maxRadiusPx = Math.max(8, Math.min(pw, ph) * 0.85);
  const cv = r.canvas;
  if (cv.width !== pw) cv.width = pw;
  if (cv.height !== ph) cv.height = ph;
  const ov = r.overlayCanvas;
  if (ov) {
    if (ov.width !== pw) ov.width = pw;
    if (ov.height !== ph) ov.height = ph;
  }
  r.oW = r.octx ? pw : 0;
  r.oH = r.octx ? ph : 0;
  r.gl.viewport(0, 0, pw, ph);
}

/* VR_render(r, frame) — draws one frame. Tolerates a missing/partial frame
 * (background only). Updates r.stats every call. */
function VR_render(r, frame) {
  if (!r || r.disposed) return;
  const st = r.stats;
  st.drawCalls = 0;
  st.targetCount = 0;
  st.particleCount = 0;
  st.overlayOps = 0;

  const f = (frame && typeof frame === 'object') ? frame : null;
  VR_syncSettings(r, f ? f.settings : null);

  let dt = 0;
  if (f && typeof f.dtMs === 'number' && f.dtMs > 0) dt = f.dtMs > 100 ? 100 : f.dtMs;
  r.timeMs += dt;
  if (dt > 0) VR_advanceFx(r, dt);

  // deterministic shake offset (CSS px): decays over shakeDur, only when allowed
  let sx = 0, sy = 0;
  if (r.shakeT > 0 && r.shakeOn) {
    const kk = r.shakeDur > 0 ? r.shakeT / r.shakeDur : 0;
    const env = kk * kk * r.shakeAmp;
    sx = (VR_rand(r) * 2 - 1) * env;
    sy = (VR_rand(r) * 2 - 1) * env;
  }
  r.shakeX = sx; r.shakeY = sy;

  const gl = r.gl;
  if (gl) {
    VR_passBackground(r, gl);
    VR_passTargets(r, gl, f);
    VR_passParticles(r, gl, f);
    VR_passTracers(r, gl, f);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
  if (r.octx) VR_drawOverlay(r, f, dt);

  if (st.drawCalls > 1) st.nonEmptyFrames++;
}

/* VR_reset(r) — clears particles, tracers, hitmarker, beam/gap bloom and shake
 * between runs. Settings and palette caches are untouched. */
function VR_reset(r) {
  if (!r) return;
  const p = r.p;
  for (let i = 0; i < VR_MAX_PARTICLES; i++) p.ttl[i] = 0;
  p.cursor = 0;
  const tr = r.tr;
  for (let i = 0; i < VR_MAX_TRACERS; i++) tr.ttl[i] = 0;
  tr.cursor = 0;
  r.hmT = 0; r.hmKind = 0; r.hmDur = 170;
  r.shakeT = 0; r.shakeAmp = 0; r.shakeX = 0; r.shakeY = 0;
  r.gapCur = r.ch.gap;
}

/* VR_hitmarker(r, kind) — kind 0 hit, 1 kill, 2 headshot. Starts the pulse;
 * kill/headshot also request a short deterministic screen-shake kick. */
function VR_hitmarker(r, kind) {
  if (!r || r.disposed) return;
  const k = kind === 2 ? 2 : (kind === 1 ? 1 : 0);
  r.hmKind = k;
  r.hmDur = k === 2 ? 300 : (k === 1 ? 210 : 170);
  r.hmT = r.hmDur;
  if (k >= 1) {
    r.shakeDur = 170;
    r.shakeT = 170;
    r.shakeAmp = k === 2 ? 7 : 4.5; // CSS px peak
  }
}

/* VR_burst(r, x, y, z, colorIdx, kind) — spawns world-space sparks at a hit
 * point. kind 0 hit (small), 1 kill (big + core flash), 2 expire (dim, rising).
 * Slots are reused through a ring cursor; the pool never grows past 512. */
function VR_burst(r, x, y, z, colorIdx, kind) {
  if (!r || r.disposed || !r.particlesOn) return;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number') return;
  if (x !== x || y !== y || z !== z) return;
  const k = kind === 1 ? 1 : (kind === 2 ? 2 : 0);
  let ci = colorIdx | 0;
  if (ci < 0 || ci > 3) ci = 0;
  const cr = r.tRgb[ci * 3], cg = r.tRgb[ci * 3 + 1], cb = r.tRgb[ci * 3 + 2];
  let count = k === 1 ? 26 : (k === 2 ? 9 : 12);
  if (r.lowMotion) count = (count >> 1) + 2;
  const p = r.p;
  for (let j = 0; j < count; j++) {
    // uniform random direction on the sphere
    const u = VR_rand(r) * 2 - 1;
    const ph = VR_rand(r) * 6.283185307179586;
    const st = Math.sqrt(1 - u * u);
    let dx = st * Math.cos(ph), dy = u, dz = st * Math.sin(ph);
    let spd, ttl, sz, br;
    if (k === 1) { spd = 1.9 + 3.4 * VR_rand(r); ttl = 340 + 460 * VR_rand(r); sz = 0.045 + 0.075 * VR_rand(r); br = 1.0; }
    else if (k === 2) { spd = 0.45 + 0.9 * VR_rand(r); ttl = 520 + 440 * VR_rand(r); sz = 0.05 + 0.05 * VR_rand(r); br = 0.42; }
    else { spd = 1.3 + 2.2 * VR_rand(r); ttl = 220 + 220 * VR_rand(r); sz = 0.035 + 0.04 * VR_rand(r); br = 0.95; }
    if (k === 2) { dx *= 0.45; dz *= 0.45; dy = Math.abs(dy) * 0.55 + 0.58; } // gentle upward embers
    if (r.lowMotion) { spd *= 0.5; ttl *= 0.7; }
    const i = p.cursor;
    p.cursor = (i + 1) & (VR_MAX_PARTICLES - 1);
    p.x[i] = x; p.y[i] = y; p.z[i] = z;
    p.vx[i] = dx * spd; p.vy[i] = dy * spd; p.vz[i] = dz * spd;
    p.ttl[i] = ttl; p.ttl0[i] = ttl;
    p.size[i] = sz; p.bright[i] = br;
    p.r[i] = cr; p.g[i] = cg; p.b[i] = cb;
  }
  // soft core flash (hit: small, kill: larger)
  if (k === 0 || k === 1) {
    const i = p.cursor;
    p.cursor = (i + 1) & (VR_MAX_PARTICLES - 1);
    p.x[i] = x; p.y[i] = y; p.z[i] = z;
    p.vx[i] = 0; p.vy[i] = 0; p.vz[i] = 0;
    const ttl = k === 1 ? 180 : 110;
    p.ttl[i] = ttl; p.ttl0[i] = ttl;
    p.size[i] = k === 1 ? 0.34 : 0.15;
    p.bright[i] = k === 1 ? 0.55 : 0.40;
    p.r[i] = cr; p.g[i] = cg; p.b[i] = cb;
  }
}

/* VR_tracer(r, x, y, z, colorIdx) — brief streak (90 ms) from the near aim
 * point to the struck target position; ring pool of 16. */
function VR_tracer(r, x, y, z, colorIdx) {
  if (!r || r.disposed) return;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number') return;
  if (x !== x || y !== y || z !== z) return;
  const tr = r.tr;
  const i = tr.cursor;
  tr.cursor = (i + 1) & (VR_MAX_TRACERS - 1);
  let ci = colorIdx | 0;
  if (ci < 0 || ci > 3) ci = 0;
  tr.x[i] = x; tr.y[i] = y; tr.z[i] = z;
  tr.r[i] = r.tRgb[ci * 3]; tr.g[i] = r.tRgb[ci * 3 + 1]; tr.b[i] = r.tRgb[ci * 3 + 2];
  tr.ttl0[i] = 90; tr.ttl[i] = 90;
}

/* VR_dispose(r) — deletes GL resources and drops references; idempotent and
 * safe after a lost context. */
function VR_dispose(r) {
  if (!r || r.disposed) return;
  r.disposed = true;
  const gl = r.gl;
  if (gl) {
    try {
      if (r.tgtProg) gl.deleteProgram(r.tgtProg);
      if (r.bgProg) gl.deleteProgram(r.bgProg);
      if (r.partProg) gl.deleteProgram(r.partProg);
      if (r.trProg) gl.deleteProgram(r.trProg);
      if (r.tgtVao) gl.deleteVertexArray(r.tgtVao);
      if (r.tgtBuf) gl.deleteBuffer(r.tgtBuf);
      if (r.partVao) gl.deleteVertexArray(r.partVao);
      if (r.partBuf) gl.deleteBuffer(r.partBuf);
      if (r.trVao) gl.deleteVertexArray(r.trVao);
      if (r.trBuf) gl.deleteBuffer(r.trBuf);
    } catch (e) { /* context may already be lost */ }
  }
  r.bgProg = null; r.tgtProg = null; r.partProg = null; r.trProg = null;
  r.tgtVao = null; r.tgtBuf = null; r.partVao = null; r.partBuf = null; r.trVao = null; r.trBuf = null;
  r.gl = null;
  r.octx = null;
}

/* =============================================================================
 * 8. AUDIO — synthesized WebAudio (no assets)
 * =============================================================================
 * Graph:  effects gain ─┐
 *         ui gain ──────┴→ master gain → destination
 * VA_create() is lazy (no AudioContext until VA_unlock from a user gesture).
 * Every public call is a safe no-op before unlock, when AudioContext is
 * unavailable, or after VA_dispose. Sound effects are short oscillator stacks
 * with exponential gain envelopes; simultaneous sounds are capped at 16 using a
 * small ring of end-times (no per-voice onended closures or timers).
 * ========================================================================== */

/* Rising arpeggio notes for 'complete' and sparkle notes for 'pb'. */
const VA_ARP_COMPLETE = [523.25, 659.25, 783.99, 1046.5];
const VA_ARP_PB = [1046.5, 1318.5, 1568.0, 2093.0];

function VA_noop() {}

function VA_clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

/* Smoothly (or immediately) set an AudioParam. */
function VA_setGain(g, v, t) {
  if (!g) return;
  if (typeof g.setTargetAtTime === 'function') g.setTargetAtTime(v, t, 0.02);
  else g.value = v;
}

/* One enveloped oscillator voice: attack → exponential decay to silence. */
function VA_tone(ctx, dest, type, f0, f1, t0, dur, peak, attack) {
  if (!dest) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  const f = osc.frequency;
  const fa = f0 > 1 ? f0 : 1;
  f.setValueAtTime(fa, t0);
  if (f1 && f1 !== f0) f.exponentialRampToValueAtTime(f1 > 1 ? f1 : 1, t0 + dur);
  const gg = g.gain;
  const pk = peak > 0.0002 ? peak : 0.0002;
  let atk = attack > 0.0005 ? attack : 0.0005;
  if (atk > dur * 0.5) atk = dur * 0.5;
  gg.setValueAtTime(0.0001, t0);
  gg.exponentialRampToValueAtTime(pk, t0 + atk);
  gg.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

/* VA_create() → audio object (no AudioContext yet). */
function VA_create() {
  return {
    ctx: null, master: null, fx: null, ui: null,
    enabled: true, masterVol: 0.8, fxVol: 0.8, uiVol: 0.6,
    unlocked: false, failed: false, disposed: false,
    maxVoices: 16, voices: new Float64Array(24), voiceCursor: 0
  };
}

/* VA_unlock(a) — call from a user gesture. Creates + resumes the AudioContext
 * (latencyHint 'interactive') and the gain graph; safe if unsupported. */
function VA_unlock(a) {
  if (!a || a.disposed) return;
  if (a.ctx) {
    if (a.ctx.state === 'suspended') {
      try {
        const p = a.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(VA_noop);
      } catch (e) { /* resume can reject without a gesture; harmless */ }
    }
    return;
  }
  if (a.failed) return;
  try {
    let AC = null;
    if (typeof window !== 'undefined' && window) AC = window.AudioContext || window.webkitAudioContext || null;
    if (!AC && typeof globalThis !== 'undefined' && globalThis) AC = globalThis.AudioContext || globalThis.webkitAudioContext || null;
    if (!AC) { a.failed = true; return; }
    let ctx = null;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (eOpt) { ctx = new AC(); }
    if (!ctx) { a.failed = true; return; }
    const master = ctx.createGain(), fx = ctx.createGain(), ui = ctx.createGain();
    master.gain.value = a.enabled ? a.masterVol : 0;
    fx.gain.value = a.fxVol;
    ui.gain.value = a.uiVol;
    fx.connect(master);
    ui.connect(master);
    master.connect(ctx.destination);
    a.ctx = ctx; a.master = master; a.fx = fx; a.ui = ui;
    a.unlocked = true;
    if (ctx.state === 'suspended') {
      try {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(VA_noop);
      } catch (eRes) { /* ignore */ }
    }
  } catch (e) {
    a.failed = true;
  }
}

/* VA_set(a, {enabled, master, effects, ui}) — stores clamped values and
 * applies them to the gain graph (smoothly via setTargetAtTime). */
function VA_set(a, s) {
  if (!a || a.disposed || !s || typeof s !== 'object') return;
  if (typeof s.enabled === 'boolean') a.enabled = s.enabled;
  if (typeof s.master === 'number' && s.master === s.master) a.masterVol = VA_clamp01(s.master);
  if (typeof s.effects === 'number' && s.effects === s.effects) a.fxVol = VA_clamp01(s.effects);
  if (typeof s.ui === 'number' && s.ui === s.ui) a.uiVol = VA_clamp01(s.ui);
  if (!a.ctx) return;
  try {
    const t = a.ctx.currentTime;
    if (a.master) VA_setGain(a.master.gain, a.enabled ? a.masterVol : 0, t);
    if (a.fx) VA_setGain(a.fx.gain, a.fxVol, t);
    if (a.ui) VA_setGain(a.ui.gain, a.uiVol, t);
  } catch (e) { /* audio must never break gameplay */ }
}

/* VA_play(a, name, opts?) — names:
 *   effects bus: hit, headshot, kill, miss, expire, wrong, early
 *   ui bus:      countdown, go, complete, pb, click, ui
 * opts.precision (0..1) raises the hit pitch. Never throws. */
function VA_play(a, name, opts) {
  if (!a || !a.unlocked || !a.ctx || a.disposed || a.failed) return;
  const ctx = a.ctx;
  if (!ctx || ctx.state === 'closed') return;
  try {
    const now = ctx.currentTime + 0.002;
    let prec = 0.5;
    if (opts && typeof opts.precision === 'number' && opts.precision === opts.precision) {
      prec = opts.precision < 0 ? 0 : (opts.precision > 1 ? 1 : opts.precision);
    }
    // voice budget: count end-times still in the future
    let active = 0;
    for (let i = 0; i < 24; i++) if (a.voices[i] > ctx.currentTime) active++;
    if (active >= a.maxVoices) return;
    const fx = a.fx, ui = a.ui;
    let end = now;
    switch (name) {
      case 'hit': { // short high ping; precision raises pitch slightly
        const p = 860 + 320 * prec;
        VA_tone(ctx, fx, 'sine', p, p * 1.02, now, 0.06, 0.42, 0.003);
        VA_tone(ctx, fx, 'triangle', p * 2.01, p * 2.0, now, 0.035, 0.10, 0.002);
        end = now + 0.075;
        break;
      }
      case 'headshot': { // brighter, longer ping
        const p = 1820 + 420 * prec;
        VA_tone(ctx, fx, 'sine', p, p * 1.04, now, 0.10, 0.50, 0.002);
        VA_tone(ctx, fx, 'sine', p * 2.7, p * 2.6, now, 0.06, 0.16, 0.002);
        end = now + 0.11;
        break;
      }
      case 'kill': { // satisfying dual-tone blip
        VA_tone(ctx, fx, 'sine', 520, 660, now, 0.075, 0.42, 0.004);
        VA_tone(ctx, fx, 'triangle', 740, 880, now + 0.06, 0.13, 0.40, 0.006);
        end = now + 0.20;
        break;
      }
      case 'miss': { // low soft thud
        VA_tone(ctx, fx, 'sine', 150, 70, now, 0.11, 0.34, 0.004);
        end = now + 0.12;
        break;
      }
      case 'expire': { // falling blip
        VA_tone(ctx, fx, 'triangle', 540, 250, now, 0.14, 0.26, 0.004);
        end = now + 0.15;
        break;
      }
      case 'wrong': { // dissonant low buzz (beating saws + sub)
        VA_tone(ctx, fx, 'sawtooth', 132, 132, now, 0.22, 0.16, 0.01);
        VA_tone(ctx, fx, 'sawtooth', 139, 139, now, 0.22, 0.16, 0.01);
        VA_tone(ctx, fx, 'sine', 64, 60, now, 0.24, 0.14, 0.01);
        end = now + 0.25;
        break;
      }
      case 'early': { // short muted click
        VA_tone(ctx, fx, 'triangle', 320, 270, now, 0.045, 0.20, 0.002);
        end = now + 0.05;
        break;
      }
      case 'countdown': { // 440 Hz beep
        VA_tone(ctx, ui, 'sine', 440, 440, now, 0.16, 0.50, 0.005);
        VA_tone(ctx, ui, 'triangle', 880, 880, now, 0.08, 0.08, 0.003);
        end = now + 0.17;
        break;
      }
      case 'go': { // 880 Hz beep, longer
        VA_tone(ctx, ui, 'sine', 880, 880, now, 0.42, 0.52, 0.006);
        VA_tone(ctx, ui, 'triangle', 1760, 1760, now, 0.20, 0.12, 0.004);
        end = now + 0.44;
        break;
      }
      case 'complete': { // short rising arpeggio
        for (let i = 0; i < VA_ARP_COMPLETE.length; i++) {
          const f = VA_ARP_COMPLETE[i];
          const t0 = now + i * 0.085;
          VA_tone(ctx, ui, 'sine', f, f, t0, 0.24, 0.34, 0.006);
          VA_tone(ctx, ui, 'triangle', f, f, t0, 0.18, 0.10, 0.004);
        }
        end = now + 0.085 * 3 + 0.26;
        break;
      }
      case 'pb': { // sparkle chime
        for (let i = 0; i < VA_ARP_PB.length; i++) {
          const f = VA_ARP_PB[i];
          const t0 = now + i * 0.06;
          VA_tone(ctx, ui, 'sine', f, f, t0, 0.34, 0.26, 0.005);
        }
        VA_tone(ctx, ui, 'sine', 4186, 4186, now + 0.18, 0.20, 0.06, 0.004);
        end = now + 0.18 + 0.36;
        break;
      }
      case 'click': { // very quiet tick
        VA_tone(ctx, ui, 'sine', 1150, 1150, now, 0.028, 0.11, 0.002);
        VA_tone(ctx, ui, 'triangle', 2300, 2300, now, 0.015, 0.04, 0.0015);
        end = now + 0.055;
        break;
      }
      case 'ui': { // very quiet tick
        VA_tone(ctx, ui, 'sine', 720, 720, now, 0.04, 0.13, 0.002);
        end = now + 0.045;
        break;
      }
      default: return;
    }
    a.voices[a.voiceCursor] = end;
    a.voiceCursor = (a.voiceCursor + 1) % 24;
  } catch (e) { /* swallow: audio failures never affect gameplay */ }
}

/* VA_latencyMs(a) → (baseLatency + outputLatency) * 1000, or null when the
 * context is not unlocked or the browser does not report latency. */
function VA_latencyMs(a) {
  if (!a || !a.ctx || a.disposed) return null;
  try {
    const ctx = a.ctx;
    const base = ctx.baseLatency;
    if (typeof base !== 'number' || !(base >= 0) || base === Infinity) return null;
    let out = ctx.outputLatency;
    if (typeof out !== 'number' || !(out >= 0) || out === Infinity) out = 0;
    const ms = (base + out) * 1000;
    return (ms === ms && ms < 1e6) ? ms : null;
  } catch (e) { return null; }
}

/* VA_dispose(a) — closes the AudioContext and drops the graph; idempotent. */
function VA_dispose(a) {
  if (!a || a.disposed) return;
  a.disposed = true;
  a.unlocked = false;
  const ctx = a.ctx;
  a.ctx = null; a.master = null; a.fx = null; a.ui = null;
  if (ctx) {
    try {
      if (ctx.state !== 'closed') {
        const p = ctx.close();
        if (p && typeof p.catch === 'function') p.catch(VA_noop);
      }
    } catch (e) { /* already closed / never started */ }
  }
}
