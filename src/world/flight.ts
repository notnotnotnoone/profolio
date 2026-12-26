/**
 * The opening's choreography, as plain math (no DOM, no WebGL) so it can be tested.
 *
 * The handle fills the screen as five stacked words: not / not / not / no / one. Each word is cut from
 * one flagship's texture. Scrolling (progress p, 0..1) then runs:
 *   swell    the slits in the letters close, so each word becomes a solid band
 *   curl     the five bands are pulled, one end first, into one rising ring
 *   parade   the ring whips from flagship to flagship while each one's colour floods the page
 *   gather   it winds up, spins once more, and each sheet slaps onto a stack as it comes past
 *   tumble   the stack flips over a diagonal, its cards trailing one another
 *   fan      it opens like a hand of cards across the whole view
 *   deal     the cards rise and hang over their columns, then drop one by one, dead weight
 *
 * Units are CSS px from the viewport's centre, y down, z toward the viewer. At z = 0 the resting
 * camera maps 1 unit to 1 CSS px, which is how the landing lines up with the real deck.
 */

import { PANEL_COUNT } from '../deck/deckState'

export type Span = readonly [number, number]
export type Box = { x: number; y: number; w: number; h: number }

/** The viewport, and the four boxes (viewport px) the deck's closed columns occupy at boot. */
export type Stage = { w: number; h: number; top: number; bottom: number; columns: readonly Box[] }

export type Sheet = {
  x: number
  y: number
  z: number
  /** Degrees: in its own plane first, then about the vertical, then about the stack's diagonal. */
  roll: number
  heading: number
  flip: number
  /** 1 / bend radius; 0 is flat. */
  kappa: number
  /** How unevenly it bends, -1..1: at 1 the far end curls twice as tight and the near end is flat. */
  warp: number
  /** Drop per px along the sheet: the ring's helix. */
  climb: number
  len: number
  wid: number
  /** 0 = a sheet of the ring, 1 = a card in the stack. */
  card: number
  /** Thickness, px. */
  thick: number
  /** 0 = letters, 1 = solid band. */
  swell: number
  /** Strength of the studio light and gloss; 0 is the flat printed texture. */
  lit: number
  /** The text printed on the outer face. */
  front: number
  /** 1 = full-strength ink, 0 = the deck's quiet strip. */
  vivid: number
}

export type Camera = { x: number; y: number; z: number; pitch: number; yaw: number; roll: number; fov: number }

export const COUNT = PANEL_COUNT
/** Degrees between neighbours on the ring. */
const STEP = 360 / COUNT

export const BEATS = {
  swell: [0.006, 0.068] as Span,
  curl: [0.045, 0.18] as Span,
  parade: [0.165, 0.485] as Span,
  gather: [0.482, 0.622] as Span,
  tumble: [0.624, 0.742] as Span,
  fan: [0.71, 0.795] as Span,
  deal: [0.8, 1] as Span,
  /** The page colour takes over from the last flood. */
  paper: [0.802, 0.878] as Span,
}

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 4)
export const smooth = (t: number) => t * t * (3 - 2 * t)
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
export const beat = (p: number, [a, b]: Span, ease = easeInOut) => ease(clamp01((p - a) / (b - a)))
const RAD = Math.PI / 180

/** A single soft bump over a..b, still at both ends. */
const hump = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)) ** 2)

/** 0 to 1 the way something heavy is thrown: a small pull back, a fast middle, past the mark, home. */
export const whip = (t: number, from = 0.2, to = 0.7) =>
  smoother(clamp01((t - from) / (to - from))) - 0.05 * hump(t, 0, from * 2) + 0.045 * hump(t, to * 2 - 1.02, 1)

/** The shudder after an impact at `at`: starts at full speed, rings twice, exactly 0 after `over`. */
const KICK = 0.03
const kick = (p: number, at: number, over = KICK) => {
  const u = (p - at) / over
  return u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI * 3) * (1 - u) ** 2
}

