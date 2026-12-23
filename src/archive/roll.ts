/** The archive's scroll feel, kept as plain math. */

const smooth = (t: number) => t * t * (3 - 2 * t)

/** Holds on each project for a while, then rolls to the next: a detent in the drum. */
export function settle(x: number, hold = 0.2): number {
  const n = Math.floor(x)
  const f = x - n
  return n + smooth(Math.max(0, Math.min(1, (f - hold) / (1 - hold * 2))))
}

/** The same three sines as the deck's seams. Height of the edge at x, -1..1. */
export const ripple = (x: number, ph: number) =>
  0.6 * Math.sin(x * 0.0078 + ph) + 0.3 * Math.sin(x * 0.0165 - 1.6 * ph + 1.3) + 0.1 * Math.sin(x * 0.038 + 2.7 * ph + 4.1)

/** clip-path for a layer that has risen `f` of the way up a w x h box, behind a wavy edge. */
export function wavyClip(f: number, w: number, h: number, t: number, steps = 40): string {
  if (f >= 0.999) return 'none'
  const amp = Math.min(46, h * 0.05) * Math.min(1, Math.sin(Math.PI * f) * 1.8)
  const y = h * (1 - f)
  const pts: string[] = []
  for (let i = 0; i <= steps; i++) {
    const x = (w * i) / steps
    pts.push(`${x.toFixed(1)}px ${Math.max(0, y + amp * ripple(x, t * 0.9)).toFixed(1)}px`)
  }
  return `polygon(${pts.join(',')},${w}px ${h}px,0px ${h}px)`
}
