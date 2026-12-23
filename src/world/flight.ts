/**
 * The opening's choreography, as plain math (no DOM, no WebGL) so it can be tested.
 *
 * The handle fills the screen as four stacked words: not / not / not / noone. Each word is cut from
 * one flagship's texture. Scrolling (progress p, 0..1) then runs:
 *   swell    the slits in the letters close, so each word becomes a solid band
 *   curl     the four bands bend and join into one rising ring
 *   parade   the ring turns, stopping on each flagship while its colour floods the page
 *   dive     the camera climbs over the ring's edge and drops inside it
 *   inside   the four worlds go past from within, filling the view
 *   out      the camera lifts back out
 *   land     the ring opens, and each sheet slams onto its column of the deck
 *
 * Units are CSS px from the viewport's centre, y down, z toward the viewer. At z = 0 the resting
 * camera maps 1 unit to 1 CSS px, which is how the landing lines up with the real deck.
 */

export type Span = readonly [number, number]
export type Box = { x: number; y: number; w: number; h: number }

/** The viewport, and the four boxes (viewport px) the deck's closed columns occupy at boot. */
export type Stage = { w: number; h: number; top: number; bottom: number; columns: readonly Box[] }

export type Sheet = {
  x: number
  y: number
  z: number
  /** Degrees about the vertical axis. */
  heading: number
  roll: number
  /** 1 / bend radius; 0 is flat. */
  kappa: number
  /** Drop per px along the sheet: the ring's helix. */
  climb: number
  len: number
  wid: number
  /** 0 = letters, 1 = solid band. */
  swell: number
  /** Strength of the studio light and gloss; 0 is the flat printed texture. */
  lit: number
  /** Text on the outer / inner face. */
  front: number
  back: number
  /** 1 = full-strength ink, 0 = the deck's quiet strip. */
  vivid: number
}

export type Camera = { x: number; y: number; z: number; pitch: number; roll: number; fov: number }

export const COUNT = 4
export const TURNS = 2

export const BEATS = {
  swell: [0.03, 0.105] as Span,
  curl: [0.095, 0.215] as Span,
  parade: [0.215, 0.47] as Span,
  dive: [0.47, 0.575] as Span,
  inside: [0.575, 0.77] as Span,
  out: [0.77, 0.86] as Span,
  land: [0.845, 0.965] as Span,
  /** The page colour takes over from the last flood. */
  paper: [0.875, 0.965] as Span,
}

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 4)
const smooth = (t: number) => t * t * (3 - 2 * t)
export const beat = (p: number, [a, b]: Span, ease = easeInOut) => ease(clamp01((p - a) / (b - a)))

/** Each sheet runs its beat a little after the one before it. */
const stagger = ([a, b]: Span, i: number, share = 0.4): Span => {
  const step = ((b - a) * share) / (COUNT - 1)
  return [a + i * step, b - (COUNT - 1 - i) * step]
}

/** Margin around, and gap between, the word bands. */
export const bandGap = (s: Stage) => Math.max(6, Math.min(s.w, s.h) * 0.012)

/** The word bands: four equal rows filling the space between the top bar and the bottom controls. */
export function wordBand(i: number, s: Stage): Box {
  const g = bandGap(s)
  const h = (s.h - s.top - s.bottom - g * (COUNT - 1)) / COUNT
  return { x: g * 1.6, y: s.top + i * (h + g), w: s.w - g * 3.2, h }
}

/** Ring size: as big as fits the narrower way round, but never tiny on a tall phone. */
export const ringRadius = (s: Stage) => Math.min(s.h * 0.5, Math.max(s.w * 0.33, s.h * 0.2))
export const sheetLen = (s: Stage) => (ringRadius(s) * Math.PI) / 2
export const sheetWid = (s: Stage) => ringRadius(s) * 0.74
/** Climb from one sheet to the next: a full turn rises past one sheet's height, so the ends clear. */
export const ringRise = (s: Stage) => (sheetWid(s) * 1.18) / COUNT

/** Eases each quarter turn so the ring lingers on a flagship and whips to the next. */
function dwell(x: number): number {
  const n = Math.floor(x)
  const f = x - n
  return n + lerp(f, smooth(smooth(f)), 0.82)
}

/** How many quarter turns the ring has made: 0 = flexrouter in front, 1 = STUDIO/0, and so on. */
export function quarterTurns(p: number): number {
  const steps: ReadonlyArray<readonly [Span, number, number]> = [
    [BEATS.parade, 0, 3.12],
    [BEATS.dive, 3.12, 4],
    [BEATS.inside, 4, 7],
    [BEATS.out, 7, 8],
  ]
  for (const [[a, b], from, to] of steps) {
    if (p <= b) return dwell(lerp(from, to, clamp01((p - a) / (b - a))))
  }
  return TURNS * COUNT
}

const side = (i: number) => i - (COUNT - 1) / 2

