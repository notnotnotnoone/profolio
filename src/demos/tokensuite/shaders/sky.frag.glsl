// Night, with a little of the tank's warmth on the horizon and some stars.
varying vec2 u;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }

void main() {
  float y = (u.y - 0.5) * 50.0;
  vec3 c = mix(vec3(0.02, 0.019, 0.036), vec3(0.0024, 0.0024, 0.005), smoothstep(-1.0, 13.0, y));
  c += vec3(0.05, 0.018, 0.006) * exp(-max(y, 0.0) * 0.42) * exp(-pow((u.x - 0.5) * 6.0, 2.0));
  vec2 g = vec2(u.x * 120.0, y) * 2.1;
  vec2 cell = floor(g);
  float r = hash(cell);
  vec2 off = vec2(hash(cell + 7.0), hash(cell + 3.0)) * 0.6 - 0.3;
  float star = step(0.9, r) * smoothstep(0.075, 0.0, length(fract(g) - 0.5 - off)) * (r - 0.88) * 6.0;
  c += vec3(0.55, 0.6, 0.8) * star * smoothstep(3.0, 9.0, y);
  gl_FragColor = vec4(c, 1.0);
}
