#version 300 es
precision highp float;
precision highp int;

// One closed strip per draw call. Colors are in linear light; we encode to sRGB at the end.
uniform int u_kind;     // 0 digits matrix, 1 Bayer 8x8 dither, 2 contour lines
uniform vec3 u_pal[5];  // [0] is the strip's ground, [1..4] are inks
uniform vec2 u_origin;  // strip bottom-left in device px (gl_FragCoord space)
uniform vec2 u_size;    // strip size in CSS px
uniform float u_dpr;
uniform float u_time;   // seconds
uniform vec4 u_feel;    // xy: point (strip-local CSS px, y down); z: progress 0..1; w: 0 idle, 1 bog, 2 splash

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

// Bog: a local swirl, like stirring ink. Splash: one fading ring of ripple.
vec2 warp(vec2 p) {
  if (u_feel.w < 0.5 || u_feel.z <= 0.0) return p;
  vec2 v = p - u_feel.xy;
  float r = length(v);
  if (u_feel.w < 1.5) {
    float a = u_feel.z * 1.2 * exp(-r * r / (2.0 * 110.0 * 110.0));
    float s = sin(a);
    float c = cos(a);
    return u_feel.xy + mat2(c, s, -s, c) * v;
  }
  vec2 dir = r > 0.0 ? v / r : vec2(0.0);
  return p + dir * sin(r * 0.07 - u_time * 5.0) * 6.0 * u_feel.z * exp(-r / 160.0);
}

vec3 toSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec2 px = (gl_FragCoord.xy - u_origin) / u_dpr;
  vec2 local = vec2(px.x, u_size.y - px.y); // CSS px, y down from the strip's top
  vec2 p = warp(local);
  float breath = 0.5 + 0.5 * sin(u_time * 6.2831853 / 9.0); // one slow breath every 9 s
  // The index, name and rail run down the strip's centre: keep the texture quieter there.
  float calm = mix(0.35, 1.0, smoothstep(8.0, 30.0, abs(local.x - u_size.x * 0.5)));
  vec3 col = u_kind == 0 ? digits(p, breath, calm) : u_kind == 1 ? dither(p, breath, calm) : contours(p, breath, calm);
  outColor = vec4(toSrgb(col), 1.0);
}
