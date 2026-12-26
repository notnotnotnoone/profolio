// The page behind the ring. Hero orange, then a turning panorama of the five flagship colours, each
// papered with its name; then the deck's paper. Colours never blend: they meet at a wavy edge, the
// same way the deck's strips do.
precision highp float;
uniform vec2 u_view;        // CSS px
uniform float u_time;
uniform float u_turn;       // quarter turns
uniform float u_flood;      // 0 hero .. 1 panorama
uniform float u_paper;      // 0 .. 1 paper
uniform vec3 u_hero;
uniform vec3 u_page;
uniform vec3 u_world[5];
uniform vec3 u_type[5];
uniform sampler2D u_names;  // five rows, one name each
uniform float u_nameAspect[5];  // width / height of each name's row
uniform float u_shadow;     // ground shadow under the ring
uniform float u_ink;        // how strongly the names are printed
uniform vec4 u_card[5];     // each card's shadow: middle, half size (px)
uniform vec3 u_cast[5];     // turn, softness px, strength
varying vec2 v_uv;

float wave(float y, float ph) {
  return 0.6 * sin(y * 0.011 + ph) + 0.3 * sin(y * 0.0237 - 1.6 * ph + 1.3) + 0.1 * sin(y * 0.0551 + 2.7 * ph + 4.1);
}

// How much light the cards leave on the page here.
float shade(vec2 px) {
  float k = 1.0;
  for (int i = 0; i < 5; i++) {
    if (u_cast[i].z < 0.001) continue;
    vec2 d = px - u_card[i].xy;
    float c = cos(u_cast[i].x), s = sin(u_cast[i].x);
    d = abs(vec2(d.x * c - d.y * s, d.x * s + d.y * c)) - u_card[i].zw;
    float soft = u_cast[i].y;
    vec2 in2 = 1.0 - smoothstep(-soft, soft, d);
    k *= 1.0 - u_cast[i].z * in2.x * in2.y;
  }
  return k;
}

void main() {
  vec2 px = vec2(v_uv.x, 1.0 - v_uv.y) * u_view;
  // Floods rise up the page behind a wavy front. Where one flat colour wins, stop there.
  float front = 1.0 - px.y / u_view.y + wave(px.x * 0.7, u_time * 0.9 + 2.0) * 0.045;
  if (front <= u_paper * 1.12 - 0.06) {
    gl_FragColor = vec4(u_page * shade(px), 1.0);
    return;
  }
  if (front > u_flood * 1.12 - 0.06) {
    gl_FragColor = vec4(u_hero, 1.0);
    return;
  }
  float aspect = u_view.x / u_view.y;

  // The panorama turns against the ring, one flagship per screen width.
  float c = u_turn - (v_uv.x - 0.5) * 0.92 + 0.5;
  c += wave(px.y, u_time * 0.5) * 22.0 / u_view.x;
  float cell = floor(c);
  int idx = int(mod(cell, 5.0));
  vec3 base = u_world[idx];
  vec3 type = u_type[idx];

  float rows = max(3.0, floor(u_view.y / max(120.0, u_view.x * 0.115)));
  float ry = v_uv.y * rows;
  float row = floor(ry);
  float rowH = u_view.y / rows;
  float asp = u_nameAspect[idx];
  float dir = mod(row, 2.0) < 0.5 ? 1.0 : -1.0;
  float tx = px.x / (rowH * 1.04) + dir * (u_time * 0.16 + u_turn * 1.7) + row * 0.77;
  vec2 tuv = vec2(fract(tx / asp), 1.0 - fract(ry));
  float ink = textureGrad(u_names, vec2(tuv.x, (float(idx) + tuv.y) / 5.0),
    vec2(1.0 / (rowH * asp), 0.0), vec2(0.0, 0.2 / rowH)).r;
  vec3 world = mix(base, type, ink * u_ink);

  // Ground shadow.
  vec2 g = (v_uv - vec2(0.5, 0.075)) * vec2(aspect, 1.0) / vec2(0.62, 0.085);
  world *= 1.0 - 0.38 * u_shadow * exp(-dot(g, g) * 1.6);

  gl_FragColor = vec4(world * shade(px), 1.0);
}
