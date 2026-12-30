import { CLOSED_WIDTH, PANEL_COUNT, PANEL_INDICES, type DeckState, type PanelIndex } from './deckState'

/**
 * The deck's columns as a row of sprung seams, one fewer than there are columns. Opening a panel winds the row up for a moment,
 * then throws the seams across; strips are squashy, so whatever a seam runs into is compressed and
 * pushes back. A new target only changes where the springs pull, never where the seams are or how fast
 * they are going, so a switch can be interrupted at any point. Works in px along the row (x) or, on a
 * phone, down the stack (y).
 */
export type Row = {
  size: number
  strip: number
  x: number[]
  v: number[]
  goal: number[]
  /** Small standing pushes from the pointer (px per seam). */
  lean: number[]
  /** Seconds of wind-up left, where each seam was standing, and how far it is drawn back (px). */
  wind: number
  from: number[]
  back: number[]
  /** Velocity handed out the moment the wind-up lets go. */
  kick: number[]
  /** Per seam: 1 for the one leading the sweep, a little less for those it drags along. */
  pull: number[]
  /** True from a switch until everything has come to rest. */
  thrown: boolean
}

/** Closed strips: their share of a row and never under 64px (deck.css); always 64px bars in a stack. */
export const stripSize = (size: number, stack: boolean) => (stack ? 64 : Math.max(64, (size * CLOSED_WIDTH) / 100))

const zeros = (seams: number) => new Array<number>(seams).fill(0)
/** Seam k lies before column k. */
const seamIds = (count: number) => PANEL_INDICES.slice(1, count)
/** How many columns a row has: one more than its seams. */
const countOf = (r: Row) => r.x.length + 1

export const WIND_S = 0.075
export const BOOT_WIND_S = 0.12
/** Seams still lean and give, but settle straight away: damped surge, shallow recoil. */
const SURGE = { omega: 13.5, zeta: 0.82 }
const IDLE = { omega: 18, zeta: 0.8 }
const WIND = { omega: 28, zeta: 0.9 }
/** Fraction of a strip the seams pull back before letting go. */
const BACK = 0.08
/** Sideways shove (px per strip) a seam that stays put takes from its neighbour. */
const KICK = 3
/** Strips resist being squeezed, more the thinner they get. */
const SQUASH = 36
const SUBSTEP_S = 1 / 240

export function seamGoals(s: DeckState, size: number, strip: number, count = PANEL_COUNT): number[] {
  return seamIds(count).map((k) =>
    s.phase === 'boot' ? (size * k) / count : k <= s.open ? k * strip : size - (count - k) * strip,
  )
}

/** A panel's [start, end] when it is the open one. */
export const openRect = (i: PanelIndex, size: number, strip: number, count = PANEL_COUNT): [number, number] => [i * strip, size - (count - 1 - i) * strip]

export function restingRow(s: DeckState, size: number, strip: number, count = PANEL_COUNT): Row {
  const goal = seamGoals(s, size, strip, count)
  const seams = count - 1
  return { size, strip, x: [...goal], v: zeros(seams), goal, lean: zeros(seams), wind: 0, from: [...goal], back: zeros(seams), kick: zeros(seams), pull: new Array<number>(seams).fill(1), thrown: false }
}

/** Point the row at a new deck state from wherever it is now. */
export function throwRow(r: Row, next: DeckState): void {
  const goal = seamGoals(next, r.size, r.strip, countOf(r))
  const travel = goal.map((g, k) => g - r.x[k])
  const far = Math.max(...travel.map(Math.abs))
  const moving = Math.max(...r.v.map(Math.abs)) > 200
  r.goal = goal
  r.thrown = true
  // Already on the move: no wind-up, the momentum it has is the anticipation.
  const both = travel.filter((d) => d < -1).length > 0 && travel.filter((d) => d > 1).length > 0
  r.wind = moving ? 0 : both ? BOOT_WIND_S : WIND_S
  r.from = [...r.x]
  r.back = travel.map((d) => (Math.abs(d) > 1 ? -Math.sign(d) * r.strip * BACK : 0))
  // Seams that stay put still feel it: they are shoved away from the one that leaves.
  r.kick = travel.map((d, k) => {
    if (Math.abs(d) > 1) return 0
    const near = travel.reduce((best, t, j) => (Math.abs(t) > 1 && Math.abs(j - k) < Math.abs(best - k) ? j : best), Infinity)
    return near === Infinity ? 0 : (-Math.sign(travel[near]) * r.strip * KICK) / Math.abs(near - k)
  })
  const sweep = next.phase === 'open' ? Math.sign(travel.find((d) => Math.abs(d) === far) ?? 1) : 0
  // The seam in front leads and the ones behind it are caught up and shunted along.
  const movers = travel.map((_, k) => k).filter((k) => Math.abs(travel[k]) > 1)
  const lead = sweep < 0 ? movers[movers.length - 1] : movers[0]
  r.pull = travel.map((_, k) => (both || sweep === 0 || k === lead ? 1 : 0.86))
}

