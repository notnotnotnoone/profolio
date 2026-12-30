#version 300 es
precision highp float;
precision highp int;

// One project's texture on its own canvas, in one of two jobs:
//   u_mode 0  backdrop: quiet behind text, full strength inside the open gap (u_gap)
//   u_mode 1  sheet: stands in front of a panel in the deck (the canvas is the whole deck), and
//             tears away the way that texture would
uniform int u_kind;
uniform vec3 u_pal[5];
uniform vec2 u_size;     // backdrop: the canvas. sheet: the column, live
uniform float u_dpr;
uniform float u_time;
uniform float u_vivid;
uniform int u_mode;
uniform vec2 u_gap;      // backdrop: top and bottom of the free space, px
uniform vec3 u_mouse;    // backdrop: x, y, strength

uniform vec2 u_canvas;   // sheet: the canvas, CSS px
uniform int u_axis;      // sheet: 0 the columns stand in a row, 1 they are stacked
uniform vec2 u_at;       // sheet: the column's top left
uniform vec2 u_tex;      // sheet: where the texture's own top left is
uniform float u_tear;    // sheet: 0 whole .. 1 gone
uniform vec3 u_from;     // sheet: where the tear starts along the row, how far it has to go, and its place across
uniform float u_calm;    // sheet: 1 keeps the strip's quiet centre line
uniform float u_sway;
uniform float u_life;
uniform vec4 u_edgeA;    // sheet: its two edges (see edge.glsl)
uniform vec4 u_edgeB;
uniform vec2 u_hit;
uniform vec4 u_touch;    // sheet: where it was struck (texture px), bog depth, burst time 0..1
uniform int u_under;     // sheet: 1 lies under the opening panel's, and shows where that has torn

out vec4 outColor;

//#include <patterns>
//#include <touch>
//#include <edge>

vec3 toSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

// How far the tear has got at a place in the deck, 0..1. It spreads from where the strip stood, and
// is ahead along the line it was struck on.
float torn(vec2 c) {
  vec2 q = u_axis == 0 ? c : c.yx;
  float off = (q.y - u_from.z) / (u_axis == 0 ? u_canvas.y : u_canvas.x);
  float across = clamp(abs(q.x - u_from.x) / u_from.y + 0.35 * off * off, 0.0, 1.0);
  return clamp((u_tear - 0.6 * across) / 0.4, 0.0, 1.0);
}

// 1 where the sheet still stands. p is in the texture, c in the deck.
float standing(vec2 p, vec2 c, out float edge) {
  edge = 0.0;
  if (u_tear <= 0.0) return 1.0;
  if (u_kind == 0) {
    // The columns of digits drop out, each when it feels like it.
    float col = floor(p.x / 12.0);
    float go = torn(vec2(c.x, u_axis == 0 ? u_from.z : c.y));
    float fall = clamp(go * 1.45 - 0.45 * hash(vec2(col, 3.0)), 0.0, 1.0);
    float y = fall * fall * (u_size.y + 80.0);
    float cell = floor(p.y / 16.0) * 16.0 - p.y + c.y - u_at.y;
    edge = (1.0 - smoothstep(0.0, 150.0, cell - y)) * step(0.001, fall);
    return step(y, cell + 0.5) * (1.0 - step(1.0, fall));
  }
  float q = torn(c);
  if (u_kind == 1) {
    // Breaks up in fat pixels, clump by clump.
    vec2 k = floor(p / 14.0);
    float n = 0.5 + 0.5 * snoise(k * 0.09);
    return step(q * 1.32 - n * 0.32, bayer8(k) + 0.0005);
  }
  if (u_kind == 2) {
    // The days go one at a time, each shrinking away. They drift with the pattern.
    vec2 k = vec2(p.x, p.y + u_time * 2.0) / DAY;
    vec2 off = fract(k) - 0.5;
    float go = torn(c - off * DAY);
    float half_ = 0.56 * (1.0 - clamp(go * 1.4 - 0.4 * hash(floor(k)), 0.0, 1.0));
    return 1.0 - smoothstep(half_ - 0.05, half_ + 0.05, max(abs(off.x), abs(off.y)));
  }
  if (u_kind == 3) {
    // Deleted line by line, behind an amber caret.
    float row = floor((p.y + u_time * 2.0) / LINE);
    float d = 0.5 - (q * 1.3 - 0.3 * hash(vec2(row, 5.0)));
    edge = step(0.001, q) * (1.0 - smoothstep(0.0, 0.03, d));
    return step(0.0, d);
  }
  if (u_kind == 5) {
    // Knocked out brick by brick.
    vec2 k = brickAt(p);
    vec2 off = p - brickMid(k);
    float go = clamp(torn(c - off) * 1.4 - 0.4 * hash(k), 0.0, 1.0);
    vec2 left_ = BRICK * 0.51 * (1.0 - go);
    return step(abs(off.x), left_.x) * step(abs(off.y), left_.y) * (1.0 - step(1.0, go));
  }
  if (u_kind == 6) {
    // Blinds going up, one window at a time.
    vec2 k = floor(p / PANE);
    float off = p.y - (k.y + 0.5) * PANE.y;
    float go = clamp(torn(vec2(c.x, c.y - off)) * 1.4 - 0.4 * hash(k), 0.0, 1.0);
    return step(off + 0.5 * PANE.y, PANE.y * (1.0 - go) + 0.01) * (1.0 - step(1.0, go));
  }
  // Printed dots shrink to nothing.
  const float CELL = 22.0;
  float ca = 0.866, sa = 0.5;
  vec2 r = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
  vec2 f = fract(r / CELL) - 0.5;
  vec2 m = (floor(r / CELL) + 0.5) * CELL;
  vec2 mid = vec2(m.x * ca + m.y * sa, m.y * ca - m.x * sa);
  float rad = 0.78 * (1.0 - torn(c + mid - p));
  return 1.0 - smoothstep(rad - 0.03, rad + 0.03, length(f));
}

