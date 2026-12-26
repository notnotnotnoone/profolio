uniform vec2 u_half;
uniform vec2 u_mid;    // px, y down
uniform float u_soft;
varying vec2 v_at;

void main() {
  v_at = position.xy * 2.0 * (u_half + u_soft);
  gl_Position = projectionMatrix * viewMatrix * vec4(u_mid.x + v_at.x, v_at.y - u_mid.y, 1.5, 1.0);
}