/** Each sheet runs its beat a little after the one before it. */
const stagger = ([a, b]: Span, i: number, share = 0.4): Span => {
  const step = ((b - a) * share) / (COUNT - 1)
  return [a + i * step, b - (COUNT - 1 - i) * step]
}

/**
 * One step of a critically damped spring, solved exactly, so it is stable at any dt. Velocity
 * carries through a changing target; the value never leaves 0..1.
 */
export function follow(s: { at: number; v: number }, target: number, dt: number, stiffness: number): void {
  const x = s.at - target
  const push = (s.v + stiffness * x) * dt
  const fade = Math.exp(-stiffness * dt)
  s.v = (s.v - stiffness * push) * fade
  s.at = target + (x + push) * fade
  if (s.at < 0 || s.at > 1) {
    s.at = clamp01(s.at)
    s.v = 0
  }
}

/** Seconds into a fast-forward at which each point of the opening is reached: the parade rushes by, the cards get their moment. */
const SKIP: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [BEATS.parade[0], 0.55],
  [BEATS.parade[1], 1.2],
  [BEATS.gather[1], 1.68],
  [BEATS.tumble[1], 2.16],
  [BEATS.deal[0], 2.4],
  [0.8765, 2.8],
  [1, 4.3],
]
function along(points: ReadonlyArray<readonly [number, number]>, v: number, from: 0 | 1): number {
  const to = from ? 0 : 1
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1]
    const b = points[k]
    if (v <= b[from]) return lerp(a[to], b[to], clamp01((v - a[from]) / (b[from] - a[from])))
  }
  return points[points.length - 1][to]
}
export const skipTime = (p: number) => along(SKIP, p, 0)
export const skipProgress = (seconds: number) => along(SKIP, seconds, 1)

/** Progress per second once the first card lets go: a card lands about every third of a second. */
const PACE = 0.065
/** Is it falling here? Then scrolling no longer drives it. */
export const falling = (p: number) => p >= FALL_FROM && p < 1
/** Moves the opening along by gravity. */
export function drop(s: { at: number; v: number }, from: number, dt: number): void {
  s.at = Math.min(1, from + PACE * dt)
  s.v = PACE
}

/** Margin around, and gap between, the word bands. */
export const bandGap = (s: Stage) => Math.max(6, Math.min(s.w, s.h) * 0.012)

/** The word bands: equal rows filling the space between the top bar and the bottom controls. */
export function wordBand(i: number, s: Stage): Box {
  const g = bandGap(s)
  const h = (s.h - s.top - s.bottom - g * (COUNT - 1)) / COUNT
  return { x: g * 1.6, y: s.top + i * (h + g), w: s.w - g * 3.2, h }
}

/** Ring size: as big as fits the narrower way round, but never tiny on a tall phone. */
export const ringRadius = (s: Stage) => Math.min(s.h * 0.5, Math.max(s.w * 0.33, s.h * 0.23))
export const sheetLen = (s: Stage) => (ringRadius(s) * 2 * Math.PI) / COUNT
export const sheetWid = (s: Stage) => ringRadius(s) * 0.74
/** Climb from one sheet to the next: a full turn rises past one sheet's height, so the ends clear. */
export const ringRise = (s: Stage) => (sheetWid(s) * 1.18) / COUNT

const CARD_SHAPE = 1.38
export const cardWid = (s: Stage) => Math.min(s.h * 0.42, s.w * 0.5)
const THICK = 9
/** Thickness of a card hanging over its column, px. */
const SLAB = 26
const GAP = 13

const side = (i: number) => i - (COUNT - 1) / 2

/** Lingers on each whole number and whips to the next, never quite standing still. */
function steps(x: number): number {
  const n = Math.floor(x)
  const f = x - n
  return n + lerp(f, whip(clamp01((f - 0.05) / 0.9)), 0.84)
}

