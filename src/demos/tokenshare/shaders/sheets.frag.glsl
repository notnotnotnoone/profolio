// Upright sheets of acrylic on a studio floor, one per week, ray traced. The renderer puts #version and
// the sheet layout (ROWS, WEEKS, PITCH, HALF) in front of this.
// Each scene function is called from one place and loops start at Z (always 0): ANGLE's D3D compiler
// inlines every call site and unrolls every fixed loop, which costs seconds.
precision highp float;
precision highp int;
out vec4 outColor;

uniform vec2 R;            // canvas, device px
uniform vec2 J;            // sub-pixel jitter and picture shift, device px
uniform vec2 Q;            // jitter of the light, for soft shadows
uniform vec3 ro, U, V, W;  // camera
uniform float X[WEEKS];    // where each week stands
uniform float ZM;
uniform int Z;
uniform highp sampler2D D; // two texels per sheet: four cumulative tops; then the last top, height off the floor, -, glow
uniform sampler2D PRINT_FAR, PRINT_NEAR;
uniform vec2 EXTENT_FAR, EXTENT_NEAR;
uniform float TH, DZ, HT;  // half thickness, half depth, height of a sheet
uniform float SO;          // 1 = solid colour, 0 = glass
uniform float RZ[ROWS];    // where each plan stands
uniform float AZ;

const float RADIUS = 0.085;
const vec3 CLEAR = vec3(0.80, 0.80, 0.84);
const vec3 PERSON[5] = vec3[5](vec3(1.0, 0.27, 0.015), vec3(0.32, 0.12, 1.0), vec3(1.0, 0.03, 0.24), vec3(0.30, 0.78, 0.01), vec3(0.01, 0.32, 1.0));

// What fills a sheet at height y (0..1): colour, and 0 in alpha where it is clear.
vec4 segment(float y, vec4 a, float top, int row) {
  int k = y < a.x ? 0 : y < a.y ? 1 : y < a.z ? 2 : y < a.w ? 3 : y < top ? 4 : 5;
  if (k == 5) return vec4(CLEAR, 0.0);
  int who = k == 0 ? row : (k <= row ? k - 1 : k);
  return vec4(PERSON[who], 1.0);
}

float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Which sheets of a plan a ray can touch: x = first, y = last, or y < x for none.
ivec2 span(vec3 p, vec3 d, float z) {
  vec3 b = vec3(HALF + 0.1, HT * 0.5 + 0.35, DZ + 0.01);
  vec3 c = p - vec3(0.0, HT * 0.5 + 0.35, z);
  vec3 iv = 1.0 / d;
  vec3 a = -c * iv, k = abs(iv) * b;
  vec3 u = a - k, v = a + k;
  float n = max(max(u.x, max(u.y, u.z)), 0.0), f = min(v.x, min(v.y, v.z));
  if (n > f) return ivec2(1, 0);
  float g = (p.x + d.x * n + HALF) / PITCH, h = (p.x + d.x * f + HALF) / PITCH;
  return ivec2(clamp(int(floor(min(g, h) - 1.2)), 0, WEEKS - 1), clamp(int(ceil(max(g, h) + 1.2)), 0, WEEKS - 1));
}

// The light that gets from p to the lamp through the coloured sheets.
vec3 light(vec3 p, vec3 l) {
  vec3 through = vec3(1.0);
  for (int r = Z; r < ROWS; r++) {
    float z = RZ[r];
    ivec2 s = span(p, l, z);
    for (int i = s.x; i <= s.y; i++) {
      float t = (X[i] - p.x) / l.x;
      if (t < 0.0) continue;
      vec3 q = p + l * t;
      vec4 a = texelFetch(D, ivec2(i, r * 2), 0), b = texelFetch(D, ivec2(i, r * 2 + 1), 0);
      float d = roundRect(vec2(q.y - b.y - HT * 0.5, q.z - z), vec2(HT * 0.5, DZ), RADIUS);
      if (d > 0.0) continue;
      vec4 c = segment((q.y - b.y) / HT, a, b.x, r);
      float edge = smoothstep(-0.045, 0.0, d);
      through *= mix(mix(vec3(0.955), mix(vec3(1.0), c.rgb * 1.1 + 0.10, 0.50), c.a), vec3(0.72), edge * 0.5);
    }
  }
  return max(through, vec3(0.05));
}

float print(sampler2D s, vec2 p, vec2 extent) {
  float ink = texture(s, p / extent * 0.5 + 0.5).a;
  return any(greaterThan(abs(p), extent)) ? 0.0 : ink;
}

vec3 floorColor(vec3 p) {
  vec3 l = normalize(vec3(-0.62 + Q.x * 0.05, 1.15, -0.52 + Q.y * 0.05));
  vec3 lit = light(p + vec3(0.0, 0.002, 0.0), l);
  vec2 q = abs(p.xz) - vec2(HALF, AZ);
  float ao = 1.0 - 0.18 * exp(-max(max(q.x, q.y), 0.0) * 3.0);
  // Both prints are sampled always, so the mipmap choice has its derivatives everywhere.
  float farInk = print(PRINT_FAR, p.xz, EXTENT_FAR), nearInk = print(PRINT_NEAR, p.xz, EXTENT_NEAR);
  float ink = SO > 0.5 ? farInk * smoothstep(0.55, 0.95, SO) : nearInk * smoothstep(0.45, 0.05, SO);
  return vec3(0.86, 0.855, 0.865) * (lit * 0.86 + 0.14) * ao * (1.0 - 0.86 * ink);
}

