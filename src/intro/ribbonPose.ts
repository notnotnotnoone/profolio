/**
 * Ribbon spiral intro: the pure choreography.
 *
 * Each flagship is one paper-thin sheet, landscape L x T, where L is the deck's height and T is a
 * quarter of its width. Its face is the deck's own column art, cover-fitted, so it reads as a small
 * landscape card.
 *
 * Scroll progress p (0..1) drives overlapping beats. Each sheet has its own window inside a beat, so
 * they arrive, curl and land one after another instead of all at once:
 *   heroOut  the intro text leaves to the side
 *   fly      four small cards arrive on ONE row: STUDIO/0 drops in from the top, then the others slide
 *            in from the left and right
 *   curl     each sheet in turn bends into an arc and swings onto the ring, climbing like a helix
 *   spin     the ring turns two full rotations (eased, fastest in the middle) while the camera looks
 *            down on it a little; the spin finishes before any sheet starts to unwind
 *   unwind   the ring opens; each sheet flattens and lands back on that same centred row
 *   grow     (columnBox) the four cards swell sideways until together they fill the width, then
 *            stretch up and down until they fill the height: the deck's four columns
 *
 * A sheet is drawn as N vertical slices hinged along an arc of curvature `kappa`, so it reads as bent
 * paper. Everything here is plain math so it can be tested without a DOM.
 */

export type Geo = {
  /** Sheet length (deck height). */
  L: number
  /** Sheet width (a quarter of the deck width). */
  T: number
  /** Stage (deck-stage box) size. */
  W: number
  H: number
}

export type Pose = {
  cx: number
  cy: number
  cz: number
  pitch: number
  heading: number
  roll: number
  /** 1 / bend radius in px; 0 is flat. */
  kappa: number
  /** Rise per px of length: the helix climb. */
  slope: number
  scale: number
}

type Span = readonly [number, number]
/**
 * Raw choreography timeline (q units). Beats are written in these units and intro progress p is the
 * timeline normalised to 0..1: p = q / TIMELINE_Q. The arrival keeps its original numbers, the
 * spiral is twice as long, and the finale is shifted to follow it.
 */
export const TIMELINE_Q = 1.82
/** Raw timeline position -> intro progress p (0..1). */
export const at = (q: number) => q / TIMELINE_Q

export const BEATS = {
  heroOut: [at(0), at(0.1)] as Span,
  /** Indexed by sheet (flexrouter, STUDIO/0, Completionist, lynxhorizon-1); STUDIO/0 drops in first. */
  fly: [[at(0.13), at(0.25)], [at(0.05), at(0.17)], [at(0.17), at(0.29)], [at(0.23), at(0.35)]] as readonly Span[],
  /** Outer cards peel onto the ring first, then the inner ones, the centre card last, so none cross on the shared row. */
  curl: [[at(0.38), at(0.48)], [at(0.44), at(0.54)], [at(0.42), at(0.52)], [at(0.4), at(0.5)]] as readonly Span[],
  /** Two full rotations, finishing before any sheet starts to unwind. */
  spin: [at(0.56), at(1.16)] as Span,
  /** After the full spin, each sheet peels off in turn. */
  unwind: [[at(1.16), at(1.56)], [at(1.19), at(1.62)], [at(1.18), at(1.6)], [at(1.17), at(1.58)]] as readonly Span[],
}

