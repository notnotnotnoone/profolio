// The project textures: 0-4 are the flagships', 2, 5 and 6 the Token Suite's. Shared by the deck strips (strips.frag.glsl) and the 3D ribbons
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

// ---- 2: calendar of days (TokenShare) ----
// One square per day, in the colour of whichever friend used it, deeper on the busier days.
const vec3 PINK = vec3(1.0, 0.115, 0.366); // the fifth person, #ff5fa2 in linear light
vec3 person(int i) {
  return i == 2 ? PINK : u_pal[i < 2 ? i + 1 : i];
}

const float DAY = 10.0;
vec3 days(vec2 p, float breath, float calm) {
  p.y += u_time * 2.0;
  vec2 c = floor(p / DAY);
  vec2 q = abs(p - (c + 0.5) * DAY);
  float in_ = 1.0 - smoothstep(-0.4, 0.4, length(max(q - 2.5, 0.0)) - 1.5);
  float n = snoise(c * vec2(0.09, 0.07) + vec2(0.0, u_time * 0.02)) + 0.5 * (hash(c) - 0.5);
  float lv = floor(smoothstep(-0.25, 0.75, n) * (0.88 + 0.12 * breath) * 4.99) / 4.0;
  float t = 0.5 + 0.5 * snoise(c * 0.05 + vec2(u_time * 0.008, 4.0));
  return mix(u_pal[0], mix(u_pal[0] * 0.9, person(min(int(t * 5.0), 4)), lv), in_ * calm);
}

// ---- 3: words being finished (Completionist) ----
// Lines of words: the pale start is what was typed, the amber rest is what the app filled in.
const float LINE = 11.0;
vec3 words(vec2 p, float breath, float calm) {
  p.y += u_time * 2.0;
  float row = floor(p.y / LINE);
  float y = p.y - row * LINE;
  const float SLOT = 36.0;
  float x = p.x + hash(vec2(row, 77.0)) * 90.0;
  float i = floor(x / SLOT);
  float cut = (i + 0.7 * hash(vec2(i, row)) - 0.35) * SLOT;
  float next = (i + 1.0 + 0.7 * hash(vec2(i + 1.0, row)) - 0.35) * SLOT;
  if (x < cut) { next = cut; i -= 1.0; cut = (i + 0.7 * hash(vec2(i, row)) - 0.35) * SLOT; }
  else if (x >= next) { cut = next; i += 1.0; next = (i + 1.0 + 0.7 * hash(vec2(i + 1.0, row)) - 0.35) * SLOT; }
  float len = next - cut - 6.0;
  float at = x - cut;
  float r = 2.0;
  vec2 q = abs(vec2(at - len * 0.5, y - 5.5)) - vec2(len * 0.5, 2.5) + r;
  float in_ = 1.0 - smoothstep(-0.4, 0.4, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r);
  float n = snoise(vec2((cut + len * 0.5) * 0.0085, row * 0.07) + vec2(0.0, u_time * 0.03));
  float glow = smoothstep(-0.05, 0.5, n) * (0.75 + 0.25 * breath);
  float typed = max(5.0, len * (0.2 + 0.2 * hash(vec2(i, row + 31.0))));
  float done = step(typed, at) * step(0.2, glow);
  float slit = smoothstep(0.4, 1.1, abs(at - typed - 0.5)) + 1.0 - step(0.2, glow);
  vec3 k = done > 0.5 ? u_pal[1] : u_pal[3];
  return mix(u_pal[0], k, in_ * clamp(slit, 0.0, 1.0) * mix(0.012, 1.0, glow) * calm);
}

// ---- 4: halftone chart (lynxhorizon-1) ----
// Graph paper on cobalt stock, with a drifting forecast cone plotted in halftone dots:
// orange on the central estimate, white on the outer bands.
float graphLine(vec2 p, float cell, float w) {
  vec2 q = abs(fract(p / cell - 0.5) - 0.5) * cell;
  float d = min(q.x, q.y);
  return 1.0 - smoothstep(w - 0.5, w + 0.5, d);
}

