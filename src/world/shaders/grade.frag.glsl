// Final pass. With u_fx = 0 and u_smear = 0 it is the identity (linear to sRGB), so the last frame of
// the opening matches the deck underneath it exactly.
precision highp float;
uniform sampler2D u_src;
uniform sampler2D u_bloomA;
uniform sampler2D u_bloomB;
uniform vec2 u_view;
uniform float u_time;
uniform float u_fx;
uniform float u_smear;      // lens split, 0..1, follows scroll speed
uniform vec4 u_hit;         // landing shockwave: x, y (0..1), radius, strength
varying vec2 v_uv;

vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
float grain(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
void main() {
  vec2 uv = v_uv;
  float aspect = u_view.x / u_view.y;
  if (u_hit.w > 0.001) {
    vec2 d = (uv - u_hit.xy) * vec2(aspect, 1.0);
    float r = length(d);
    float ring = exp(-pow((r - u_hit.z) / 0.07, 2.0));
    ring *= smoothstep(0.0, 0.12, r);  // or the middle turns inside out
    uv -= (d / max(r, 1e-3)) * ring * u_hit.w * 0.03 / vec2(aspect, 1.0);
  }
  vec2 off = (uv - 0.5) * dot(uv - 0.5, uv - 0.5) * u_smear * 0.075;
  vec3 col;
  if (u_smear > 0.004) {
    col = vec3(texture2D(u_src, uv + off).r, texture2D(u_src, uv).g, texture2D(u_src, uv - off).b);
  } else {
    col = texture2D(u_src, uv).rgb;
  }
  if (u_fx > 0.001) {
    col += (texture2D(u_bloomA, uv).rgb * 0.55 + texture2D(u_bloomB, uv).rgb * 0.65) * u_fx;
  }
  col = toSrgb(col);
  col += (grain(gl_FragCoord.xy + fract(u_time) * 61.0) - 0.5) * 0.045 * u_fx;
  gl_FragColor = vec4(col, 1.0);
}