export function sheetPose(i: number, p: number, s: Stage): Sheet {
  const R = ringRadius(s)
  const L = sheetLen(s)
  const T = sheetWid(s)
  const rise = ringRise(s)

  // The word band.
  const band = wordBand(i, s)
  const bx = band.x + band.w / 2 - s.w / 2
  const by = band.y + band.h / 2 - s.h / 2
  const swell = beat(p, stagger(BEATS.swell, i, 0.35), smooth)

  // Onto the ring. The bend leads, so a band visibly curls before it travels.
  const c = beat(p, stagger(BEATS.curl, i, 0.35))
  const bend = Math.pow(c, 0.7)
  const theta = i * 90 - quarterTurns(p) * 90
  const rad = (theta * Math.PI) / 180
  let x = lerp(bx, R * Math.sin(rad), c)
  let y = lerp(by, side(i) * rise, c)
  let z = lerp(0, R * Math.cos(rad), c)
  let heading = lerp(0, theta, c)
  let kappa = bend / R
  let climb = (c * rise) / L
  let len = lerp(band.w, L, c)
  let wid = lerp(band.h, T, c)
  const roll = Math.sin(c * Math.PI) * (i % 2 ? 1 : -1) * 5

  // Off the ring and onto the deck's columns, one slam after another.
  const own = stagger(BEATS.land, i, 0.45)
  const l = beat(p, own)
  if (l > 0) {
    const col = s.columns[i]
    const flat = beat(l, [0, 0.62], smooth)
    const settled = -TURNS * 360 + (i > 1 ? 360 : 0)
    x = lerp(x, col.x + col.w / 2 - s.w / 2, l)
    y = lerp(y, col.y + col.h / 2 - s.h / 2, l)
    // Swing out toward the viewer on the way, each on its own depth, then punch into the page.
    z = lerp(z, 0, l) + Math.sin(l * Math.PI) * R * (0.25 + 0.16 * i)
    heading = lerp(heading, settled, flat)
    kappa *= 1 - flat
    climb *= 1 - flat
    len = lerp(len, col.w, beat(l, [0.2, 1], easeInOut))
    wid = lerp(wid, col.h, beat(l, [0.3, 1], easeInOut))
  }

  const text = 1 - beat(p, [BEATS.out[0] + 0.03, BEATS.out[1]])
  return {
    x,
    y,
    z,
    heading,
    roll,
    kappa,
    climb,
    len,
    wid,
    swell,
    lit: lerp(0.35, 1, c) * (1 - beat(l, [0.55, 1], smooth)),
    front: beat(p, [BEATS.curl[1] - 0.03, BEATS.curl[1] + 0.005], smooth) * text,
    back: beat(p, [BEATS.dive[0], BEATS.dive[1] - 0.03], smooth) * text,
    vivid: 1 - beat(l, [0.5, 1], smooth),
  }
}

/** Distance at which one unit at z = 0 is one CSS px, for the resting field of view. */
export const restDistance = (s: Stage) => s.h * 1.55
const restFov = (Math.atan(0.5 / 1.55) * 2 * 180) / Math.PI

export function cameraPose(p: number, s: Stage): Camera {
  const D = restDistance(s)
  const R = ringRadius(s)
  const T = sheetWid(s)
  const ring = beat(p, BEATS.curl) * (1 - beat(p, [BEATS.land[0], BEATS.land[1] - 0.03]))
  const down = clamp01((p - BEATS.dive[0]) / (BEATS.dive[1] - BEATS.dive[0]))
  const up = clamp01((p - BEATS.out[0]) / (BEATS.out[1] - BEATS.out[0]))
  const inside = smooth(down) * (1 - smooth(up))

  // Outside: back off a little and look slightly down on the ring.
  const tilt = 15 * ring * (1 - inside)
  const a = (tilt * Math.PI) / 180
  const d = D + R * 0.62 * ring
  let y = -Math.sin(a) * d
  let z = Math.cos(a) * d

  // Inside: stand at the centre, level, tracking the height of the sheet straight ahead.
  const ahead = quarterTurns(p) + 2
  const at = (n: number) => side(((n % COUNT) + COUNT) % COUNT) * ringRise(s)
  const n = Math.floor(ahead)
  const level = lerp(at(n), at(n + 1), smooth(ahead - n))
  y = lerp(y, level, inside)
  z = lerp(z, R * 0.12, inside)
  // Clear the front sheet's top edge while crossing over it.
  const hop = Math.sin(clamp01(inside) * Math.PI)
  y -= hop * T * 0.55

  return {
    x: 0,
    y,
    z,
    pitch: lerp(tilt, 0, inside) + hop * 9,
    roll: Math.sin(quarterTurns(p) * 0.9) * 3.2 * ring * (1 - 0.4 * inside),
    fov: lerp(restFov, 50, inside),
  }
}

/** The page's colours: 0 = the site's orange, 1 = the flagship floods; then 0..1 to paper. */
export const floodMix = (p: number) => beat(p, [0.12, 0.235], smooth)
export const paperMix = (p: number) => beat(p, BEATS.paper, smooth)

/** The archive tokens' share of the ring: in as it forms, gone before it opens. */
export const tokenMix = (p: number) => beat(p, [0.15, 0.25], easeOut) * (1 - beat(p, [0.79, 0.87]))
