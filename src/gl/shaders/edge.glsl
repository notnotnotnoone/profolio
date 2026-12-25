// The wavy line between two columns, mirroring seamOffset() in seams.ts exactly.

// Three slow sines, long to short, -1..1.
float seamWave(float y, float ph) {
  return 0.6 * sin(y * 0.014 + ph) + 0.3 * sin(y * 0.0237 - 1.6 * ph + 1.3) + 0.1 * sin(y * 0.0551 + 2.7 * ph + 4.1);
}

// e: ripple px, phase, bow px, side (0 between strips, 1 or -1 the way into the open panel).
// hit: where along the seam it was struck, and the seam's length, px.
float seamOffset(vec4 e, vec2 hit, float y) {
  float w = seamWave(y, e.y);
  float d = (y - hit.x) / (0.36 * hit.y);
  float bow = e.z * (0.3 + 0.7 * exp(-d * d));
  if (e.w == 0.0) return e.x * w + bow;
  return e.w * e.x * (0.5 + 0.5 * w) * (1.0 - min(1.0, abs(e.z) / 24.0)) + bow;
}
