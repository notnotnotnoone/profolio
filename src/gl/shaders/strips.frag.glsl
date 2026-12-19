#version 300 es
precision highp float;
precision highp int;

// One closed strip per draw call. Colors are in linear light; we encode to sRGB at the end.
uniform int u_kind;     // 0 digits matrix, 1 Bayer 8x8 dither, 2 contour lines, 3 halftone chart
uniform vec3 u_pal[5];  // [0] is the strip's ground, [1..4] are inks
uniform vec2 u_origin;  // strip bottom-left in device px (gl_FragCoord space)
uniform vec2 u_size;    // strip size in CSS px
uniform float u_dpr;
uniform float u_time;   // seconds
uniform vec2 u_canvas;  // canvas size in CSS px
uniform int u_feelStrip;      // strip being touched (matches u_kind), -1 none
uniform int u_feelMode;       // 0 idle, 1 bog, 2 splash
uniform float u_feelProgress; // bog depth 0..1
uniform vec2 u_feelPos;       // cursor as 0..1 of the canvas, y down
uniform float u_splashT;      // splash elapsed 0..1
// Swirling edges (seams.ts): seam x (canvas CSS px), amplitude px, phase, cut (1) or not (0).
// Amplitude 0 means a straight, settled edge and costs nothing.
uniform vec4 u_edgeL;
uniform vec4 u_edgeR;

out vec4 outColor;

// ---- noise: 2D simplex (Ashima Arts / Stefan Gustavson, MIT) ----
vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * snoise(p);
    p = p * 2.03 + 17.0;
    a *= 0.4;
  }
  return s;
}

// Integer hash: stable on every GPU, unlike fract(sin(...)).
float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + 32768);
  uint h = (q.x * 1597334677u) ^ (q.y * 3812015801u);
  h *= 1597334677u;
  h ^= h >> 16;
  h *= 2246822519u;
  h ^= h >> 13;
  return float(h) / 4294967295.0;
}

// Pick an ink (palette 1..4) from a 0..1 value.
vec3 ink(float t) {
  int k = 1 + min(int(t * 4.0), 3);
  return u_pal[k];
}

// ---- 0: digits matrix (flexrouter) ----
// 3x5 glyphs, rows top to bottom, 3 bits per row.
const int GLYPHS[10] = int[10](31599, 11415, 29671, 29647, 23497, 31183, 31215, 29257, 31727, 31695);

vec3 digits(vec2 p, float breath, float calm) {
  const vec2 CELL = vec2(12.0, 16.0);
  vec2 c = floor(p / CELL);
  ivec2 g = ivec2(floor((p - c * CELL - 3.0) / 2.0)); // 2px glyph pixels, inset 3px
  float lit = 0.0;
  if (g.x >= 0 && g.x < 3 && g.y >= 0 && g.y < 5) {
    // Each cell rolls a new digit roughly every 45 s, staggered, so the matrix ticks over quietly.
    float epoch = floor(u_time / 45.0 + hash(c) * 45.0);
    int d = min(int(hash(c + vec2(epoch * 7.0, epoch * 13.0)) * 10.0), 9);
    lit = float((GLYPHS[d] >> ((4 - g.y) * 3 + (2 - g.x))) & 1);
  }
  float n = snoise(c * vec2(0.11, 0.08) + vec2(0.0, -u_time * 0.03));
  float glow = smoothstep(-0.2, 0.9, n) * (0.65 + 0.35 * breath);
  float band = 0.5 + 0.5 * snoise(c * 0.04 + vec2(u_time * 0.008, 0.0));
  return mix(u_pal[0], ink(band), lit * glow * 0.32 * calm);
}

// ---- 1: Bayer 8x8 dither (STUDIO/0) ----
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

vec3 dither(vec2 p, float breath, float calm) {
  vec2 q = floor(p / 3.0); // chunky 3px pixels, echoing its pixel grid
  float n = 0.5 + 0.5 * snoise(q * 0.018 + vec2(u_time * 0.016, -u_time * 0.01));
  float density = smoothstep(0.32, 1.0, n) * (0.5 + 0.12 * breath) * calm;
  float on = step(bayer8(q) + 0.001, density);
  float band = 0.5 + 0.5 * snoise(q * 0.008 - vec2(0.0, u_time * 0.006));
  return mix(u_pal[0], ink(band), on * 0.75);
}

