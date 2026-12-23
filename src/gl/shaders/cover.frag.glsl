#version 300 es
precision highp float;
precision highp int;

// One project's texture on its own canvas, in one of two jobs:
//   u_mode 0  backdrop: quiet behind text, full strength inside the open gap (u_gap)
//   u_mode 1  cover: fills an opening panel, then comes apart the way that texture would
uniform int u_kind;
uniform vec3 u_pal[5];
uniform vec2 u_size;
uniform float u_dpr;
uniform float u_time;
uniform float u_vivid;
uniform int u_mode;
uniform float u_t;       // cover: 0 whole .. 1 gone
uniform float u_side;    // cover: which side it leaves from first, -1 left, 1 right
uniform vec2 u_gap;      // backdrop: top and bottom of the free space, px
uniform vec3 u_mouse;    // backdrop: x, y, strength

out vec4 outColor;

//#include <patterns>

vec3 toSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

// 1 where the cover still stands.
float standing(vec2 p, out float edge) {
  edge = 0.0;
  float across = u_side < 0.0 ? p.x / u_size.x : 1.0 - p.x / u_size.x;
  if (u_kind == 0) {
    // The columns of digits drop out, each when it feels like it.
    float col = floor(p.x / 12.0);
    float start = 0.42 * across + 0.24 * hash(vec2(col, 3.0));
    float fall = clamp((u_t - start) / 0.34, 0.0, 1.0);
    float y = fall * fall * (u_size.y + 80.0);
    float cell = floor(p.y / 16.0) * 16.0;
    edge = (1.0 - smoothstep(0.0, 110.0, cell - y)) * step(0.001, fall);
    return step(y, cell + 0.5);
  }
  if (u_kind == 1) {
    // Dithers away in fat pixels.
    vec2 q = floor(p / 14.0);
    float n = 0.5 + 0.5 * snoise(q * 0.09);
    float d = (u_t * 1.75 - across * 0.55 - n * 0.2);
    return step(d, bayer8(q) + 0.001);
  }
  if (u_kind == 2) {
    // Drains like water off terrain, contour by contour.
    float h = 0.5 + 0.5 * fbm(p * 0.0024 + 4.0);
    float level = u_t * 1.7 - across * 0.5 - 0.1;
    float d = h - level;
    edge = 1.0 - smoothstep(0.0, 0.035, d);
    return step(0.0, d);
  }
  // Printed dots shrink to nothing.
  const float CELL = 22.0;
  float ca = 0.866, sa = 0.5;
  vec2 r = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
  vec2 cell = floor(r / CELL);
  vec2 f = fract(r / CELL) - 0.5;
  vec2 mid = (cell + 0.5) * CELL;
  float mx = mid.x * ca + mid.y * sa;
  float a = u_side < 0.0 ? mx / u_size.x : 1.0 - mx / u_size.x;
  float rad = 0.78 * (1.0 - clamp((u_t - 0.5 * a) / 0.48, 0.0, 1.0));
  return 1.0 - smoothstep(rad - 0.03, rad + 0.03, length(f));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_size.y * u_dpr - gl_FragCoord.y) / u_dpr;
  float breath = 0.5 + 0.5 * sin(u_time * 6.2831853 / 9.0);
  if (u_mode == 1) {
    float edge;
    float on = standing(p, edge);
    if (on < 0.004) discard;
    vec3 col = pattern(u_kind, p, breath, 1.0);
    if (u_kind == 0) col = mix(col, u_pal[1] * 1.3, edge * step(0.06, length(col - u_pal[0])) );
    if (u_kind == 2) col = mix(col, u_pal[2], edge);
    outColor = vec4(toSrgb(clamp(col, 0.0, 1.0)) * on, on);
    return;
  }
  // The pointer presses a dimple into the texture.
  vec2 v = p - u_mouse.xy;
  float g = exp(-dot(v, v) / (2.0 * 90.0 * 90.0)) * u_mouse.z;
  p -= v * g * 0.55;
  float gap = smoothstep(u_gap.x - 10.0, u_gap.x + 70.0, p.y) * (1.0 - smoothstep(u_gap.y - 70.0, u_gap.y + 10.0, p.y));
  gap = max(gap * step(60.0, u_gap.y - u_gap.x), g * 0.5);
  vec3 full = pattern(u_kind, p, breath, 1.0);
  outColor = vec4(toSrgb(mix(u_pal[0], full, mix(0.13, 1.0, gap))), 1.0);
}
