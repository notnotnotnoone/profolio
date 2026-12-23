// A sheet of printed stock: flat, rippling, or bent round the ring. position.xy is -0.5..0.5, y down.
uniform vec3 u_pos;
uniform vec4 u_shape;   // len, wid, kappa, climb
uniform vec2 u_turn;    // heading, roll (radians)
uniform vec3 u_wave;    // ripple px, phase, whip px (a travelling bend while flying in)
uniform float u_time;

varying vec2 v_p;       // px from the sheet's top-left, y down
varying vec3 v_world;
varying vec3 v_normal;

void main() {
  float s = position.x * u_shape.x;
  float v = position.y * u_shape.y;
  v_p = (position.xy + 0.5) * u_shape.xy;

  float k1 = 0.0046, k2 = 0.0105, k3 = 3.4 / u_shape.x;
  float w1 = s * k1 + u_time * 0.9 + u_wave.y;
  float w2 = s * k2 - u_time * 0.7 + v * 0.005 + u_wave.y * 1.7;
  float w3 = s * k3 + u_wave.y;
  float lift = u_wave.x * (0.65 * sin(w1) + 0.35 * sin(w2)) + u_wave.z * sin(w3);
  float slope = u_wave.x * (0.65 * k1 * cos(w1) + 0.35 * k2 * cos(w2)) + u_wave.z * k3 * cos(w3);

  float kappa = u_shape.z;
  float a = kappa * s;
  float x = kappa < 1e-6 ? s : sin(a) / kappa;
  float z = kappa < 1e-6 ? 0.0 : -(1.0 - cos(a)) / kappa;
  x += sin(a) * lift;
  z += cos(a) * lift;
  float y = v + s * u_shape.w;

  float cr = cos(u_turn.y), sr = sin(u_turn.y);
  vec2 xy = vec2(x * cr - y * sr, x * sr + y * cr);
  float ch = cos(u_turn.x), sh = sin(u_turn.x);
  vec3 q = vec3(xy.x * ch + z * sh, xy.y, -xy.x * sh + z * ch) + u_pos;

  float b = a - atan(slope);
  vec3 n = vec3(sin(b), 0.0, cos(b));
  v_normal = vec3(n.x * ch + n.z * sh, 0.0, -n.x * sh + n.z * ch);
  v_world = vec3(q.x, -q.y, q.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(v_world, 1.0);
}
