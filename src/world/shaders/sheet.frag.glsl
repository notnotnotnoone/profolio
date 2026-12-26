precision highp float;
precision highp int;

uniform int u_kind;
uniform vec3 u_pal[5];
uniform vec2 u_size;
uniform float u_time;
uniform float u_dpr;
uniform float u_vivid;
uniform sampler2D u_field;    // signed distance to the word's letters, px
uniform float u_grow;         // px the letters have swollen by; large = solid
uniform vec4 u_melt;          // pointer x, y (sheet px), radius, px of extra swell
uniform sampler2D u_front;    // r = text, g = halo
uniform float u_label;        // the text's opacity, on the outer face only
uniform vec2 u_labelSize;     // px the label art spans
uniform vec3 u_ink;
uniform float u_lit;
uniform float u_edge;         // 1 = smooth the sheet's own outline; 0 once it sits on the pixel grid
uniform float u_thick;
uniform vec3 u_paint;         // the painted edge of a card

varying vec2 v_p;
varying vec3 v_world;
varying vec3 v_normal;
varying float v_wall;
varying float v_face;

//#include <patterns>

float box(float x, float c, float w, float soft) {
  return smoothstep(c - w - soft, c - w, x) * (1.0 - smoothstep(c + w, c + w + soft, x));
}

// A photo studio, as seen in a reflection: one long overhead softbox and three standing strip lights.
float studio(vec3 r) {
  float az = atan(r.x, r.z);
  float up = r.y;
  float e = 0.9 * smoothstep(0.35, 0.8, up);
  e += 1.5 * box(az, -0.95, 0.09, 0.05) * box(up, 0.05, 0.55, 0.15);
  e += 1.1 * box(az, 0.72, 0.17, 0.06) * box(up, 0.1, 0.45, 0.15);
  e += 0.7 * box(az, 2.3, 0.3, 0.2) * box(up, 0.0, 0.6, 0.2);
  return e;
}

void main() {
  vec3 V = normalize(cameraPosition - v_world);
  vec3 N = normalize(v_normal);
  if (v_wall > 0.5) {
    float key = max(dot(N, normalize(vec3(-0.45, 0.55, 0.75))), 0.0);
    gl_FragColor = vec4(u_paint * (0.62 + 0.5 * key), 1.0);
    return;
  }
  bool outer = dot(N, V) >= 0.0;
  // A card has two faces; only the one toward the viewer is drawn.
  if (u_thick > 0.0 && outer != (v_face > 0.0)) discard;
  if (!outer) N = -N;
  // The inner face is printed the right way round, not seen through the paper.
  vec2 p = outer ? v_p : vec2(u_size.x - v_p.x, v_p.y);

  float alpha = 1.0;
  float rim = 0.0;
  if (u_grow < 9000.0) {
    float d = texture2D(u_field, v_p / u_size).r + u_grow;
    vec2 m = v_p - u_melt.xy;
    d += u_melt.w * exp(-dot(m, m) / (2.0 * u_melt.z * u_melt.z));
    float aa = max(fwidth(d), 0.001) * 0.75;
    alpha = smoothstep(-aa, aa, d);
    if (alpha < 0.004) discard;
    rim = 1.0 - smoothstep(0.0, 5.0, d);
  }

  if (u_edge > 0.0) {
    // Coverage of the outline: the four cut edges, and the fold where the sheet turns out of sight.
    vec2 w = max(fwidth(v_p), 1e-4);
    vec2 e = min(v_p, u_size - v_p) / w;
    float ndv = abs(dot(N, V));
    alpha *= mix(1.0, clamp(min(min(e.x, e.y), ndv / max(fwidth(ndv), 1e-5)), 0.0, 1.0), u_edge);
    if (alpha < 0.004) discard;
  }

  float breath = 0.5 + 0.5 * sin(u_time * 6.2831853 / 9.0);
  float strip = mix(0.35, 1.0, smoothstep(8.0, 30.0, abs(p.x - u_size.x * 0.5)));
  float calm = mix(strip, 1.0, u_vivid);
  vec3 col = pattern(u_kind, p, breath, calm);
  vec3 ground = u_pal[0];
  float inked = clamp(length(col - ground) * 2.2, 0.0, 1.0);

  float text = 0.0;
  // Text sits in a quiet pool of the sheet's own ground colour.
  vec2 q = (p - u_size * 0.5) / u_labelSize + 0.5;
  if (outer && u_label > 0.0 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
    vec2 t = texture2D(u_front, q).rg * u_label;
    col = mix(col, ground, clamp(t.g * 1.6, 0.0, 0.93));
    text = t.r;
    inked *= 1.0 - clamp(t.g * 1.6, 0.0, 1.0);
  }

  if (u_lit > 0.001) {
    vec3 R = reflect(-V, N);
    // A slight brushed wobble keeps the reflections from looking computed.
    R.y += 0.05 * sin(p.x * 0.021 + p.y * 0.013);
    float ndv = max(dot(N, V), 0.0);
    float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
    float key = max(dot(N, normalize(vec3(-0.45, 0.55, 0.75))), 0.0);
    float s = studio(R);
    vec3 lit = col;
    if (u_kind == 0) {
      // Black glass, digits lit from behind.
      lit = col * (0.7 + 0.4 * key) + col * inked * 1.9;
      lit += vec3(0.6, 0.9, 1.0) * s * (0.05 + 0.8 * fres);
    } else if (u_kind == 1) {
      // Pearl: white stock with a thin-film sheen that shifts as it turns.
      float film = ndv * 5.5 + p.x * 0.0022 + p.y * 0.0016;
      vec3 pearl = 0.5 + 0.5 * cos(6.28318 * (film * 0.35 + vec3(0.0, 0.33, 0.67)));
      lit = col * (0.74 + 0.3 * key);
      lit = mix(lit, lit * (0.62 + 0.7 * pearl), 0.55 * (1.0 - 0.55 * ndv) + 0.12);
      lit += s * (0.12 + 0.6 * fres);
    } else if (u_kind == 2) {
      // Clear-coated tiles: flat colour under a polished face.
      lit = col * (0.78 + 0.26 * key);
      lit += s * (0.06 + 0.7 * fres) + pow(key, 40.0) * 0.12;
    } else if (u_kind == 3) {
      // Asphalt with retroreflective paint: the lines throw light straight back at the viewer.
      float grit = hash(floor(p * 0.9));
      lit = col * (0.72 + 0.4 * key) * (0.9 + 0.2 * grit);
      lit += col * inked * pow(ndv, 6.0) * 2.1;
      lit += s * (0.025 + 0.25 * fres) * (0.6 + 0.6 * grit);
    } else {
      // Heavy paper stock, ink pressed into it.
      float fibre = hash(floor(p * 1.3)) * 0.06 + snoise(p * vec2(0.02, 0.3)) * 0.02;
      lit = col * (0.76 + 0.3 * key + fibre * (1.0 - inked));
      lit += s * (0.03 + 0.22 * fres) * (0.5 + inked);
    }
    // The inside of the ring falls into soft shade toward its edges.
    if (!outer) lit *= 0.9;
    lit += rim * 0.10 * vec3(1.0);
    // Text is printed over the finish, so a glint never washes it out.
    vec3 type = u_ink * (0.82 + 0.25 * key);
    lit = mix(lit, min(lit, vec3(1.0)) * 0.96, text);
    col = mix(mix(col, lit, u_lit), type, text);
  } else {
    col = mix(col, u_ink, text);
  }
  gl_FragColor = vec4(col, alpha);
}
