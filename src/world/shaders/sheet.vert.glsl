// A sheet of printed stock: flat, rippling, bent round the ring, or a card with real thickness.
// position.xy is -0.5..0.5, y down; position.z is -0.5 on the back face, 0.5 on the front.
// The bend here must match sheetPoint() in flight.ts.
attribute vec2 a_wall;  // which way a cut edge faces; 0 on the two printed faces

uniform vec3 u_pos;
uniform mat3 u_rot;
uniform vec4 u_shape;   // len, wid, kappa, climb
uniform float u_warp;   // how unevenly the bend is shared along the sheet
uniform float u_thick;  // px
uniform vec3 u_wave;    // ripple px, phase, whip px (a travelling bend while flying in)
uniform float u_time;

varying vec2 v_p;       // px from the sheet's top-left, y down
varying vec3 v_world;
varying vec3 v_normal;
varying float v_wall;
varying float v_face;

void main() {
  float s = position.x * u_shape.x;
  float v = position.y * u_shape.y;
  v_p = (position.xy + 0.5) * u_shape.xy;
  v_face = position.z;
  v_wall = dot(abs(a_wall), vec2(1.0));

  float k1 = 0.0046, k2 = 0.0105, k3 = 3.4 / u_shape.x;
  float w1 = s * k1 + u_time * 0.9 + u_wave.y;
  float w2 = s * k2 - u_time * 0.7 + v * 0.005 + u_wave.y * 1.7;
  float w3 = s * k3 + u_wave.y;
  float lift = u_wave.x * (0.65 * sin(w1) + 0.35 * sin(w2)) + u_wave.z * sin(w3) + position.z * u_thick;
  float slope = u_wave.x * (0.65 * k1 * cos(w1) + 0.35 * k2 * cos(w2)) + u_wave.z * k3 * cos(w3);

  // Walk out from the middle along the bend.
  float x = 0.0, z = 0.0;
  for (int i = 0; i < 8; i++) {
    float q = s * (float(i) + 0.5) / 8.0;
    float t = u_shape.z * (q + u_warp * q * q / u_shape.x);
    x += cos(t);
    z -= sin(t);
  }
  x *= s / 8.0;
  z *= s / 8.0;
  float a = u_shape.z * (s + u_warp * s * s / u_shape.x);
  x += sin(a) * lift;
  z += cos(a) * lift;

  vec3 q = u_rot * vec3(x, v + s * u_shape.w, z) + u_pos;
  float b = a - atan(slope);
  vec3 n = v_wall > 0.5 ? vec3(cos(b) * a_wall.x, a_wall.y, -sin(b) * a_wall.x) : vec3(sin(b), 0.0, cos(b));
  n = u_rot * n;
  v_normal = vec3(n.x, -n.y, n.z);
  v_world = vec3(q.x, -q.y, q.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(v_world, 1.0);
}
