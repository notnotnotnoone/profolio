#version 300 es
precision highp float;
precision highp int;

// One closed strip per draw call. Colors are in linear light; we encode to sRGB at the end.
uniform int u_kind;     // 0 digits matrix, 1 Bayer 8x8 dither, 2 calendar of days, 3 words being finished, 4 halftone chart, 5 brick wall, 6 windows at night
uniform vec3 u_pal[5];  // [0] is the strip's ground, [1..4] are inks
uniform vec2 u_origin;  // strip bottom-left in device px (gl_FragCoord space)
uniform vec2 u_size;    // strip size in CSS px
uniform float u_dpr;
uniform float u_time;   // seconds
uniform vec2 u_canvas;  // canvas size in CSS px
uniform int u_feelStrip;      // texture of the strip being touched (matches u_kind), -1 none
uniform int u_feelMode;       // 0 idle, 1 bog, 2 splash
uniform float u_feelProgress; // bog depth 0..1
uniform vec2 u_feelPos;       // cursor as 0..1 of the canvas, y down
uniform float u_splashT;      // splash elapsed 0..1
// Swirling edges (seams.ts): seam x (canvas CSS px), amplitude px, phase, cut (1) or not (0).
// Amplitude 0 means a straight, settled edge and costs nothing.
uniform vec4 u_edgeL;
uniform vec4 u_edgeR;
uniform vec4 u_bend;          // how far each edge is bowed (left, right, px), where it was struck and its length (px)
uniform float u_sway;         // px the middle of the strip trails behind
uniform float u_life;         // 0 as the opening left it, 1 idling
uniform float u_vivid;        // 0 quiet strip, 1 full-strength ink

out vec4 outColor;

//#include <patterns>

//#include <touch>
//#include <edge>

// The texture is the fluid; we only move where it is sampled. No colors are ever blended between strips.
vec2 warp(vec2 p, vec2 c) {
  if (u_feelStrip != u_kind || u_feelMode == 0) return p;
  return u_feelMode == 1 ? bog(p, c, u_feelProgress) : burst(p, c, u_splashT, 460.0);
}

// 1 where this strip owns the pixel, 0 where the neighbor does. A hard step, never a blend:
// two strips evaluate the same edge with opposite tests, so each pixel belongs to exactly one.
float ownership(vec2 c) {
  float own = 1.0;
  if (u_edgeL.w > 0.5) own *= step(u_edgeL.x + seamOffset(vec4(u_edgeL.yz, u_bend.x, 0.0), u_bend.zw, c.y), c.x);
  if (u_edgeR.w > 0.5) own *= 1.0 - step(u_edgeR.x + seamOffset(vec4(u_edgeR.yz, u_bend.y, 0.0), u_bend.zw, c.y), c.x);
  return own;
}

vec3 toSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec2 c = vec2(gl_FragCoord.x / u_dpr, u_canvas.y - gl_FragCoord.y / u_dpr); // canvas CSS px, y down
  if (ownership(c) < 0.5) discard;
  vec2 px = (gl_FragCoord.xy - u_origin) / u_dpr;
  vec2 local = vec2(px.x, u_size.y - px.y); // CSS px, y down from the strip's top
  vec2 stripTL = vec2(u_origin.x / u_dpr, u_canvas.y - u_origin.y / u_dpr - u_size.y); // strip top-left in canvas CSS px
  vec2 p = swayed(warp(local, u_feelPos * u_canvas - stripTL), u_sway, u_size.y) + air(c);
  float breath = breathing();
  // The index, name and rail run down the strip's centre: keep the texture quieter there.
  float calm = mix(0.35, 1.0, smoothstep(8.0, 30.0, abs(local.x - u_size.x * 0.5)));
  vec3 col = pattern(u_kind, p, breath, calm);
  outColor = vec4(toSrgb(col), 1.0);
}
