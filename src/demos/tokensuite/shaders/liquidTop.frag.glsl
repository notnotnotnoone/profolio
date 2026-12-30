uniform float time, power;
uniform sampler2D noise;
varying vec3 vLocal;
void main() {
  float r = length(vLocal.xy) / 1.55;
  float a = texture2D(noise, vLocal.xy * 0.13 + time * 0.012).r;
  float b = texture2D(noise, vLocal.xy * 0.24 - time * 0.017).g;
  float ripple = smoothstep(0.12, 0.0, abs(a - b));
  gl_FragColor = vec4(mix(vec3(1.35, 0.24, 0.01), vec3(2.5, 0.72, 0.07), ripple * 0.6 + smoothstep(0.88, 1.0, r) * 0.5) * power, 1.0);
}