const PARADE_END = COUNT - 0.9
const T0 = steps(PARADE_END)
const paradeAt = (p: number) => clamp01((p - BEATS.parade[0]) / (BEATS.parade[1] - BEATS.parade[0])) * PARADE_END
/** The last spin gathers speed right up to the final slap. */
const RUN_UP = 0.13
const RUN_POW = 1.55
const LAST_TURN = 2 * COUNT - 1

/** How many places round the ring has turned: 0 = flexrouter in front, 1 = STUDIO/0, and so on. */
export function quarterTurns(p: number): number {
  if (p <= BEATS.parade[1]) return steps(paradeAt(p))
  const g = clamp01((p - BEATS.gather[0]) / (BEATS.gather[1] - BEATS.gather[0]))
  return T0 + (LAST_TURN - T0) * Math.pow(clamp01((g - RUN_UP) / (1 - RUN_UP)), RUN_POW) - 0.3 * hump(g, 0, 0.4)
}

/** Quarter turns per beat of travel, about -0.1..1 through a whip: what the ring leans by. */
const EPS = 0.0015
const turnRate = (p: number) => ((quarterTurns(p + EPS) - quarterTurns(p - EPS)) / (2 * EPS)) * 0.0175

/** When each sheet hits the stack: as it comes round to the front. */
export const SLAPS = Array.from({ length: COUNT }, (_, i) => {
  const g = RUN_UP + (1 - RUN_UP) * Math.pow((COUNT + i - T0) / (LAST_TURN - T0), 1 / RUN_POW)
  return lerp(BEATS.gather[0], BEATS.gather[1], g)
})

/** When each card hits its column. */
export const HITS = Array.from({ length: COUNT }, (_, i) => 0.89 + i * 0.0205)
/** The cards rise off the hand together, */
const RAISE: Span = [BEATS.deal[0], 0.862]
/** each draws itself up, */
const WIND = 0.0105
/** and drops. */
const DROP = 0.0135
/** Where the first one lets go. */
export const FALL_FROM = HITS[0] - DROP
/** The page is seen as a table top while the cards hang over it, and squarely again once the last is down. */
export const tableMix = (p: number) => beat(p, RAISE, smooth) * (1 - beat(p, [HITS[COUNT - 1] + 0.005, 0.999], smooth))
const TABLE = 33
/** How far over the page they hang. */
const hangHeight = (s: Stage) => restDistance(s) * (tall(s) ? 0.14 : 0.2)
/** How long a landing takes to settle. */
const SETTLE = 0.0145

const shudder = (p: number, at: readonly number[], over = KICK) => {
  let k = 0
  for (const t of at) k += kick(p, t, over)
  return k
}

/** The stack flips about this diagonal (degrees from horizontal, in the page). */
const DIAGONAL = -32
/** How far in p each card trails the one in front of it. */
const TRAIL = 0.0011
const flipAt = (p: number) => 360 * whip(clamp01((p - BEATS.tumble[0]) / (BEATS.tumble[1] - BEATS.tumble[0])), 0.13, 0.76)

const tall = (s: Stage) => s.w < s.h
/** Where the middle of the stack hangs. */
function stackAt(p: number, s: Stage) {
  const R = ringRadius(s)
  const f = beat(p, [BEATS.tumble[0], BEATS.fan[1]], smooth)
  return {
    y: lerp(0, cardWid(s) * (tall(s) ? 0.44 : 0.2), beat(p, BEATS.fan, smooth)) - R * 0.12 * hump(p, ...BEATS.tumble),
    z: lerp(R * 0.5, R * 0.42, f) - shudder(p, SLAPS) * R * 0.05,
  }
}

type Place = { x: number; y: number; z: number; flip: number; roll: number; heading: number; kappa: number }

