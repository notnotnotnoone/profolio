// Clear glass: bright at the edges, with a few long reflections.
uniform vec3 tint;
uniform float strength;
varying vec3 vNormal2, vView, vLocalNormal;
void main() {
  float edge = 1.0 - abs(dot(normalize(vNormal2), normalize(vView)));
  float a = atan(vLocalNormal.x, vLocalNormal.z);
  float streak = smoothstep(0.07, 0.0, abs(a + 0.72)) * 0.55 + smoothstep(0.02, 0.0, abs(a + 0.56)) * 0.4 + smoothstep(0.035, 0.0, abs(a - 0.86)) * 0.35;
  gl_FragColor = vec4(tint * strength * (pow(edge, 3.2) * 1.1 + 0.018 + streak * 0.22), 1.0);
}
