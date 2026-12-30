// Last pass: darkened corners, filmic tone, and a little grain so the dark sky doesn't band.
precision highp float;
uniform sampler2D tDiffuse;
varying vec2 vUv;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>

void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  c *= 1.0 - 0.55 * smoothstep(0.34, 0.82, length((vUv - vec2(0.5, 0.54)) * vec2(1.0, 1.1)));
  c = sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.0)).rgb;
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(c + (grain - 0.5) * (2.2 / 255.0), 1.0);
}
