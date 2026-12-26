/** What the panel is showing, and every way it can change. Pure: the component only holds the result. */
import { DEFAULT_LIMITS, MAX_LIMIT, noLimits, PLANS, type Limits } from './data'

/** Seconds into the autoplay at which it shares, then zooms into your plan. */
export const SHARE_AT = 3.6
export const ZOOM_AT = 8.5
/** Seconds between friends joining (or leaving) one plan. */
const JOIN_S = 0.56
const LEAVE_S = 0.09

export type Model = {
  /** Looking at one plan rather than all five. */
  near: boolean
  /** The plan in view (kept after zooming out, so the camera leaves the way it came). */
  plan: number
  limits: Limits
  /** Friends still to be added to (or taken off) one plan, one at a time. */
  ramp: { on: boolean; plan: number; queue: number[]; wait: number } | null
  /** Seconds per week for the picture to pick up the last change, sweeping along the year. */
  stagger: number
  /** 0 waiting to share, 1 waiting to zoom, 2 over or cancelled. */
  auto: 0 | 1 | 2
}

export const startModel = (autoplay = true): Model => ({
  near: false,
  plan: 0,
  limits: noLimits(),
  ramp: null,
  stagger: 0.02,
  auto: autoplay ? 0 : 2,
})

export const isSharing = (m: Model): boolean => (m.near ? [m.limits[m.plan]] : m.limits).some((row) => row.some((v) => v > 0))

const withLimit = (limits: Limits, r: number, k: number, v: number): Limits =>
  limits.map((row, i) => (i === r ? row.map((old, j) => (j === k ? v : old)) : row))

function rampOne(m: Model): Model {
  const r = m.ramp!
  const [k, ...queue] = r.queue
  return {
    ...m,
    limits: withLimit(m.limits, r.plan, k, r.on ? DEFAULT_LIMITS[r.plan][k] : 0),
    ramp: queue.length ? { ...r, queue, wait: r.on ? JOIN_S : LEAVE_S } : null,
    stagger: 0.012,
  }
}

const finishRamp = (m: Model): Model => (m.ramp ? finishRamp(rampOne(m)) : m)

/** "Share" or "Stop sharing" on whatever is in view: all five at once, or one plan friend by friend. */
export function share(m: Model, on: boolean): Model {
  if (!m.near) return { ...m, ramp: null, limits: on ? DEFAULT_LIMITS : noLimits(), stagger: 0.02 }
  const queue = Array.from({ length: PLANS }, (_, k) => k).filter((k) => k !== m.plan)
  return rampOne({ ...m, ramp: { on, plan: m.plan, queue, wait: 0 } })
}

/** How much of the plan in view person `k` may use in a week (0..0.5). */
export function setLimit(m: Model, k: number, v: number): Model {
  if (k === m.plan) return m
  return { ...m, ramp: null, limits: withLimit(m.limits, m.plan, k, Math.max(0, Math.min(MAX_LIMIT, v))), stagger: 0 }
}

/** Into plan `plan`, or back out to all five with `null`. */
export function zoom(m: Model, plan: number | null): Model {
  const done = finishRamp(m)
  return plan === null ? { ...done, near: false } : { ...done, near: true, plan }
}

/** Any touch from the visitor ends the autoplay. */
export const cancelAutoplay = (m: Model): Model => (m.auto === 2 ? m : { ...m, auto: 2 })

/** `dt` more seconds have passed, `age` in all while on view. Returns `m` itself when nothing happens. */
export function advance(m: Model, dt: number, age: number): Model {
  let next = m
  if (next.auto === 0 && age > SHARE_AT) next = { ...share(next, true), auto: 1 }
  else if (next.auto === 1 && age > ZOOM_AT) next = { ...zoom(next, 0), auto: 2 }
  if (next !== m || !m.ramp) return next
  const wait = m.ramp.wait - dt
  if (wait <= 0) return rampOne(m)
  // Counting down changes nothing anyone can see: keep the same object.
  m.ramp.wait = wait
  return m
}
