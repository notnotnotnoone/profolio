/**
 * Ribbon spiral intro: the pure choreography.
 *
 * Each flagship is one paper-thin sheet, landscape L x T, where L is the deck's height and T is a
 * third of its width. That is the settled column turned on its side, so the finale is just the sheet
 * standing up (roll -90deg) into its column, with no resize.
 *
 * Scroll progress p (0..1) drives overlapping beats. Each sheet has its own window inside a beat, so
 * they arrive, curl and land one after another instead of all at once:
 *   heroOut  the intro text leaves to the side
 *   fly      sheets arrive flat, in separate depth layers, one per row: left, then top, then right
 *   curl     each sheet in turn bends into an arc and swings onto the ring, climbing like a helix
 *   spin     the ring turns (eased, fastest in the middle) while the camera looks down on it a little
 *   unwind   the ring opens; each sheet flattens, stands up and slides into its column, left to right
 *
 * A sheet is drawn as N vertical slices hinged along an arc of curvature `kappa`, so it reads as bent
 * paper. Everything here is plain math so it can be tested without a DOM.
 */

export type Geo = {
  /** Sheet length (deck height). */
  L: number
  /** Sheet width (a third of the deck width). */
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
export const BEATS = {
  heroOut: [0, 0.1] as Span,
  /** Per sheet (left, top, right). */
  fly: [[0.06, 0.2], [0.13, 0.27], [0.2, 0.34]] as readonly Span[],
  curl: [[0.38, 0.58], [0.42, 0.62], [0.46, 0.66]] as readonly Span[],
  spin: [0.46, 0.88] as Span,
  unwind: [[0.78, 0.95], [0.81, 0.975], [0.84, 1]] as readonly Span[],
}

export const TURNS = 1
/** Where on the ring sheet 0 sits when it is built: at the back, so the stack opens up in front of it. */
export const RING_PHASE = 180
export const SLOPE = 0.16
export const TILT_DEG = 14
export const RING_SCALE = 0.85
/** How far the camera backs off while the ring is up (x ring radius), so it never balloons past the edges. */
export const RING_PULLBACK = 0.8
export const SLICES = 28
/** CSS perspective on the stage, px. */
export const PERSPECTIVE = 1400
/** Each slice is this much wider than its share, so neighbours overlap and no seam shows. */
export const SLICE_OVERLAP = 3

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const rad = (d: number) => (d * Math.PI) / 180

/** Eased progress of p through the [a, b] beat. */
export const beat = (p: number, [a, b]: Span, ease = easeInOut) => ease(clamp01((p - a) / (b - a)))

/** Radius at which three arcs of length L close into one ring. */
export const ringRadius = (L: number) => (3 * L) / (2 * Math.PI)

export type I = 0 | 1 | 2

/** Scale of the staged sheets: small enough that the three rows fit the stage and every name is readable. */
export const stageScale = (g: Geo) => Math.min(0.62, (0.86 * g.H) / (3.1 * g.T))

export function ribbonPose(i: I, p: number, g: Geo): Pose {
  const R = ringRadius(g.L)
  const fly = beat(p, BEATS.fly[i], easeOut)
  const curl = beat(p, BEATS.curl[i])
  const unwind = beat(p, BEATS.unwind[i])
  const spin = beat(p, BEATS.spin) * TURNS * 360
  const side = i - 1 // -1, 0, 1
  const sc = stageScale(g)

  // 1. Staging: flat landscape rows (left sheet on top), each in its own depth layer so nothing intersects.
  const rowGap = sc * g.T * 1.06
  const stage = { x: 0, y: side * rowGap, z: -side * 50, roll: side * 2 }
  const off = g.W / 2 + (g.L * sc) / 2 + 80
  const start =
    i === 0
      ? { x: -off, y: stage.y, z: stage.z, roll: -9 }
      : i === 1
        ? { x: 0, y: -(g.H / 2 + g.T * sc), z: 170, roll: 7 } // drops in front of the top row
        : { x: off, y: stage.y, z: stage.z, roll: 9 }
  let x = lerp(start.x, stage.x, fly)
  let y = lerp(start.y, stage.y, fly)
  let z = lerp(start.z, stage.z, fly)
  let heading = 0
  let pitch = 0
  let roll = lerp(start.roll, stage.roll, fly)
  let scale = sc

  // 2. Curl into the ring: each sheet in turn grows, moves onto its third of the circle and bends to follow it.
  const theta = RING_PHASE + i * 120 + spin
  x = lerp(x, R * Math.sin(rad(theta)), curl)
  z = lerp(z, R * Math.cos(rad(theta)), curl)
  y = lerp(y, -side * SLOPE * g.L, curl)
  heading = lerp(heading, theta, curl)
  roll = lerp(roll, 0, curl)
  scale = lerp(scale, 1, curl)
  let kappa = curl / R
  let slope = curl * SLOPE

  // 3. Unwind: open the ring, flatten, stand up, and slide into the column.
  if (unwind > 0) {
    const endTheta = RING_PHASE + i * 120 + TURNS * 360
    const settled = 360 * Math.round(endTheta / 360)
    x = lerp(x, side * g.T, unwind)
    y = lerp(y, 0, unwind)
    z = lerp(z, 0, unwind)
    heading = lerp(heading, settled, unwind)
    roll = lerp(roll, -90, unwind)
    pitch = lerp(pitch, 0, unwind)
    kappa *= 1 - unwind
    slope *= 1 - unwind
  }
  return { cx: x, cy: y, cz: z, pitch, heading, roll, kappa, slope, scale }
}

/** Whole-scene camera: backs off and looks down on the ring, then levels out for the finale. */
export function worldPose(p: number, g: Geo): { scale: number; tilt: number; z: number } {
  const ring = (beat(p, BEATS.curl[0]) + beat(p, BEATS.curl[1]) + beat(p, BEATS.curl[2])) / 3 // eases in as the sheets start to curl
  const open = (beat(p, BEATS.unwind[0]) + beat(p, BEATS.unwind[1]) + beat(p, BEATS.unwind[2])) / 3 // levels out with the last sheet, not the first
  const k = ring * (1 - open)
  return { scale: lerp(1, RING_SCALE, k), tilt: TILT_DEG * k, z: -ringRadius(g.L) * RING_PULLBACK * k }
}

/** Intro text: slides off to the left and fades. */
export function heroPose(p: number, stageW: number): { x: number; opacity: number } {
  const t = beat(p, BEATS.heroOut, easeOut)
  return { x: -t * (stageW * 0.75), opacity: 1 - clamp01((p - 0.03) / 0.09) }
}

/** CSS transform of slice k (of n) of a sheet in pose `pose`. */
export function sliceTransform(pose: Pose, k: number, n: number, L: number): string {
  const s = ((k + 0.5) / n) * L - L / 2
  const a = pose.kappa * s
  const lx = pose.kappa < 1e-7 ? s : Math.sin(a) / pose.kappa
  const lz = pose.kappa < 1e-7 ? 0 : -(1 - Math.cos(a)) / pose.kappa
  const ly = -s * pose.slope
  const tilt = -(Math.atan(pose.slope) * 180) / Math.PI
  return (
    `translate3d(${pose.cx.toFixed(1)}px,${pose.cy.toFixed(1)}px,${pose.cz.toFixed(1)}px) scale(${pose.scale.toFixed(3)}) ` +
    `rotateX(${pose.pitch.toFixed(2)}deg) rotateY(${pose.heading.toFixed(2)}deg) rotateZ(${pose.roll.toFixed(2)}deg) ` +
    `translate3d(${lx.toFixed(1)}px,${ly.toFixed(1)}px,${lz.toFixed(1)}px) ` +
    `rotateY(${((a * 180) / Math.PI).toFixed(2)}deg) rotateZ(${tilt.toFixed(2)}deg)`
  )
}