/** A card's place in the stack, which tumbles and then opens into the fan. */
function stackPose(i: number, p: number, s: Stage): Place {
  const W = cardWid(s)
  const at = stackAt(p, s)
  // The top card leads, the ones under it trail; they part just enough to never touch.
  const flip = flipAt(p - (COUNT - 1 - i) * TRAIL)
  const spread = Math.abs(flipAt(p) - flipAt(p - (COUNT - 1) * TRAIL)) / (COUNT - 1)
  const open = beat(p, [BEATS.fan[0], BEATS.fan[0] + 0.03], smooth)
  const gap = GAP + W * 0.98 * Math.sin(Math.min(60, spread) * RAD) + W * 0.13 * open
  const tip = flip - 5 * shudder(p, SLAPS)
  const off = side(i) * gap
  const n = tip * RAD
  const d = DIAGONAL * RAD
  const o: Place = {
    x: off * Math.sin(n) * Math.sin(d),
    y: at.y - off * Math.sin(n) * Math.cos(d),
    z: at.z + off * Math.cos(n),
    flip: tip,
    roll: 0,
    heading: 0,
    kappa: 0,
  }
  if (p <= BEATS.fan[0]) return o

  // Opens from the top card down, each on its own arc; the open hand then keeps drifting.
  const f = whip(beat(p, stagger(BEATS.fan, COUNT - 1 - i, 0.22), (t) => t) * 0.86 + 0.14 * clamp01((p - BEATS.fan[0]) / 0.1))
  const drift = beat(p, [BEATS.fan[0], HITS[COUNT - 2]], smooth) - 0.5
  const k = side(i)
  if (tall(s)) {
    o.x += (k * W * 0.1 - drift * W * 0.2) * f
    o.y += (k * W * 0.35 - drift * W * 0.25) * f
    o.roll = (k * -7 + drift * 10) * f - 5 * f
  } else {
    o.x += (k * W * 0.5 - drift * W * 0.55) * f
    o.y += (k * k * W * 0.031 + k * drift * W * 0.12) * f
    o.roll = (k * 8 - drift * 14) * f
  }
  // Leaning the same way, so each card clears the next like shingles.
  o.heading = 9 * f
  o.kappa = (0.3 / W) * f
  return o
}

/** The last two bands curl the short way round, the others onward. */
const WAY_ROUND = [0, 0, 0, 360, 360]
/** On the way to the ring each band takes its own depth (in radii), so none passes through another. */
const PASS = [2.03, -0.11, -2.24, 0.16, 1.18]

