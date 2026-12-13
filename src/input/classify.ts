import { FLING_LOOKBACK_MS, FLING_PX_PER_MS, STOP_PX_PER_MS, STOP_WINDOW_MS, WHEEL_BREAK } from './constants'

export type Sample = { x: number; y: number; t: number }
export type Entry = 'fling' | 'drift' | 'pass'
export type DOMRectLike = { left: number; top: number; right: number; bottom: number }

export function contains(r: DOMRectLike, x: number, y: number): boolean {
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
}

/**
 * Classify the pointer's entry into a strip. `samples` are oldest-first; the
 * last sample is "now".
 * - 'fling': peak speed ≥ FLING_PX_PER_MS within the last FLING_LOOKBACK_MS,
 *   the pointer is inside, and speed over the last STOP_WINDOW_MS ≤ STOP_PX_PER_MS.
 * - 'drift': inside, and the peak never reached the fling threshold.
 * - 'pass': outside (left the strip or window), or a fast entry that has not
 *   stopped yet. Either way it does nothing.
 */
export function classifyEntry(samples: Sample[], strip: DOMRectLike, inside: boolean): Entry {
  const last = samples[samples.length - 1]
  if (!last || !inside || !contains(strip, last.x, last.y)) return 'pass'
  const now = last.t

  let peak = 0
  let stopDist = 0
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]
    const b = samples[i]
    const dt = b.t - a.t
    if (dt <= 0) continue
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    if (b.t >= now - FLING_LOOKBACK_MS) peak = Math.max(peak, d / dt)
    const windowStart = now - STOP_WINDOW_MS
    if (b.t > windowStart) {
      // Count only the part of this segment that lies inside the stop window.
      const within = Math.min(1, (b.t - windowStart) / dt)
      stopDist += d * within
    }
  }

  if (peak < FLING_PX_PER_MS) return 'drift'
  return stopDist / STOP_WINDOW_MS <= STOP_PX_PER_MS ? 'fling' : 'pass'
}

/** Accumulate a sideways trackpad push; `broke` once |acc| ≥ WHEEL_BREAK. */
export function wheelPush(acc: number, deltaX: number): { acc: number; broke: boolean } {
  const next = acc + deltaX
  return { acc: next, broke: Math.abs(next) >= WHEEL_BREAK }
}