// ---- 2: contour lines (Completionist) ----
vec3 contours(vec2 p, float breath, float calm) {
  float h = fbm(p * 0.0032 + vec2(u_time * 0.004, 0.0));
  float lv = h * 6.0 + u_time * 0.03; // levels creep slowly, like a tide
  float d = abs(fract(lv + 0.5) - 0.5) / fwidth(lv) / u_dpr; // CSS px to the nearest line
  bool major = mod(floor(lv + 0.5), 5.0) < 0.5;
  float halfW = major ? 1.1 : 0.55;
  float line = 1.0 - smoothstep(halfW - 0.5, halfW + 0.5, d);
  vec3 base = mix(u_pal[0], u_pal[1], 0.07 * mod(floor(lv), 2.0) * calm);
  float strength = (major ? 0.38 : 0.16) * (0.8 + 0.2 * breath) * calm;
  return mix(base, major ? u_pal[2] : u_pal[3], line * strength);
}

// ---- 3: halftone chart (lynxhorizon-1) ----
// Graph-paper grid on cream stock, with a drifting forecast cone plotted in halftone dots:
// vermillion on the central estimate, cobalt on the outer band, ink on the tail.
float graphLine(vec2 p, float cell, float w) {
  vec2 q = abs(fract(p / cell - 0.5) - 0.5) * cell;
  float d = min(q.x, q.y);
  return 1.0 - smoothstep(w - 0.5, w + 0.5, d);
}

vec3 blueprint(vec2 p, float breath, float calm) {
  // fine graph paper: 22 px minor cells, 110 px major rules
  float minor = graphLine(p, 22.0, 0.5);
  float major = graphLine(p, 110.0, 0.9);
  vec3 col = mix(u_pal[0], u_pal[1], (minor * 0.06 + major * 0.13) * calm);

  // forecast cone climbing the strip as predictions march toward the top
  float cy = p.y + u_time * 9.0;
  float center = u_size.x * (0.5 + 0.2 * sin(cy * 0.011 + 0.6) + 0.08 * sin(cy * 0.031 - 1.1));
  float halfW = u_size.x * (0.17 + 0.08 * (0.5 + 0.5 * sin(cy * 0.013 + 2.0)));
  float d = (p.x - center) / max(halfW, 1.0); // -1..1 inside the cone
  float dens = smoothstep(1.35, 0.12, abs(d)) * (0.62 + 0.24 * breath);

  // halftone dots: 7 px cells, dot radius carries the density
  const float CELL = 7.0;
  vec2 cell = floor(p / CELL);
  vec2 f = fract(p / CELL) - 0.5;
  float jitter = 0.88 + 0.12 * hash(cell);
  float radius = 0.44 * sqrt(clamp(dens * jitter, 0.0, 1.0));
  float dotMask = 1.0 - smoothstep(radius - 0.045, radius + 0.045, length(f));
  vec3 inkc = abs(d) < 0.55 ? u_pal[2] : (d < 0.0 ? u_pal[3] : u_pal[1]);
  col = mix(col, inkc, dotMask * 0.74 * calm);

  // the central forecast line
  float line = 1.0 - smoothstep(0.8, 2.4, abs(p.x - center));
  col = mix(col, u_pal[2], line * 0.5 * calm);
  return col;
}

// Curl of a drifting noise potential: divergence-free flow, so the texture swirls instead of bunching.
vec2 curl(vec2 p, float t) {
  const float e = 4.0;
  float n1 = snoise(p * 0.011 + vec2(0.0, t));
  float dx = snoise((p + vec2(e, 0.0)) * 0.011 + vec2(0.0, t)) - n1;
  float dy = snoise((p + vec2(0.0, e)) * 0.011 + vec2(0.0, t)) - n1;
  return vec2(dy, -dx) / e * 60.0;
}