vec3 forecast(vec2 p, float breath, float calm) {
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

// ---- 5: brick wall (TokenSolve) ----
// Bricks in a dark wall, with the one line that got through climbing them.
const vec2 BRICK = vec2(28.0, 13.0);
vec2 brickAt(vec2 p) {
  float row = floor(p.y / BRICK.y);
  return vec2(floor(p.x / BRICK.x + 0.5 * mod(row, 2.0)), row);
}
vec2 brickMid(vec2 k) {
  return vec2(k.x + 0.5 - 0.5 * mod(k.y, 2.0), k.y + 0.5) * BRICK;
}

vec3 bricks(vec2 p, float breath, float calm) {
  vec2 k = brickAt(p);
  vec2 mid = brickMid(k);
  vec2 q = abs(p - mid) - (BRICK * 0.5 - 1.5) + 1.5;
  float in_ = 1.0 - smoothstep(-0.4, 0.4, length(max(q, 0.0)) - 1.5);
  float n = snoise(k * vec2(0.17, 0.1) + vec2(0.0, u_time * 0.02));
  float shade = 0.1 + 0.34 * smoothstep(-0.5, 0.9, n) * (0.8 + 0.2 * breath) + 0.1 * hash(k);
  vec3 col = mix(u_pal[0], u_pal[2], shade * mix(0.7, 1.0, u_vivid));
  // now and then one a proof checker has stamped
  col = mix(col, u_pal[4], step(0.975, hash(k + 19.0)) * 0.9);
  float way = u_size.x * (0.5 + 0.3 * snoise(vec2(k.y * 0.045 + u_time * 0.02, 9.0)));
  float hit = 1.0 - step(BRICK.x * 0.62, abs(mid.x - way));
  col = mix(col, u_pal[1], hit * mix(0.8, 1.0, u_vivid));
  return mix(u_pal[0], col, in_ * calm);
}

// ---- 6: windows at night (TokenBuild) ----
// Everyone is asleep but the agents: windows light up and go out again.
const vec2 PANE = vec2(14.0, 18.0);
vec3 windows(vec2 p, float breath, float calm) {
  vec2 k = floor(p / PANE);
  vec2 q = abs(p - (k + 0.5) * PANE) - vec2(4.5, 6.0) + 1.0;
  float in_ = 1.0 - smoothstep(-0.4, 0.4, length(max(q, 0.0)) - 1.0);
  float n = snoise(k * vec2(0.13, 0.09) + vec2(u_time * 0.012, -u_time * 0.02));
  // Each has its own moment to change, so they never all blink at once.
  float turn = u_time / 14.0 + hash(k + 3.0) * 50.0;
  float was = hash(k + vec2(floor(turn) * 5.0, 1.0));
  float is = hash(k + vec2(floor(turn) * 5.0 + 5.0, 1.0));
  float want = 0.5 - 0.42 * n;
  float lit = mix(step(want, was), step(want, is), smoothstep(0.0, 0.05, fract(turn))) * (0.86 + 0.14 * breath);
  float who = hash(k + 41.0);
  vec3 lamp = who < 0.62 ? u_pal[1] : who < 0.78 ? u_pal[2] : who < 0.9 ? u_pal[3] : u_pal[4];
  vec3 dark = mix(u_pal[0], u_pal[4], 0.06);
  return mix(u_pal[0], mix(dark, lamp, lit * mix(0.62, 1.0, u_vivid)), in_ * calm);
}

vec3 pattern(int kind, vec2 p, float breath, float calm) {
  return kind == 0 ? digits(p, breath, calm)
    : kind == 1 ? dither(p, breath, calm)
    : kind == 2 ? days(p, breath, calm)
    : kind == 3 ? words(p, breath, calm)
    : kind == 5 ? bricks(p, breath, calm)
    : kind == 6 ? windows(p, breath, calm)
    : forecast(p, breath, calm);
}