export const TURNS = 2
/** Where on the ring sheet 0 sits when it is built: at the back, so the stack opens up in front of it. */
export const RING_PHASE = 180
/** Least helix climb per sheet (x L). */
export const SLOPE = 0.16
/** Extra climb beyond one sheet height per turn, so the last sheet clears the first at the seam. */
export const SEAM_CLEAR = 1.18
/** Climb per sheet (x L): enough that one turn of the helix rises past a sheet's height. */
export const helixSlope = (g: Geo) => Math.max(SLOPE, (SEAM_CLEAR * g.T) / (RIBBON_COUNT * g.L))
export const TILT_DEG = 14
export const RING_SCALE = 0.85
/** How far the camera backs off while the ring is up (x ring radius), so it never balloons past the edges. */
export const RING_PULLBACK = 0.8
/** Share of the swing (0-1) before a ribbon starts to grow and climb into the helix. */
export const CURL_LAG = 0.6
/** While the sheets flatten and stand up they sit on different depth planes (x L), so none can cut another. */
export const UNWIND_DEPTH = 0.12
/** Row spacing (x T) the sheets pass through: more than a sheet's height, so the bands never overlap. */
export const UNWIND_ROW_GAP = 1.1
export const UNWIND_ROWS: Span = [0, 0.25]
export const UNWIND_OPEN: Span = [0.15, 0.6]
/** Starts after the last sheet has opened, so a standing sheet never meets one still on the ring. */
export const UNWIND_STAND: Span = [0.75, 0.96]
/** The four cards on their centred row: each is this share of the stage width, with this gap between. */
export const CARD_FRAC = 0.205
export const CARD_GAP = 0.032
/** Cards swell sideways to fill the width, then stretch to fill the height. */
export const GROW_W: Span = [at(1.68), at(1.75)]
export const GROW_H: Span = [at(1.74), at(1.805)]
/** From here the sheets are swapped for the (identical, flat) cards that grow. */
export const LAND_AT = at(1.662)
export const UNWIND_CLOSE: Span = [0.93, 1]
export const SLICES = 48

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
/** Fast start, hard brake, a small overshoot: the punchy arrival. */
export const easePunch = (t: number) => {
  const c = 1.1
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const rad = (d: number) => (d * Math.PI) / 180

/** Eased progress of p through the [a, b] beat. */
export const beat = (p: number, [a, b]: Span, ease = easeInOut) => ease(clamp01((p - a) / (b - a)))

export const RIBBON_COUNT = 4
/** Radius at which RIBBON_COUNT arcs of length L close into one ring. */
export const ringRadius = (L: number) => (RIBBON_COUNT * L) / (2 * Math.PI)

export type I = 0 | 1 | 2 | 3
export const RIBBON_IDS: readonly I[] = [0, 1, 2, 3]
/** Signed slot around the row centre: -1.5, -0.5, 0.5, 1.5 for four sheets. */
const sideOf = (i: I) => i - (RIBBON_COUNT - 1) / 2

/** Scale of the sheets while they are small cards: each card is CARD_FRAC of the stage width. */
export const stageScale = (g: Geo) => (CARD_FRAC * g.W) / g.L
/** Centre-to-centre distance of neighbouring cards on the row. */
export const cardSpacing = (g: Geo) => (CARD_FRAC + CARD_GAP) * g.W

export function ribbonPose(i: I, p: number, g: Geo): Pose {
  const R = ringRadius(g.L)
  const fly = beat(p, BEATS.fly[i], easePunch)
  const curl = beat(p, BEATS.curl[i])
  const unwind = beat(p, BEATS.unwind[i])
  const spin = beat(p, BEATS.spin) * TURNS * 360
  const side = sideOf(i)
  const sc = stageScale(g)

  // 1. Staging: four small landscape cards on one row, left to right.
  const sp = cardSpacing(g)
  const stage = { x: side * sp, y: 0, z: 0, roll: 0 }
  const off = g.W / 2 + (g.L * sc) / 2 + 80
  const start =
    i === 0
      ? { x: -off, y: 0, z: 0, roll: -6 } // slides in from the left
      : i === 1
        ? { x: 0, y: -(g.H / 2 + g.T * sc), z: 140, roll: 0 } // drops in from the top
        : i === 2
          ? { x: off, y: 0, z: 0, roll: 5 } // slides in from the right
          : { x: off, y: 0, z: 0, roll: 8 } // follows from further right
  let x = lerp(start.x, stage.x, fly)
  let y = lerp(start.y, stage.y, fly)
  let z = lerp(start.z, stage.z, fly)
  let heading = 0
  let pitch = 0
  let roll = lerp(start.roll, stage.roll, fly)
  let scale = sc

  // 2. Curl into the ring: each sheet in turn grows, moves onto its arc of the circle and bends to follow it.
  // The swing (position, turn, bend) follows `curl`; size, height and helix tilt follow `late`, which
  // trails it, so a ribbon stays small in its own height band until it has swung clear of the others.
  const late = beat(curl, [CURL_LAG, 1])
  const theta = RING_PHASE + (i * 360) / RIBBON_COUNT + spin
  x = lerp(x, R * Math.sin(rad(theta)), curl)
  z = lerp(z, R * Math.cos(rad(theta)), curl)
  y = lerp(y, side * helixSlope(g) * g.L, late)
  heading = lerp(heading, theta, curl)
  roll = lerp(roll, 0, curl)
  scale = lerp(scale, 1, late)
  let kappa = curl / R
  let slope = -late * helixSlope(g)

  // 3. Unwind, in overlapping moves, each leaving the sheets apart from each other:
  // (a) the helix relaxes into separate height bands, so the sheets are in clear bands;
  // (b) the ring opens: each sheet swings and flattens onto its own depth plane (parallel planes can't cut)
  //     and slides to its slot on the row;
  // (c) the bands settle onto the one centre line, (d) the planes close to depth 0: the row of cards.
  if (unwind > 0) {
    const rows = beat(unwind, UNWIND_ROWS)
    const open = beat(unwind, UNWIND_OPEN)
    const settle = beat(unwind, UNWIND_STAND)
    const close = beat(unwind, UNWIND_CLOSE)
    const endTheta = RING_PHASE + (i * 360) / RIBBON_COUNT + TURNS * 360
    const settled = 360 * Math.round(endTheta / 360)
    const plane = side * UNWIND_DEPTH * g.L
    y = lerp(y, side * UNWIND_ROW_GAP * g.T * sc, rows)
    scale = lerp(scale, sc, rows)
    slope *= 1 - rows
    x = lerp(x, side * sp, open)
    z = lerp(lerp(z, plane, open), 0, close)
    heading = lerp(heading, settled, open)
    kappa *= 1 - open
    y = lerp(y, 0, settle)
  }
  return { cx: x, cy: y, cz: z, pitch, heading, roll, kappa, slope, scale }
}

/** Whole-scene camera: backs off and looks down on the ring, then levels out for the finale. */
export function worldPose(p: number, g: Geo): { scale: number; tilt: number; z: number } {
  const ring = RIBBON_IDS.reduce((n: number, i) => n + beat(p, BEATS.curl[i]), 0) / RIBBON_COUNT // eases in as the sheets start to curl
  const open = RIBBON_IDS.reduce((n: number, i) => n + beat(p, BEATS.unwind[i]), 0) / RIBBON_COUNT // levels out with the last sheet, not the first
  const k = ring * (1 - open)
  return { scale: lerp(1, RING_SCALE, k), tilt: TILT_DEG * k, z: -ringRadius(g.L) * RING_PULLBACK * k }
}

/** Intro text: slides off to the left and fades. */
export function heroPose(p: number, stageW: number): { x: number; opacity: number } {
  const t = beat(p, BEATS.heroOut, easeOut)
  return { x: -t * (stageW * 0.75), opacity: 1 - clamp01((p - at(0.03)) / (at(0.12) - at(0.03))) }
}

/** CSS transform of slice k (of n) of a sheet in pose `pose`. */
export function sliceTransform(pose: Pose, k: number, n: number, L: number, back = false): string {
  const s = ((k + 0.5) / n) * L - L / 2
  const a = pose.kappa * s
  const lx = pose.kappa < 1e-7 ? s : Math.sin(a) / pose.kappa
  const lz = pose.kappa < 1e-7 ? 0 : -(1 - Math.cos(a)) / pose.kappa
  const ly = -s * pose.slope
  // The helix climb is a shear, not a turn: slice edges stay vertical, so neighbours meet edge to edge
  // and the ribbon's top and bottom edges run unbroken (a turned slice leaves a notch at each seam).
  const tilt = -(Math.atan(pose.slope) * 180) / Math.PI
  return (
    `translate3d(${pose.cx.toFixed(1)}px,${pose.cy.toFixed(1)}px,${pose.cz.toFixed(1)}px) scale(${pose.scale.toFixed(3)}) ` +
    `rotateX(${pose.pitch.toFixed(2)}deg) rotateY(${pose.heading.toFixed(2)}deg) rotateZ(${pose.roll.toFixed(2)}deg) ` +
    `translate3d(${lx.toFixed(1)}px,${ly.toFixed(1)}px,${lz.toFixed(1)}px) ` +
    `rotateY(${((a * 180) / Math.PI).toFixed(2)}deg) skewY(${tilt.toFixed(2)}deg)` +
    (back ? ' rotateY(180deg)' : '')
  )
}

export type ColBox = {
  /** Centre offset from the stage centre, and size, in px. */
  x: number
  y: number
  w: number
  h: number
  /** 1 while the card still shows its horizontal name; fades out as it stretches tall. */
  label: number
  /** The flat card has taken over from the sheet. */
  live: boolean
}

/** The landed card, swelling sideways to its column of the width, then stretching to the full height. */
export function columnBox(i: I, p: number, g: Geo): ColBox {
  const side = sideOf(i)
  const sc = stageScale(g)
  const gw = beat(p, GROW_W)
  const gh = beat(p, GROW_H)
  const colW = g.W / RIBBON_COUNT
  return {
    x: lerp(side * cardSpacing(g), side * colW, gw),
    y: 0,
    w: lerp(g.L * sc, colW, gw),
    h: lerp(g.T * sc, g.H, gh),
    label: 1 - beat(p, [at(1.74), at(1.77)]),
    live: p >= LAND_AT,
  }
}

/**
 * Scroll stretches (scroll units per unit of p). The arrival and finale are scaled by TIMELINE_Q so
 * their raw per-unit wheel speed is unchanged; the spiral keeps its doubled raw span, but its
 * stretch is 1.5x lighter than the old 4 so the ring (the circle part) turns 1.5x faster per
 * scroll pixel while every beat, rotation and hold stays exactly the same in p.
 */
export const SPIRAL_STRETCH = 4 / 1.5
export const SPIRAL_SPAN: Span = [at(0.36), at(1.68)]
/** Likewise the finale, where the cards grow into the four 25% columns and hold. */
export const GROW_STRETCH = 2.5 * TIMELINE_Q
export const GROW_SPAN: Span = [at(1.68), 1]
const ARRIVAL_STRETCH = TIMELINE_Q

/** Stretches of p and how many times more scroll each one gets, in order. */
const SEGMENTS: ReadonlyArray<readonly [Span, number]> = [
  [[0, SPIRAL_SPAN[0]], ARRIVAL_STRETCH],
  [SPIRAL_SPAN, SPIRAL_STRETCH],
  [GROW_SPAN, GROW_STRETCH],
]
/** Total scroll length relative to an unstretched intro (so wheel and key speeds stay the same elsewhere). */
export const SCROLL_LENGTH = SEGMENTS.reduce((n, [[a, b], k]) => n + (b - a) * k, 0)

/**
 * Scroll position (0..1) to choreography progress p (0..1). Inside a stretched segment p advances
 * 1/stretch as fast, so that part takes more scroll without touching the beats.
 */
export function scrollToProgress(s: number): number {
  let d = clamp01(s) * SCROLL_LENGTH
  for (const [[a, b], k] of SEGMENTS) {
    const len = (b - a) * k
    if (d <= len) return a + d / k
    d -= len
  }
  return 1
}