// The texture is the fluid; we only move where it is sampled. No colors are ever blended between strips.
// Bog: the texture sinks toward the cursor and swirls around it, scaled by progress.
// Splash: a one-shot burst. A ring races outward shoving the texture ahead of it, ripples trail behind.
vec2 warp(vec2 p, vec2 c) {
  if (u_feelStrip != u_kind || u_feelMode == 0) return p;
  vec2 v = p - c;
  float r = length(v);
  if (u_feelMode == 1) {
    float g = exp(-r * r / (2.0 * 130.0 * 130.0));
    float k = u_feelProgress * u_feelProgress * (3.0 - 2.0 * u_feelProgress); // ease in and out
    float a = k * 1.1 * g;                   // twist about the cursor
    float s = sin(a), co = cos(a);
    vec2 q = c + mat2(co, s, -s, co) * v * (1.0 + 0.7 * k * g); // sample farther out: content drains inward
    return q + curl(p, u_time * 0.12) * k * exp(-r / 220.0);
  }
  float t = u_splashT;
  float fade = 1.0 - t;
  float R = (1.0 - fade * fade * fade) * 460.0 + 6.0;   // front radius, fast then settling
  float d = r - R;
  vec2 dir = r > 0.001 ? v / r : vec2(0.0);
  float front = exp(-d * d / (2.0 * 55.0 * 55.0));      // shove at the front
  float trail = d < 0.0 ? sin(d * 0.09) * exp(d / 120.0) : 0.0; // ripples behind it
  float amp = 46.0 * fade * fade;
  return p - dir * (front + 0.35 * trail) * amp + curl(p, u_time * 0.3) * 0.5 * front * fade;
}

// Mirrors seamWave() in seams.ts: three slow sines, long to short, -1..1.
float seamWave(float y, float ph) {
  return 0.6 * sin(y * 0.014 + ph) + 0.3 * sin(y * 0.0237 - 1.6 * ph + 1.3) + 0.1 * sin(y * 0.0551 + 2.7 * ph + 4.1);
}

// 1 where this strip owns the pixel, 0 where the neighbor does. A hard step, never a blend:
// two strips evaluate the same edge with opposite tests, so each pixel belongs to exactly one.
float ownership(vec2 c) {
  float own = 1.0;
  if (u_edgeL.w > 0.5) own *= step(u_edgeL.x + u_edgeL.y * seamWave(c.y, u_edgeL.z), c.x);
  if (u_edgeR.w > 0.5) own *= 1.0 - step(u_edgeR.x + u_edgeR.y * seamWave(c.y, u_edgeR.z), c.x);
  return own;
}

vec3 toSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  if (u_edgeL.y > 0.0 || u_edgeR.y > 0.0) {
    vec2 c = vec2(gl_FragCoord.x / u_dpr, u_canvas.y - gl_FragCoord.y / u_dpr); // canvas CSS px, y down
    if (ownership(c) < 0.5) discard;
  }
  vec2 px = (gl_FragCoord.xy - u_origin) / u_dpr;
  vec2 local = vec2(px.x, u_size.y - px.y); // CSS px, y down from the strip's top
  vec2 stripTL = vec2(u_origin.x / u_dpr, u_canvas.y - u_origin.y / u_dpr - u_size.y); // strip top-left in canvas CSS px
  vec2 p = warp(local, u_feelPos * u_canvas - stripTL);
  float breath = 0.5 + 0.5 * sin(u_time * 6.2831853 / 9.0); // one slow breath every 9 s
  // The index, name and rail run down the strip's centre: keep the texture quieter there.
  float calm = mix(0.35, 1.0, smoothstep(8.0, 30.0, abs(local.x - u_size.x * 0.5)));
  vec3 col = u_kind == 0 ? digits(p, breath, calm)
    : u_kind == 1 ? dither(p, breath, calm)
    : u_kind == 2 ? contours(p, breath, calm)
    : blueprint(p, breath, calm);
  outColor = vec4(toSrgb(col), 1.0);
}