void sheet() {
  vec2 c = vec2(gl_FragCoord.x, u_canvas.y * u_dpr - gl_FragCoord.y) / u_dpr;
  vec2 q = u_axis == 0 ? c : c.yx;
  vec2 at = u_axis == 0 ? u_at : u_at.yx;
  float span = u_axis == 0 ? u_size.x : u_size.y;
  float a = seamOffset(u_edgeA, u_hit, q.y);
  float b = seamOffset(u_edgeB, u_hit, q.y);
  // Stacked, the strips have no texture to spare for the panel's edge: only swell outward.
  if (u_axis == 1) { a = min(a, 0.0); b = max(b, 0.0); }
  // The opening sheet lets go of its overhang once it tears: have something standing behind it.
  if (u_under == 1) {
    if (u_edgeA.w != 0.0) a = min(a, 0.0);
    if (u_edgeB.w != 0.0) b = max(b, 0.0);
  }
  if (q.x < at.x + a || q.x >= at.x + span + b) discard;
  vec2 p = c - u_tex;
  p = bog(p, u_touch.xy, u_touch.z);
  p = burst(p, u_touch.xy, u_touch.w, 900.0);
  p = swayed(p, u_sway, u_size.y) + air(c);
  // Where it bows out over its neighbour it goes in one piece: crumbs out there read as dirt.
  if ((q.x < at.x || q.x >= at.x + span) && torn(c) > 0.05) discard;
  float edge;
  float on = standing(p, c, edge);
  if (on < 0.004) discard;
  float calm = mix(1.0, mix(0.35, 1.0, smoothstep(8.0, 30.0, abs(c.x - u_at.x - u_size.x * 0.5))), u_calm);
  vec3 col = pattern(u_kind, p, breathing(), calm);
  if (u_kind == 0) col = mix(col, u_pal[1] * 1.3, edge * step(0.06, length(col - u_pal[0])));
  if (u_kind == 3) col = mix(col, u_pal[1], edge);
  outColor = vec4(toSrgb(clamp(col, 0.0, 1.0)) * on, on);
}

void main() {
  if (u_mode == 1) {
    sheet();
    return;
  }
  vec2 p = vec2(gl_FragCoord.x, u_size.y * u_dpr - gl_FragCoord.y) / u_dpr;
  float breath = 0.5 + 0.5 * sin(u_time * 6.2831853 / 9.0);
  // The pointer presses a dimple into the texture.
  vec2 v = p - u_mouse.xy;
  float g = exp(-dot(v, v) / (2.0 * 90.0 * 90.0)) * u_mouse.z;
  p -= v * g * 0.55;
  float gap = smoothstep(u_gap.x - 10.0, u_gap.x + 70.0, p.y) * (1.0 - smoothstep(u_gap.y - 70.0, u_gap.y + 10.0, p.y));
  gap = max(gap * step(60.0, u_gap.y - u_gap.x), g * 0.5);
  vec3 full = pattern(u_kind, p, breath, 1.0);
  outColor = vec4(toSrgb(mix(u_pal[0], full, mix(u_kind == 3 ? 0.03 : 0.13, 1.0, gap))), 1.0);
}
