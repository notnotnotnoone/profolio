/** The Lynxpace tab's example run: it counts down, the tests fail (+24s), it slides back, then finishes. */

export const LOOP_S = 17
export const EXAMPLE = 'Example countdown'
export const FAILED = 'Tests failed, +24s'

export const smooth = (from: number, to: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** `progress` is 0..1 along the bar, `eta` the seconds shown. */
export function trip(time: number): { progress: number; eta: number; note: string } {
  const t = time % LOOP_S
  let done: number
  let eta: number
  let note = EXAMPLE
  if (t < 5.5) {
    done = (75 * t) / 5.5
    eta = 165 - done
  } else if (t < 6.3) {
    done = 75
    eta = 90 + 24 * smooth(5.5, 6.3, t)
    note = FAILED
  } else {
    const f = Math.min(1, (t - 6.3) / 7.7)
    done = 75 + 114 * f
    eta = 114 * (1 - f)
    if (t < 8.6) note = FAILED
  }
  let progress = done / (done + eta)
  if (t > 16) progress *= 1 - smooth(16, LOOP_S, t)
  return { progress, eta, note }
}

export function formatEta(eta: number): string {
  const t = Math.round(eta)
  if (t < 1) return 'Done'
  return t >= 60 ? `${Math.floor(t / 60)}m ${String(t % 60).padStart(2, '0')}s` : `${t}s`
}
