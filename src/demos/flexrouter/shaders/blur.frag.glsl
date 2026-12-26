#version 300 es
// One direction of a gaussian blur, for the glow.
precision highp float;

in vec2 uv;
out vec4 o;
uniform sampler2D u_image;
uniform vec2 u_step;

void main() {
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = -8; i <= 8; i++) {
    float g = exp(-float(i * i) / 26.0);
    sum += texture(u_image, uv + u_step * float(i)).rgb * g;
    total += g;
  }
  o = vec4(sum / total, 1.0);
}
