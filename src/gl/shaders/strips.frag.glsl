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
uniform float u_vivid;        // 0 quiet strip, 1 full-strength ink

out vec4 outColor;

//#include <patterns>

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
  vec3 col = pattern(u_kind, p, breath, calm);
  outColor = vec4(toSrgb(col), 1.0);
}
