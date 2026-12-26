/** The example year: five plans, 52 weeks each. The numbers are invented. */

export const WEEKS = 52
export const PLANS = 5

export const PEOPLE = [
  { name: 'You', color: '#ff7a1a' },
  { name: 'Maya', color: '#9d74ff' },
  { name: 'Jonas', color: '#ff5fa2' },
  { name: 'Priya', color: '#8fd925' },
  { name: 'Tom', color: '#3fa9ff' },
] as const

export const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

/** "Your plan" / "Maya’s plan". */
export const whose = (i: number) => (i ? `${PEOPLE[i].name}’s` : 'Your')
export const your = (i: number) => (i ? `${PEOPLE[i].name}’s` : 'your')

const FIRST_MONDAY = Date.UTC(2026, 0, 5)
const DAY = 864e5
const dayOf = (week: number, plus = 0) => new Date(FIRST_MONDAY + (week * 7 + plus) * DAY)
export const monthOf = (week: number) => Math.min(11, dayOf(week).getUTCMonth())
const short = (d: Date) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`
export const weekRange = (week: number) => `${short(dayOf(week))} to ${short(dayOf(week, 6))}`

/** Moments on your own plan worth pointing at: week, name, what happened. */
export const PINS = [
  [16, 'Launch week', 'You used 97%'],
  [29, 'Vacation', 'You used 0%'],
  [44, 'Exams', 'You used 5%'],
] as const

const noise = (i: number) => {
  const v = Math.sin(i * 127.1 + 3) * 43758.5
  return v - Math.floor(v)
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

const APPETITE = [0.34, 0.22, 0.7, 0.17, 0.46]

/** The share of their own week that plan `r`'s owner used. */
export function ownUse(r: number, week: number): number {
  if (r === 0) {
    if (week === 28 || week === 29) return 0
    if (week === 16) return 0.97
    if (week === 44) return 0.05
    return clamp(0.36 + 0.13 * Math.sin(week * 0.42) + 0.16 * (noise(week) - 0.5), 0.05, 0.95)
  }
  return clamp(APPETITE[r] + 0.11 * Math.sin(week * 0.31 + r * 2) + 0.16 * (noise(week + r * 71) - 0.5), 0.02, 0.97)
}

/** limits[r][k]: the most of plan r that person k may use in one week. */
export type Limits = number[][]

export const MAX_LIMIT = 0.5

const WANTS = [0.3, 0.24, 0.34, 0.16, 0.22]
/** What "Share" sets: each friend's slice of the room a plan usually has. */
export const DEFAULT_LIMITS: Limits = APPETITE.map((used, r) => {
  const wants = WANTS.map((w, k) => (k === r ? 0 : w))
  const total = wants.reduce((a, b) => a + b)
  return wants.map((w) => Math.round(clamp((((1 - used) * w) / total) * 1.24, 0, MAX_LIMIT) * 100) / 100)
})

export const noLimits = (): Limits => DEFAULT_LIMITS.map((row) => row.map(() => 0))

/** A week is never filled past this: the last sliver always shows. */
const FULL = 0.97

/** The share of plan `r`'s week used by each of the five. */
export function planWeek(r: number, week: number, limits: Limits): number[] {
  const out = [0, 0, 0, 0, 0]
  out[r] = ownUse(r, week)
  let left = Math.max(0, FULL - out[r])
  for (let k = 0; k < PLANS; k++) {
    if (k === r) continue
    const used = Math.min(left, limits[r][k] * (0.8 + 0.32 * noise(week * 3 + k * 17 + r * 7)), limits[r][k])
    out[k] = used
    left -= used
  }
  return out
}

/** Every week of every plan, flat: [plan][week][person]. */
export function yearOf(limits: Limits, out = new Float32Array(PLANS * WEEKS * PLANS)): Float32Array {
  for (let r = 0; r < PLANS; r++)
    for (let i = 0; i < WEEKS; i++) out.set(planWeek(r, i, limits), (r * WEEKS + i) * PLANS)
  return out
}

/** Rounds to whole numbers that add up to `total` exactly (largest remainders get the spare ones). */
export function apportion(values: readonly number[], total: number): number[] {
  const out = values.map((v) => Math.floor(Math.max(0, v) + 1e-6))
  const order = values.map((v, i) => i).sort((a, b) => values[b] - out[b] - (values[a] - out[a]) || a - b)
  let spare = total - out.reduce((a, b) => a + b, 0)
  for (let k = 0; spare > 0; k = (k + 1) % order.length, spare--) out[order[k]]++
  for (let k = order.length - 1; spare < 0; k = (k + order.length - 1) % order.length) {
    if (out[order[k]] > 0) {
      out[order[k]]--
      spare++
    }
  }
  return out
}

export type Tally = {
  /** used[r][k]: weeks of plan r that person k used. */
  used: number[][]
  /** Weeks of each plan that were deleted. */
  deleted: number[]
}

export function tally(year: ArrayLike<number>): Tally {
  const used: number[][] = []
  const deleted: number[] = []
  for (let r = 0; r < PLANS; r++) {
    const by = [0, 0, 0, 0, 0]
    for (let i = 0; i < WEEKS; i++) for (let k = 0; k < PLANS; k++) by[k] += year[(r * WEEKS + i) * PLANS + k]
    used.push(by)
    deleted.push(WEEKS - by.reduce((a, b) => a + b, 0))
  }
  return { used, deleted }
}

/** All five plans: weeks used by each person, then weeks deleted. Adds up to 260. */
export function squadWeeks(t: Tally): number[] {
  const byPerson = PEOPLE.map((_, k) => t.used.reduce((sum, row) => sum + row[k], 0))
  return apportion([...byPerson, t.deleted.reduce((a, b) => a + b, 0)], PLANS * WEEKS)
}

/** One plan: weeks used by each person, then weeks deleted. Adds up to 52. */
export const planWeeks = (t: Tally, r: number): number[] => apportion([...t.used[r], t.deleted[r]], WEEKS)