export function sheetPose(i: number, p: number, s: Stage): Sheet {
  const full = sheetLen(s)
  const T = sheetWid(s)
  const rise = ringRise(s)

  // The word band.
  const band = wordBand(i, s)
  const bx = band.x + band.w / 2 - s.w / 2
  const by = band.y + band.h / 2 - s.h / 2

  // Onto the ring. One end is pulled first and the bend runs ahead of the travel, then rings a little.
  const own = beat(p, stagger(BEATS.curl, i, 0.3), (t) => t)
  const c = easeInOut(own)
  const bend = Math.pow(c, 0.62) * (1 + 0.16 * hump(own, 0.5, 1))
  const turn = quarterTurns(p)
  const rate = turnRate(p)
  // It opens out as it spins, and draws in tight before the last spin.
  const size = 1 + 0.07 * clamp01(rate) * c - 0.1 * beat(p, [BEATS.gather[0], BEATS.gather[0] + 0.045], smooth)
  const R = ringRadius(s) * size
  // Once round to the front it is on the stack, and leaves the ring for good.
  const heading = Math.max(-360, (i - turn) * STEP) - WAY_ROUND[i]
  // Drawn in, the sheets shorten with the ring, or their ends would run into each other.
  const L = full * Math.min(1, size * 0.995)
  const o: Sheet = {
    x: lerp(bx, R * Math.sin(heading * RAD), c),
    y: lerp(by, side(i) * rise, c),
    z: lerp(0, R * Math.cos(heading * RAD), c) + PASS[i] * R * smooth(clamp01(own * 5)) * (1 - smooth(clamp01((own - 0.35) / 0.6))),
    heading: heading * c,
    roll: Math.sin(c * Math.PI) * (i % 2 ? 1 : -1) * 6,
    flip: 0,
    kappa: bend / R,
    warp: 0.95 * hump(own, 0, 1) * (i % 2 ? 1 : -1),
    climb: (c * rise) / L,
    len: lerp(band.w, L, c),
    wid: lerp(band.h, T, c),
    card: 0,
    thick: 0,
    swell: beat(p, stagger(BEATS.swell, i, 0.35), smooth),
    lit: lerp(0.35, 1, c),
    front:
      beat(p, [BEATS.curl[1] - 0.03, BEATS.curl[1]], smooth) *
      (1 - beat(p, [BEATS.gather[0] + 0.03, SLAPS[0] - 0.012], smooth)),
    vivid: 1,
  }
  if (p <= BEATS.gather[0]) return o

  // Coming round to the front, each sheet straightens, takes the card's shape and slaps onto the stack.
  const W = cardWid(s)
  const near = clamp01(1 - ((COUNT + i - turn) * STEP) / (STEP * 0.933))
  if (near <= 0) return o
  const k = smooth(near)
  const slap = near * near * near
  const at = stackPose(i, p, s)
  o.card = k
  o.thick = THICK * k
  o.kappa = lerp(o.kappa, 0, k)
  o.climb *= 1 - k
  o.len = lerp(L, W, k)
  o.wid = lerp(T, W * CARD_SHAPE, k)
  o.x = lerp(o.x, at.x, slap)
  o.y = lerp(o.y, at.y, k)
  o.z = lerp(o.z, at.z, slap)
  o.flip = at.flip * slap
  if (p <= BEATS.fan[0]) return o
  o.roll = at.roll
  o.heading = -360 - WAY_ROUND[i] + at.heading
  o.kappa = at.kappa

  // Up out of the hand: straightened, and hung over its own column, still in the hand's order.
  const up = beat(p, RAISE, smoother)
  if (up <= 0) return o
  const col = s.columns[i]
  const cx = col.x + col.w / 2 - s.w / 2
  const cy = col.y + col.h / 2 - s.h / 2
  // Then it draws itself up, stops, and drops like a slab: slow to start, flat out when it hits.
  const over = hangHeight(s) * (1 + 0.55 * beat(p, [HITS[i] - DROP - WIND, HITS[i] - DROP * 1.15], easeOut))
  const t = clamp01((p - (HITS[i] - DROP)) / DROP)
  const fell = Math.pow(t, 2.2)
  const grown = lerp(0.84, 1, fell)
  const inward = lerp(0.9, 1, fell)
  o.x = lerp(at.x, cx * inward, up)
  o.y = lerp(at.y, cy * inward, up)
  o.z = lerp(at.z, over * (1 - fell), up)
  o.len = lerp(W, col.w * grown, up)
  o.wid = lerp(W * CARD_SHAPE, col.h * grown, up)
  o.roll = lerp(at.roll, 0, up)
  o.heading = -360 - WAY_ROUND[i] + at.heading * (1 - up)
  o.kappa = at.kappa * (1 - up)
  // It lands dead. Only the ones already down are knocked, the nearest hardest.
  for (let j = i + 1; j < COUNT; j++) o.z += (hop(p, HITS[j]) * W * 0.11) / (j - i)
  // They stay slabs until the last is down, then go flat as the view straightens.
  const print = 1 - beat(p, [HITS[COUNT - 1] + 0.006, 0.998], smooth)
  o.thick = lerp(THICK, SLAB, up) * print
  o.lit = print
  o.vivid = print
  return o
}
const hop = (p: number, at: number) => {
  const u = (p - at) / SETTLE
  return u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI * 2) ** 2 * (1 - u) ** 2
}

