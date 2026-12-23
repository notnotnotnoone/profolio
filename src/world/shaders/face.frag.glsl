// One word's texture, painted flat into a render target for the finale's blocks.
precision highp float;
precision highp int;
uniform int u_kind;
uniform vec3 u_pal[5];
uniform vec2 u_size;
uniform float u_time;
uniform float u_dpr;
uniform float u_vivid;
varying vec2 v_uv;

//#include <patterns>

void main() {
  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y) * u_size;
  float breath = 0.5 + 0.5 * sin(u_time * 6.2831853 / 9.0);
  gl_FragColor = vec4(clamp(pattern(u_kind, p, breath, 1.0), 0.0, 1.0), 1.0);
}
