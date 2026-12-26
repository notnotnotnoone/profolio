#version 300 es
// The sharp picture plus a near and a wide glow, tone mapped onto the dark ground.
precision highp float;

in vec2 uv;
out vec4 o;
uniform sampler2D u_image;
uniform sampler2D u_glow;
uniform sampler2D u_halo;

void main() {
  vec3 sharp = texture(u_image, uv).rgb * 2.0;
  vec3 glow = texture(u_glow, uv).rgb * 2.0;
  vec3 halo = texture(u_halo, uv).rgb * 2.0;
  vec3 color = sharp + glow * 0.75 + halo * 1.05;
  color = 1.0 - exp(-color * 1.18);
  o = vec4(vec3(0.027, 0.039, 0.055) + color * 0.97, 1.0);
}