/** The sheet's rotation, row by row, in this file's axes (y down). */
export function rotation(o: Sheet, m: number[] = []): number[] {
  const cr = Math.cos(o.roll * RAD), sr = Math.sin(o.roll * RAD)
  const ch = Math.cos(o.heading * RAD), sh = Math.sin(o.heading * RAD)
  const cf = Math.cos(o.flip * RAD), sf = Math.sin(o.flip * RAD)
  const ax = Math.cos(DIAGONAL * RAD), ay = Math.sin(DIAGONAL * RAD)
  // Roll, then heading.
  const a = [ch * cr, -ch * sr, sh, sr, cr, 0, -sh * cr, sh * sr, ch]
  // Then the flip about (ax, ay, 0).
  const v = 1 - cf
  const f = [cf + ax * ax * v, ax * ay * v, ay * sf, ax * ay * v, cf + ay * ay * v, -ax * sf, -ay * sf, ax * sf, cf]
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) m[r * 3 + c] = f[r * 3] * a[c] + f[r * 3 + 1] * a[3 + c] + f[r * 3 + 2] * a[6 + c]
  return m
}

/** A point of the bent sheet (u, v in -0.5..0.5). The vertex shader does the same sum. */
export function sheetPoint(o: Sheet, u: number, v: number, m = rotation(o)): [number, number, number] {
  const s = u * o.len
  let x = 0
  let z = 0
  const N = 8
  for (let k = 0; k < N; k++) {
    const q = (s * (k + 0.5)) / N
    const a = o.kappa * (q + (o.warp * q * q) / o.len)
    x += (Math.cos(a) * s) / N
    z -= (Math.sin(a) * s) / N
  }
  const y = v * o.wid + s * o.climb
  return [m[0] * x + m[1] * y + m[2] * z + o.x, m[3] * x + m[4] * y + m[5] * z + o.y, m[6] * x + m[7] * y + m[8] * z + o.z]
}

/** Distance at which one unit at z = 0 is one CSS px, for the resting field of view. */
export const restDistance = (s: Stage) => s.h * 1.55
const restFov = (Math.atan(0.5 / 1.55) * 2) / RAD

/** The camera circles a point: how high the view is there, and from which angle it looks. */
export function cameraPose(p: number, s: Stage): Camera {
  const R = ringRadius(s)
  const W = cardWid(s)
  const turn = quarterTurns(p)
  const rate = turnRate(p)
  const ring = beat(p, BEATS.curl) * (1 - beat(p, [SLAPS[1], SLAPS[COUNT - 1] + 0.02], smooth))
  const stack = beat(p, [BEATS.gather[0], SLAPS[COUNT - 1]], smooth)
  const under = hump(p, BEATS.gather[1] - 0.012, BEATS.fan[1] - 0.02)
  const fan = beat(p, [BEATS.tumble[1] - 0.07, BEATS.fan[1]], smooth)
  const rest = beat(p, [BEATS.fan[1] + 0.005, HITS[0] - DROP], smooth)

  const at = stackAt(p, s)
  let view = lerp(s.h, s.h + R * 0.4, beat(p, BEATS.curl))
  // While a sheet reads, the camera creeps in and round it; each whip throws it back again.
  const creep = paradeAt(p) - steps(paradeAt(p))
  view += R * (0.2 * Math.max(-0.3, rate) - 0.4 * creep - 0.14 * hump(p, BEATS.gather[0] - 0.03, SLAPS[0])) * ring
  // A phone is narrower than the card is tall, so there the width decides.
  const close = tall(s) ? (W * 1.5 * s.h) / s.w : W * CARD_SHAPE * 1.42
  view = lerp(view, close, stack)
  view += W * 0.08 * under
  view = lerp(view, tall(s) ? (W * 1.12 * s.h) / s.w : W * CARD_SHAPE * 1.2, fan)
  view = lerp(view, s.h, rest)
  const table = tableMix(p)
  view *= 1 + (tall(s) ? 0.12 : 0.24) * table
  view *= 1 - 0.035 * shudder(p, SLAPS) - 0.03 * shudder(p, HITS, SETTLE)

  let fov = lerp(restFov, 44, stack)
  fov = lerp(fov, 50, fan)
  fov = lerp(fov, restFov, rest)

  const d = view / 2 / Math.tan((fov / 2) * RAD)
  const pitch = (14 + 2.5 * Math.sin(turn * 2.1)) * ring + 6 * stack * (1 - fan) - 30 * under + 5 * fan * (1 - rest) - TABLE * table
  const yaw = (24 * creep + 3 * Math.sin(turn * 1.7 + 0.6)) * ring - 27 * under + 6 * fan * (1 - rest) * (1 - 2 * beat(p, [BEATS.fan[0], HITS[1]], smooth))
  const roll =
    (2.4 * Math.sin(turn * 0.9) + 5.5 * rate) * ring + 9 * under - 3 * fan * (1 - rest) +
    1.4 * shudder(p, SLAPS) +
    HITS.reduce((r, at, i) => r - side(i) * 0.32 * kick(p, at, SETTLE), 0)
  const hold = stack * (1 - rest)
  // The ring climbs, so follow the height of whichever sheet is in front.
  const level = side(Math.min(COUNT - 1, Math.max(0, turn))) * ringRise(s) * 0.62 * ring
  const cp = Math.cos(pitch * RAD)
  return {
    x: Math.sin(yaw * RAD) * cp * d,
    y: level + at.y * hold * 0.25 - Math.sin(pitch * RAD) * d - s.h * 0.016 * shudder(p, HITS, SETTLE),
    z: at.z * hold + Math.cos(yaw * RAD) * cp * d,
    pitch,
    yaw,
    roll,
    fov,
  }
}

