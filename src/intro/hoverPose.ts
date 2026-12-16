/**
 * The small hover cards around the flagship row: the pure choreography.
 *
 * Every archive project is a small paper chip hovering around the three flagship cards, in one of
 * two bands (above and below the row, alternating by index) with a slow ambient bob. The chips live
 * in stage space, not in the ribbon world, so the camera's tilt and pullback never touch them.
 *
 * Beats, all driven by intro progress p (0..1):
 *   enter    chips drift in around the row while the flagships arrive, staggered
 *   out      as the flagships curl up into the helix, the chips are pushed to the top/bottom edges
 *            of the stage, where they keep floating and stay in view through the spiral
 *   back     as the flagships unwind, the chips drift back around the row before it lands
 *   squeeze  when the landed cards swell sideways to fill the width (GROW_W), the widening row
 *            shoves the chips out vertically: they squish flat and shoot off the top/bottom edge
 *
 * Layout is capacity HOVER_CAP (12). Bands fill alternately; within a band the chips are spaced
 * evenly across the row's width, so any count from 1 to 12 stays balanced without orbits or
 * collision checks. Adding a project re-spaces only its own band.
 */
import { beat, clamp01, easeInOut, easeOut, stageScale, type Geo } from './ribbonPose'

type Span = readonly [number, number]

/** The most archive projects the hover layout is designed for (7 now + up to 5 more). */
export const HOVER_CAP = 12
/** Chips are on stage from enter to squeeze; these spans keep them out of the ribbon beats. */
export const HOVER_BEATS = {
  enter: [0.12, 0.36] as Span,
  out: [0.372, 0.5] as Span,
  back: [0.772, 0.842] as Span,
  squeeze: [0.855, 0.92] as Span,
}
/** Horizontal spread of a band, as a share of the stage width (the row itself spans +-0.45 W). */
const BAND_X = 0.38
/** Clearance between a chip and the flagship card's edge, as a share of stage height. */
const BAND_GAP = 0.032
/** Extra outward scatter of a chip, as a share of stage height. */
const BAND_SPREAD = 0.045
const BOB_X = 0.07
const BOB_Y = 0.13
const BOB_ROT = 3.5

export type Slot = { x: number; y: number; band: -1 | 1 }

/** Deterministic 0..1 value per chip, so the scattering off the row looks hand-placed but is stable. */
function scatter(i: number): number {
  const v = Math.sin((i + 1) * 12.9898) * 43758.5453
  return v - Math.floor(v)
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Side of the square paper chip in px: responsive, clamped to stay legible and small. */
export function chipSize(g: Geo): number {
  return Math.round(Math.min(56, Math.max(32, Math.min(g.W * 0.085, g.H * 0.065))))
}

/** The chip's home slot around the flagship row (stage-centre coordinates, px). */
export function hoverSlot(i: number, n: number, g: Geo): Slot {
  const band: -1 | 1 = i % 2 === 0 ? -1 : 1
  const rank = Math.floor(i / 2)
  const used = band < 0 ? Math.ceil(n / 2) : Math.floor(n / 2)
  const xMax = BAND_X * g.W
  const x = used <= 1 ? 0 : -xMax + (2 * xMax * rank) / (used - 1)
  const size = chipSize(g)
  const rowH = g.T * stageScale(g)
  const gap = BAND_GAP * g.H + scatter(i) * BAND_SPREAD * g.H
  return { x, y: band * (rowH / 2 + gap + size / 2), band }
}

/** The chip's spot at the edge of the stage while the spiral plays. */
export function hoverPeriphery(i: number, n: number, g: Geo): Slot {
  const slot = hoverSlot(i, n, g)
  const size = chipSize(g)
  // Clear of the bottom-right Skip button on narrow screens as well as the stage edge.
  const inset = Math.max(size * 0.85, g.H * 0.105)
  const xClamp = g.W * 0.43
  const x = Math.max(-xClamp, Math.min(xClamp, slot.x * 1.05))
  return { x, y: slot.band * (g.H / 2 - inset), band: slot.band }
}

export type HoverPose = {
  x: number
  y: number
  scaleX: number
  scaleY: number
  rotate: number
  opacity: number
  visible: boolean
}

/** Where chip i (of n) is drawn at intro progress p and ambient time t (seconds). */
export function hoverPose(i: number, n: number, p: number, g: Geo, t = 0): HoverPose {
  const slot = hoverSlot(i, n, g)
  const periph = hoverPeriphery(i, n, g)
  const band = slot.band
  const size = chipSize(g)
  const ci = Math.min(i, HOVER_CAP - 1)

  // Entrance: staggered drift in around the row while the flagships arrive.
  const enterStart = HOVER_BEATS.enter[0] + ci * 0.011
  const enterEnd = Math.min(HOVER_BEATS.enter[1], enterStart + 0.1)
  const enter = beat(p, [enterStart, enterEnd], easeOut)

  // Out to the edges as the flagships curl, and back around the row as they unwind.
  const outStart = HOVER_BEATS.out[0] + ci * 0.003
  const out = beat(p, [outStart, outStart + 0.09], easeInOut)
  const backStart = HOVER_BEATS.back[0] + (i % 4) * 0.004
  const back = beat(p, [backStart, HOVER_BEATS.back[1]], easeInOut)
  const away = out * (1 - back)

  // Squeeze: the widening row squishes each chip flat, then shoves it off top or bottom.
  const sqStart = HOVER_BEATS.squeeze[0] + ci * 0.0015
  const sq = clamp01((p - sqStart) / (HOVER_BEATS.squeeze[1] - sqStart))
  const squish = beat(sq, [0, 0.3], easeOut)
  const fly = Math.pow(clamp01((sq - 0.12) / 0.88), 2.4)

  // Slow ambient float, fading as the chip is squeezed away.
  const phase = i * 2.39996
  const alive = Math.max(0, 1 - squish)
  const bobX = Math.sin(t * 0.9 + phase) * size * BOB_X * alive
  const bobY = Math.cos(t * 1.15 + phase * 1.7) * size * BOB_Y * alive
  const rotate = Math.sin(t * 0.8 + phase * 0.6) * BOB_ROT * alive

  // Home slot <-> stage periphery, plus the entrance drift and the ambient float.
  const xk = lerp(slot.x, periph.x, away)
  const yk = lerp(slot.y, periph.y, away)
  let x = xk + bobX + (1 - enter) * slot.x * 0.14
  let y = yk + bobY + band * (1 - enter) * size * 1.1

  // The shove: straight out the top or bottom, past the stage edge.
  const outY = band * (g.H / 2 + size)
  y = lerp(y, outY, fly)

  const scaleBase = lerp(1, 0.84, away) * lerp(0.82, 1, enter)
  const scaleX = scaleBase * (1 + 0.14 * squish)
  const scaleY = scaleBase * (1 - 0.5 * squish)
  const opacity = enter * lerp(1, 0.88, away) * (1 - beat(sq, [0.62, 1], easeInOut))
  const visible = opacity > 0.002

  return { x, y, scaleX, scaleY, rotate, opacity, visible }
}
