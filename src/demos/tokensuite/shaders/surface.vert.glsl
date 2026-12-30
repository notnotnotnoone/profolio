varying vec3 vWorld, vNormal2, vView, vLocal, vLocalNormal;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec4 p = viewMatrix * w;
  vWorld = w.xyz;
  vLocal = position;
  vLocalNormal = normal;
  vNormal2 = normalMatrix * normal;
  vView = -p.xyz;
  gl_Position = projectionMatrix * p;
}