void main() {
  vec2 uv = (2.0 * (gl_FragCoord.xy + J) - R) * ZM / R.y;
  vec3 rd = normalize(uv.x * U + uv.y * V + 3.6 * W);
  vec3 through = vec3(1.0), c = vec3(0.0);
  float floorAt = rd.y < 0.0 ? -ro.y / rd.y : 1e9;

  for (int rn = Z; rn < ROWS; rn++) {
    int r = rd.z < 0.0 ? rn : ROWS - 1 - rn;
    float z = RZ[r];
    ivec2 sp = span(ro, rd, z);
    for (int n = 0; n <= sp.y - sp.x; n++) {
      int i = rd.x > 0.0 ? sp.x + n : sp.y - n;
      vec4 da = texelFetch(D, ivec2(i, r * 2), 0), db = texelFetch(D, ivec2(i, r * 2 + 1), 0);
      vec3 b = vec3(TH, HT * 0.5, DZ), oo = ro - vec3(X[i], HT * 0.5 + db.y, z);
      vec3 iv = 1.0 / rd, a = -oo * iv, k = abs(iv) * b, t1 = a - k, t2 = a + k;
      float tn = max(t1.x, max(t1.y, t1.z)), tf = min(t2.x, min(t2.y, t2.z));
      if (tn > tf || tf < 0.0 || tn > floorAt) continue;
      tf = min(tf, floorAt);
      vec3 m = oo + rd * (tn + tf) * 0.5;
      float d = roundRect(m.yz, b.yz, RADIUS);
      if (d > 0.0) continue;
      float len = min((tf - tn) / (2.0 * TH), 7.0);
      bool side = t1.x >= max(t1.y, t1.z);
      float y = (m.y + HT * 0.5) / HT;
      vec4 s = segment(y, da, db.x, r);
      float edge = side ? smoothstep(-0.050, -0.005, d) : 1.0;
      vec3 tint = exp(-(1.0 - mix(s.rgb, s.rgb * 0.93 + 0.05, s.a)) * mix(0.055, 0.34, s.a) * len * 1.25);
      vec3 glow = mix(vec3(0.012), s.rgb * (0.10 + 0.05 * y), s.a);
      float fresnel = 0.035 + 0.9 * pow(1.0 - abs(rd.x), 6.0);
      vec3 rf = reflect(rd, vec3(-sign(rd.x), 0.0, 0.0));
      float sky = 0.75 + 0.5 * smoothstep(0.0, 0.9, rf.y) + 1.1 * smoothstep(0.10, 0.0, abs(rf.z * 0.9 + rf.y * 0.35 - 0.05) - 0.05);
      vec3 cc = glow + (side ? fresnel * sky * mix(0.55 * (1.0 - 0.6 * SO), 1.0 - SO, s.a) * vec3(0.95, 0.96, 1.0) : vec3(0.0));
      // The engraved scale: a tick each 10%, longer at the half, near the front edge; and a line where colours meet.
      if (side) {
        float g = abs(fract(y * 10.0 + 0.5) - 0.5) * HT * 0.1, tickLen = abs(y - 0.5) < 0.05 ? 0.30 : 0.16;
        float tick = (1.0 - SO) * smoothstep(0.010, 0.004, g) * step(DZ - tickLen, m.z) * step(m.z, DZ - 0.07) * step(0.05, y) * step(y, 0.95);
        cc += tick * 0.30;
        vec4 e4 = abs(da - y);
        float line = min(min(e4.x, e4.y), min(min(e4.z, e4.w), abs(db.x - y))) * HT;
        cc += smoothstep(0.014, 0.004, line) * 0.22 * (1.0 - SO) * step(0.01, db.x);
      }
      float solid = SO * s.a * 0.93;
      if (solid > 0.0) {
        vec3 hc = mix(s.rgb, vec3(1.0), 0.045) * (side ? 0.84 + 0.22 * y : t1.y > t1.z ? 1.35 : 1.06);
        c += through * hc * solid;
        through *= 1.0 - solid;
      }
      if (edge > 0.0) {
        vec3 ec = mix(vec3(0.93, 0.94, 0.97), mix(s.rgb, vec3(1.0), 0.10) * 1.12, s.a);
        float al = edge * mix(mix(0.42, 0.15, SO), 0.92, s.a);
        if (!side && t1.y > t1.z) ec *= 1.12;
        c += through * ec * al;
        through *= 1.0 - al;
      }
      c += through * cc * (1.0 + db.w);
      through *= tint * (1.0 - fresnel * 0.5);
      if (max(through.x, max(through.y, through.z)) < 0.02) break;
    }
    if (max(through.x, max(through.y, through.z)) < 0.02) break;
  }

  vec3 wall = vec3(0.885, 0.88, 0.89), back = wall;
  if (rd.y < 0.0) {
    vec3 p = ro + rd * (-ro.y / rd.y);
    back = mix(floorColor(p), wall, smoothstep(9.0, 24.0, length(p.xz)));
  }
  c += through * back;
  c = c / (1.0 + max(c - 1.0, 0.0) * 0.6);
  outColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.05)), 1.0);
}
