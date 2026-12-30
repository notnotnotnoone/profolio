varying vec2 u;
void main() {
  u = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
