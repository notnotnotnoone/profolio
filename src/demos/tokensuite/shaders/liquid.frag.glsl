// The plan itself: hot at the surface, deeper below, with slow currents and bubbles.
uniform float time, top, power;
uniform sampler2D noise;
varying vec3 vWorld, vNormal2, vView, vLocal;
const vec3 DEEP = vec3(0.42, 0.028, 0.0);
const vec3 MID = vec3(1.15, 0.15, 0.003);
const vec3 HOT = vec3(1.9, 0.43, 0.025);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  float a = atan(vLocal.x, vLocal.z);
  float y = vWorld.y;
  float depth = top - y;
  float core = pow(max(dot(normalize(vNormal2), normalize(vView)), 0.0), 1.35);

  float n1 = texture2D(noise, vec2(a * 0.159 + time * 0.006, y * 0.11 - time * 0.016)).r;
  float n2 = texture2D(noise, vec2(a * 0.318 - time * 0.011 + n1 * 0.12, y * 0.19 - time * 0.03)).g;
  float current = smoothstep(0.36, 0.68, n1 * 0.5 + n2 * 0.5);
  vec3 c = mix(DEEP, MID, core * (0.55 + 0.45 * smoothstep(0.0, 2.2, y)));
  c = mix(c, HOT, current * current * 0.5 * core);
  c += HOT * 0.75 * exp(-depth * 7.0) * (0.35 + core) + MID * 0.5 * exp(-depth * 1.7);

  for (int k = 0; k < 2; k++) {
    float q = float(k);
    float across = 6.0 + q * 4.0;
    float up = 1.6 + q * 0.7;
    float col = floor(a * across);
    float r = hash(vec2(col, q * 9.0 + 1.0));
    float rise = (y - time * (0.22 + r * 0.3)) * up + r * 9.0;
    vec2 cell = vec2(col, floor(rise));
    vec2 p = vec2((fract(a * across) - 0.5) / across * 1.6, (fract(rise) - 0.5) / up);
    p -= vec2((hash(cell + 5.0) - 0.5) * 0.7 / across, (hash(cell + 9.0) - 0.5) * 0.3);
    float size = 0.018 + 0.03 * hash(cell + 2.0);
    float l = length(p);
    float bubble = smoothstep(size, size * 0.75, l) * 0.22 + smoothstep(size * 0.28, 0.0, abs(l - size * 0.82)) * 0.5;
    c += HOT * step(0.52, hash(cell + q * 31.0)) * bubble * core * smoothstep(0.0, 0.2, depth);
  }
  gl_FragColor = vec4(c * power, 1.0);
}
