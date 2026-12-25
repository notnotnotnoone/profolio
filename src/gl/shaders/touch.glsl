// How a texture is pushed about: by the pointer, by the column it rides on, and by its own idle air.
// Shared by the strips and the covers, so a strip that becomes a cover (or back) is the same picture.
// Needs patterns.glsl. The including shader declares: u_time, u_life.

// Curl of a drifting noise potential: divergence-free flow, so the texture swirls instead of bunching.
vec2 curl(vec2 p, float t) {
  const float e = 4.0;
  float n1 = snoise(p * 0.011 + vec2(0.0, t));
  float dx = snoise((p + vec2(e, 0.0)) * 0.011 + vec2(0.0, t)) - n1;
  float dy = snoise((p + vec2(0.0, e)) * 0.011 + vec2(0.0, t)) - n1;
  return vec2(dy, -dx) / e * 60.0;
}

// Bog: the texture sinks toward the cursor and swirls around it, scaled by progress.
vec2 bog(vec2 p, vec2 c, float progress) {
  if (progress <= 0.0) return p;
  vec2 v = p - c;
  float r = length(v);
  float g = exp(-r * r / (2.0 * 130.0 * 130.0));
  float k = progress * progress * (3.0 - 2.0 * progress); // ease in and out
  float a = k * 1.1 * g;                   // twist about the cursor
  float s = sin(a), co = cos(a);
  vec2 q = c + mat2(co, s, -s, co) * v * (1.0 + 0.7 * k * g); // sample farther out: content drains inward
  float stir = k * exp(-r / 220.0);
  return stir < 0.004 ? q : q + curl(p, u_time * 0.12) * stir; // the noise is dear: only where it shows
}

// Splash: a one-shot burst. A ring races outward (to `far` px) shoving the texture ahead of it,
// ripples trail behind.
vec2 burst(vec2 p, vec2 c, float t, float far) {
  if (t >= 1.0) return p;
  vec2 v = p - c;
  float r = length(v);
  float fade = 1.0 - t;
  float R = (1.0 - fade * fade * fade) * far + 6.0;     // front radius, fast then settling
  float d = r - R;
  vec2 dir = r > 0.001 ? v / r : vec2(0.0);
  float front = exp(-d * d / (2.0 * 55.0 * 55.0));      // shove at the front
  float trail = d < 0.0 ? sin(d * 0.09) * exp(d / 120.0) : 0.0; // ripples behind it
  float amp = 46.0 * fade * fade * smoothstep(0.0, 0.08, t);
  p -= dir * (front + 0.15 * trail) * amp;
  float stir = 0.5 * front * fade;
  return stir < 0.004 ? p : p + curl(p, u_time * 0.3) * stir;
}

// Idle air: a slow wander, and now and then a gust that crosses the whole deck from strip to strip
// (c is in deck px, so neighbours share it). Built on noise, so it never comes round again.
vec2 air(vec2 c) {
  if (u_life <= 0.0) return vec2(0.0);
  vec2 q = c * 0.0017;
  vec2 way = vec2(snoise(q + vec2(u_time * 0.045, 7.0)), snoise(q + vec2(31.0, -u_time * 0.038)));
  float gust = smoothstep(0.25, 0.85, snoise(vec2(c.x * 0.0011 - u_time * 0.17, c.y * 0.0004 + 3.0)));
  return way * (5.0 + 17.0 * gust) * u_life;
}

// At boot one slow breath every 9 s, in step with the opening; once awake, an uneven one.
float breathing() {
  float even = sin(u_time * 6.2831853 / 9.0);
  float uneven = 0.5 * sin(u_time * 0.71) + 0.3 * sin(u_time * 0.433 + 1.7) + 0.2 * sin(u_time * 1.127 + 0.6);
  return 0.5 + 0.5 * mix(even, uneven, u_life);
}

// The middle of a strip trails behind its edges when the column is shoved.
vec2 swayed(vec2 p, float sway, float h) {
  return p - vec2(sway * 2.4 * sin(3.14159 * clamp(p.y / max(h, 1.0), 0.0, 1.0)), 0.0);
}
