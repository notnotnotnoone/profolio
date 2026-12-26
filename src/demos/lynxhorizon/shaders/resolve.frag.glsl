#version 300 es
// Averages the accumulated samples (alpha counts them) onto the canvas.
precision highp float;
uniform sampler2D t;
uniform vec2 r;     // canvas pixels per whole texture
uniform vec2 edge;  // the last drawn texel's centre: beyond it lie leftovers from a larger picture
out vec4 o;
void main() {
  vec4 c = texture(t, min(gl_FragCoord.xy / r, edge));
  o = vec4(c.rgb / c.a, 1.0);
}
