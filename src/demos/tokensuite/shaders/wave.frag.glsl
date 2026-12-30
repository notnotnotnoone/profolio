// The ring of light that runs out over the ground when the power lands.
uniform float q;
varying vec2 u;
void main() {
  float r = length(u * 2.0 - 1.0);
  float e = 1.0 - pow(1.0 - q, 3.0);
  float k = smoothstep(0.16, 0.0, abs(r - e * 0.92)) * 0.8 + smoothstep(e, 0.0, r) * 0.25;
  gl_FragColor = vec4(vec3(2.2, 0.75, 0.14) * k * pow(1.0 - q, 1.6) * step(0.001, q) * step(r, 1.0), 1.0);
}