/** The shadow a card throws on the page behind it: middle and half size in viewport px, turn, softness px, strength. */
export function cardShadow(o: Sheet, cam: Camera, s: Stage, p: number, out: number[]): number[] {
  const d = Math.max(1, cam.z - o.z)
  const scale = s.h / 2 / Math.tan((cam.fov / 2) * RAD) / d
  const high = Math.max(0, o.z) / cardWid(s)
  out[0] = s.w / 2 + (o.x - cam.x) * scale + high * 40
  out[1] = s.h / 2 + (o.y - cam.y) * scale + high * 90
  out[2] = (o.len / 2) * scale
  out[3] = (o.wid / 2) * scale
  out[4] = -o.roll * RAD
  out[5] = 6 + high * 90
  // Gone at contact, which is what makes the card look as if it has landed.
  // Over the table the cards throw real ones instead.
  out[6] = 0.3 * Math.min(1, high * 7) * beat(p, BEATS.fan, smooth) * (1 - tableMix(p))
  return out
}

/** The order to paint the sheets in, far to near. In the stack that is the cards' own order, whichever side it is seen from. */
export function paintOrder(o: readonly Sheet[], cam: Camera, p: number, out: number[]): number[] {
  for (let i = 0; i < COUNT; i++) out[i] = i
  // Hung over their columns they lie flat side by side, so height alone decides.
  if (p >= RAISE[1]) return out.sort((a, b) => o[a].z - o[b].z || a - b)
  if (p >= BEATS.fan[0]) return out
  if (p >= SLAPS[COUNT - 1]) {
    const m = rotation(o[1])
    const facing = (cam.x - o[1].x) * m[2] + (cam.y - o[1].y) * m[5] + (cam.z - o[1].z) * m[8]
    return facing < 0 ? out.reverse() : out
  }
  const far = (i: number) => (cam.x - o[i].x) ** 2 + (cam.y - o[i].y) ** 2 + (cam.z - o[i].z) ** 2
  return out.sort((a, b) => far(b) - far(a))
}

/** The page's colours: 0 = the site's orange, 1 = the flagship floods; then 0..1 to paper. */
export const floodMix = (p: number) => beat(p, [0.1, 0.215], smooth)
export const paperMix = (p: number) => beat(p, BEATS.paper, smooth)

