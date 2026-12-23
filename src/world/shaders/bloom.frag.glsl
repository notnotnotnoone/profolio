// One separable blur step; the first pass also keeps only what is brighter than white.
precision highp float;
uniform sampler2D u_src;
uniform vec2 u_step;
uniform float u_cut;
varying vec2 v_uv;
vec3 take(vec2 uv) {
  vec3 c = min(texture2D(u_src, uv).rgb, 6.0);
  return u_cut > 0.5 ? max(c - 0.92, 0.0) : c;
}
void main() {
  vec3 s = take(v_uv) * 0.2270270;
  s += (take(v_uv + u_step * 1.3846154) + take(v_uv - u_step * 1.3846154)) * 0.3162162;
  s += (take(v_uv + u_step * 3.2307692) + take(v_uv - u_step * 3.2307692)) * 0.0702703;
  gl_FragColor = vec4(s, 1.0);
}
