// The shadow a hanging card throws on the page and on whatever has already landed under it.
precision highp float;
uniform vec2 u_half;   // half the card, px
uniform float u_soft;  // px
uniform float u_dark;
varying vec2 v_at;     // px from the middle

void main() {
  vec2 k = 1.0 - smoothstep(-u_soft, u_soft, abs(v_at) - u_half);
  gl_FragColor = vec4(0.05, 0.03, 0.02, u_dark * k.x * k.y);
}
