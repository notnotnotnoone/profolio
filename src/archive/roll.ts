/** The archive's scroll feel, kept as plain math. Positions are in stops: 0 = first project. */

export type Spring = { x: number; v: number }

/**
 * Advances a damped spring by its exact solution, so any frame rate gives the same motion.
 * `w` is stiffness in rad/s; `z` is damping: 1 just stops, below 1 overshoots.
 */
export function spring(s: Spring, to: number, w: number, z: number, dt: number): void {
  const x0 = s.x - to
  const e = Math.exp(-z * w * dt)
  if (z >= 1) {
    const b = s.v + w * x0
    s.x = to + (x0 + b * dt) * e
    s.v = (s.v - w * b * dt) * e
  } else {
    const wd = w * Math.sqrt(1 - z * z)
    const b = (s.v + z * w * x0) / wd
    const c = Math.cos(wd * dt)
    const k = Math.sin(wd * dt)
    s.x = to + (x0 * c + b * k) * e
    s.v = (s.v * c - (z * w * b + wd * x0) * k) * e
  }
  if (Math.abs(s.x - to) < 2e-4 && Math.abs(s.v) < 2e-3) {
    s.x = to
    s.v = 0
  }
}

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
export const ramp = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

/** The stop the drum is caught on. It lets go a little past halfway, so hovering there can't flap it. */
export const caught = (x: number, on: number, slack = 0.04) => (Math.abs(x - on) > 0.5 + slack ? Math.round(x) : on)

/**
 * How far the drum strains out of its detent before letting go. `drive` is the scroll's push, -1..1:
 * with nobody pushing the drum sits back exactly on its stop, so a project at rest is always still.
 */
export function strain(x: number, on: number, drive: number): number {
  const away = x - on
  const push = clamp(drive * Math.sign(away), 0, 1)
  return Math.sign(away) * push * 0.08 * ramp(0.06, 0.54, Math.abs(away))
}

/**
 * Page scroll in stops. Below 0 the section is still coming in; past `last` the finale is rising
 * over it. Both ends run a little fast, so the first project lands as its page does.
 */
export function stopsAt(y: number, top: number, travel: number, view: number, last: number): number {
  if (y < top) return Math.min(0, -1 + (1 + (y - top) / view) * 1.25)
  if (y > top + travel) return Math.min(last + 1, last + ((y - top - travel) / view) * 1.7)
  return ((y - top) / travel) * last
}

/** Top edge of a ground that has risen `f` of the way up, px. Its crest is off the page at both ends. */
export const tide = (f: number, h: number, crest: number) => Math.round(h + crest - clamp(f, 0, 1) * (h + crest * 2))