/** Which flagship's colour fills the page. It follows the ring, then turns once for the stack closing, the flip and the fan. */
export function pageTurns(p: number): number {
  if (p <= BEATS.gather[0]) return quarterTurns(p)
  return (
    lerp(T0, COUNT, beat(p, [SLAPS[1], SLAPS[COUNT - 1] + 0.012])) +
    beat(p, [BEATS.tumble[0] + 0.03, BEATS.tumble[1] - 0.03]) +
    beat(p, [BEATS.fan[0] + 0.012, BEATS.fan[1] - 0.012])
  )
}
/** The names on the page thin out once the cards take over. */
export const nameMix = (p: number) => 1 - beat(p, [BEATS.gather[0] + 0.02, SLAPS[COUNT - 1]], smooth)

/** A sheet's four corners on screen, viewport px. The camera's own turn is undone first. */
function corners(o: Sheet, cam: Camera, s: Stage): Array<readonly [number, number]> {
  const m = rotation(o)
  const cy = Math.cos(cam.yaw * RAD), sy = Math.sin(cam.yaw * RAD)
  const cp = Math.cos(cam.pitch * RAD), sp = Math.sin(cam.pitch * RAD)
  const cr = Math.cos(cam.roll * RAD), sr = Math.sin(cam.roll * RAD)
  const f = s.h / 2 / Math.tan((cam.fov / 2) * RAD)
  return ([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const).map(([u, v]) => {
    const q = sheetPoint(o, u, v, m)
    const [x, y, z] = [q[0] - cam.x, cam.y - q[1], q[2] - cam.z]
    const x1 = x * cy - z * sy
    const z1 = x * sy + z * cy
    const y1 = y * cp - z1 * sp
    const z2 = y * sp + z1 * cp
    const k = f / Math.max(1, -z2)
    return [s.w / 2 + (x1 * cr + y1 * sr) * k, s.h / 2 - (-x1 * sr + y1 * cr) * k] as const
  })
}

function inside(px: number, py: number, quad: Array<readonly [number, number]>): boolean {
  let sign = 0
  for (let i = 0; i < 4; i++) {
    const a = quad[i]
    const b = quad[(i + 1) % 4]
    const c = Math.sign((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]))
    if (sign && c && c !== sign) return false
    sign = c || sign
  }
  return true
}

/** Each sheet's own ground, in the same terms as the page's below. */
const SHEET_TONES = [0, 2, 2, 0, 0]
/** Whether the top bar's text should be light: judged from what is really behind its two ends, page or sheet. */
export function barTone(p: number, s: Stage): 'light' | 'dark' {
  const front = ((Math.round(pageTurns(p)) % COUNT) + COUNT) % COUNT
  // 0 is a dark ground, 1 a bright colour, 2 white or paper.
  const page = paperMix(p) > 0.9 ? 2 : floodMix(p) > 0.9 && front === COUNT - 1 ? 0 : 1
  const cam = cameraPose(p, s)
  const poses = SHEET_TONES.map((_, i) => sheetPose(i, p, s))
  const quads = poses.map((o) => corners(o, cam, s))
  const order = paintOrder(poses, cam, p, [])
  const grounds = [60, s.w - 90].map((x) => order.reduce((under, i) => (inside(x, s.top / 2, quads[i]) ? SHEET_TONES[i] : under), page))
  return grounds.includes(0) && !grounds.includes(2) ? 'light' : 'dark'
}

/** The archive tokens' share of the ring, and how far the closing stack has thrown them. */
export const tokenMix = (p: number) => beat(p, [0.13, 0.24], easeOut) * (p < BLAST[1] ? 1 : 0)
const BLAST: Span = [SLAPS[COUNT - 1], SLAPS[COUNT - 1] + 0.075]
export const blastMix = (p: number) => clamp01((p - BLAST[0]) / (BLAST[1] - BLAST[0]))