export function stepRow(r: Row, dt: number): void {
  const n = Math.max(1, Math.ceil(dt / SUBSTEP_S))
  const h = dt / n
  const count = countOf(r)
  const seams = r.x.length
  for (let i = 0; i < n; i++) {
    const winding = r.wind > 0
    const soft = winding ? WIND : r.thrown ? SURGE : IDLE
    const a = r.x.map((x, k) => {
      const omega = soft.omega * (winding || !r.thrown ? 1 : r.pull[k])
      const to = winding && r.back[k] !== 0 ? r.from[k] + r.back[k] : r.goal[k] + (r.thrown ? 0 : r.lean[k])
      return -omega * omega * (x - to) - 2 * soft.zeta * omega * r.v[k]
    })
    // Squash: a strip thinner than it wants to be pushes both of its seams apart.
    for (let c = 0; c < count; c++) {
      const left = c === 0 ? 0 : r.x[c - 1]
      const right = c === count - 1 ? r.size : r.x[c]
      const short = r.strip * 0.92 - (right - left)
      if (short <= 0) continue
      const push = SQUASH * SQUASH * short * (1 + short / r.strip)
      if (c > 0) a[c - 1] -= push
      if (c < count - 1) a[c] += push
    }
    for (let k = 0; k < seams; k++) {
      r.v[k] += a[k] * h
      r.x[k] += r.v[k] * h
    }
    // However hard it is hit, a strip never closes up completely.
    const least = r.strip * 0.4
    for (let k = 0; k < seams; k++) r.x[k] = Math.max(r.x[k], (k === 0 ? 0 : r.x[k - 1]) + least)
    for (let k = seams - 1; k >= 0; k--) r.x[k] = Math.min(r.x[k], (k === seams - 1 ? r.size : r.x[k + 1]) - least)
    if (winding) {
      r.wind -= h
      if (r.wind <= 0) {
        r.wind = 0
        r.kick.forEach((v, k) => (r.v[k] += v))
        r.kick = zeros(seams)
      }
    }
  }
}

/** Everything within a hair of its place and all but still. */
export const atRest = (r: Row) => r.wind <= 0 && r.x.every((x, k) => Math.abs(x - r.goal[k] - (r.thrown ? 0 : r.lean[k])) < 0.25 && Math.abs(r.v[k]) < 6)

/** Fits a moving row to a resized deck. */
export function resizeRow(r: Row, size: number, strip: number, s: DeckState): void {
  const k = r.size > 0 ? size / r.size : 1
  r.x = r.x.map((x) => x * k)
  r.v = r.v.map((v) => v * k)
  r.size = size
  r.strip = strip
  r.goal = seamGoals(s, size, strip, countOf(r))
}

/** The live [start, size] of a column. */
export function columnSpan(r: Row, i: PanelIndex): [number, number] {
  const a = i === 0 ? 0 : r.x[i - 1]
  const b = i === r.x.length ? r.size : r.x[i]
  return [a, b - a]
}

/**
 * How the strips lean toward the pointer: the nearest swells most, its neighbours a little, and the
 * open panel gives up the room. `held` is a strip being pressed, `dwell` how close a hover is to
 * opening it (0..1): it fills up as it goes.
 */
export function leanFor(s: DeckState, r: Row, at: number | null, held: PanelIndex | null, dwell: { strip: PanelIndex; k: number } | null): number[] {
  const count = countOf(r)
  if (s.phase !== 'open') return zeros(count - 1)
  const grow = PANEL_INDICES.slice(0, count).map((i) => {
    if (i === s.open) return 0
    let g = 0
    if (at !== null) {
      const start = i < s.open ? i * r.strip : r.size - (count - i) * r.strip
      const d = Math.max(0, start - at, at - start - r.strip)
      g = r.strip * 0.13 * Math.exp(-((d / (r.strip * 0.75)) ** 2))
    }
    if (dwell?.strip === i) g += r.strip * 0.24 * dwell.k * dwell.k
    if (held === i) g = -r.strip * 0.14
    return g
  })
  return seamIds(count).map((k) => (k <= s.open ? grow.slice(0, k).reduce((a, b) => a + b, 0) : -grow.slice(k).reduce((a, b) => a + b, 0)))
}
