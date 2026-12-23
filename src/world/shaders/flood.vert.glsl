varying vec2 v_uv;
void main() {
  v_uv = uv;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
