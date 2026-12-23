// The four project textures. Shared by the deck strips (strips.frag.glsl) and the 3D ribbons
// (src/world), so a ribbon that lands on a strip is already the same picture.
// The including shader declares: u_pal[5], u_size, u_time, u_dpr, u_vivid.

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
  return mix(u_pal[0], ink(band), lit * glow * mix(0.32, 1.0, u_vivid) * calm);
}

// ---- 1: Bayer 8x8 dither (STUDIO/0) ----
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

vec3 dither(vec2 p, float breath, float calm) {
  vec2 q = floor(p / 3.0); // chunky 3px pixels, echoing its pixel grid
  float n = 0.5 + 0.5 * snoise(q * 0.018 + vec2(u_time * 0.016, -u_time * 0.01));
  float density = smoothstep(0.32, 1.0, n) * (mix(0.5, 0.95, u_vivid) + 0.12 * breath) * calm;
  float on = step(bayer8(q) + 0.001, density);
  float band = 0.5 + 0.5 * snoise(q * 0.008 - vec2(0.0, u_time * 0.006));
  return mix(u_pal[0], ink(band), on * mix(0.75, 1.0, u_vivid));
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
  float strength = (major ? mix(0.38, 1.0, u_vivid) : mix(0.16, 0.5, u_vivid)) * (0.8 + 0.2 * breath) * calm;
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
  col = mix(col, inkc, dotMask * mix(0.74, 1.0, u_vivid) * calm);

  // the central forecast line
  float line = 1.0 - smoothstep(0.8, 2.4, abs(p.x - center));
  col = mix(col, u_pal[2], line * 0.5 * calm);
  return col;
}

vec3 pattern(int kind, vec2 p, float breath, float calm) {
  return kind == 0 ? digits(p, breath, calm)
    : kind == 1 ? dither(p, breath, calm)
    : kind == 2 ? contours(p, breath, calm)
    : blueprint(p, breath, calm);
}
