import type { PanelIndex } from '../deck/deckState'
import type { StripFeel } from '../input/useDeckInput'
import type { Rect } from './uniforms'

// The swirly edge between neighboring columns (spec §6.4). Every pixel is fully
// one side or the other: the edge is a wavy line, never a blend. It only moves
// while a seam is moving (a width transition) or a strip is being touched, and
// settles to an exact straight line, amplitude 0, when everything stops.
// All tunable by feel.

/** Furthest the edge strays from the true seam, in CSS px. */
export const SEAM_AMP_PX = 16
/** Seam speed (px/s) that gives full amplitude. The 700ms slide peaks well above this. */
export const SEAM_FULL_SPEED = 1800
/** Time constants (s) for the amplitude to rise toward, and fall back from, its target. */
export const SEAM_ATTACK_S = 0.08
export const SEAM_RELEASE_S = 0.16
/** Below this (0..1) with nothing driving it, the edge snaps straight and stops. */
export const SEAM_EPS = 0.01
/** The wave rolls along with the seam's travel (rad per px moved)... */
export const SEAM_PHASE_PER_PX = 0.006
/** ...and drifts slowly while stirred in place, as in a bog (rad/s at full amplitude). */
export const SEAM_DRIFT = 0.9
/** How hard a full bog stirs its seams (0..1); a splash starts at 1. */
export const BOG_DRIVE = 0.45

/** Furthest a seam bows ahead of itself while it is thrown, px, and the speed (px/s) that does it. */
export const SEAM_BEND_PX = 78
export const SEAM_BEND_SPEED = 4200
/** The bow is a loose spring: when the seam stops it swings through and back before it lies straight. */
const BEND_OMEGA = 19
const BEND_ZETA = 0.3

export type Column = { index: PanelIndex; rect: Rect; open: boolean; /** Under the pointer or focused. */ hot?: boolean; /** Closing, with its panel still over its strip. */ leaving?: boolean }

/** Height of the steps a bite is cut in, CSS px. */
const ROW_PX = 2

/** Which side of the seam, if any, is the opaque open panel. */
export type SeamPanel = 'none' | 'left' | 'right'

export type Seam = {
  left: PanelIndex
  right: PanelIndex
  x: number
  panel: SeamPanel
  amp: number
  phase: number
  /** How far it is bowed, px (+ is toward the end of the row), and how fast that is changing. */
  bend?: number
  bendV?: number
}

/** Seams between columns abutting along `axis`. The stacked phone layout has none along x. */
export function findSeams(cols: Column[], axis: 'x' | 'y' = 'x'): Array<Pick<Seam, 'left' | 'right' | 'x' | 'panel'>> {
  const out: Array<Pick<Seam, 'left' | 'right' | 'x' | 'panel'>> = []
  const [at, size] = axis === 'x' ? ([0, 2] as const) : ([1, 3] as const)
  for (let k = 0; k + 1 < cols.length; k++) {
    const a = cols[k]
    const b = cols[k + 1]
    const aRight = a.rect[at] + a.rect[size]
    if (Math.abs(aRight - b.rect[at]) > 1.5) continue
    out.push({ left: a.index, right: b.index, x: aRight, panel: a.open ? 'left' : b.open ? 'right' : 'none' })
  }
  return out
}

/**
 * Advances every seam one frame. `drive` adds a touch-driven floor (0..1) to a
 * seam's amplitude; motion supplies the rest.
 */
export function stepSeams(
  prev: Seam[],
  cols: Column[],
  dt: number,
  drive: (s: Pick<Seam, 'left' | 'right'>) => number,
  axis: 'x' | 'y' = 'x',
): Seam[] {
  const step = Math.min(Math.max(dt, 0), 0.1)
  return findSeams(cols, axis).map((s) => {
    const old = prev.find((p) => p.left === s.left && p.right === s.right)
    if (!old) return { ...s, amp: 0, phase: 0, bend: 0, bendV: 0 }
    const dx = Math.abs(s.x - old.x)
    const speed = dt > 0 ? dx / dt : 0
    const target = Math.min(1, Math.max(speed / SEAM_FULL_SPEED, drive(s)))
    const tau = target > old.amp ? SEAM_ATTACK_S : SEAM_RELEASE_S
    let amp = old.amp + (target - old.amp) * (1 - Math.exp(-step / tau))
    if (target === 0 && amp < SEAM_EPS) amp = 0
    const phase = old.phase + dx * SEAM_PHASE_PER_PX + step * SEAM_DRIFT * amp
    const way = dt > 0 ? Math.max(-1, Math.min(1, (s.x - old.x) / dt / SEAM_BEND_SPEED)) : 0
    let bend = old.bend ?? 0
    let bendV = old.bendV ?? 0
    const n = Math.ceil(step / 0.005)
    for (let i = 0; i < n; i++) {
      bendV += (-BEND_OMEGA * BEND_OMEGA * (bend - way * SEAM_BEND_PX) - 2 * BEND_ZETA * BEND_OMEGA * bendV) * (step / n)
      bend += bendV * (step / n)
    }
    if (speed === 0 && Math.abs(bend) < 0.3 && Math.abs(bendV) < 6) bend = bendV = 0
    return { ...s, amp, phase, bend, bendV }
  })
}

export const settled = (seams: Seam[]) => seams.every((s) => s.amp === 0 && !s.bend)

/**
 * The edge's shape down the seam, -1..1: three slow sines, long to short, so it
 * reads as ink folding rather than noise. Mirrored exactly in strips.frag.glsl.
 */
export function seamWave(y: number, phase: number): number {
  return (
    0.6 * Math.sin(y * 0.014 + phase) +
    0.3 * Math.sin(y * 0.0237 - 1.6 * phase + 1.3) +
    0.1 * Math.sin(y * 0.0551 + 2.7 * phase + 4.1)
  )
}

/** Where a seam was struck and how long it is, px: a bow is deepest there. */
export type Hit = { at: number; length: number }
const MIDDLE: Hit = { at: 450, length: 900 }

/**
 * Where the edge sits at `y` along the seam, relative to it (CSS px, + is right). Between strips it
 * swings both ways. Beside the panel the ripple only bites into the panel, which can be clipped but
 * never painted past its own box; a bow may go the other way, but only shows there while the panel's
 * cover is up to fill it. Mirrored exactly in edge.glsl.
 */
export function seamOffset(s: Seam, y: number, hit: Hit = MIDDLE): number {
  const bend = s.bend ?? 0
  if (s.amp === 0 && bend === 0) return 0
  const a = s.amp * SEAM_AMP_PX
  const w = seamWave(y, s.phase)
  const d = (y - hit.at) / (0.36 * hit.length)
  const bow = bend * (0.3 + 0.7 * Math.exp(-d * d))
  if (s.panel === 'none') return a * w + bow
  const bite = a * (0.5 + 0.5 * w) * (1 - Math.min(1, Math.abs(bend) / 24))
  return (s.panel === 'right' ? bite : -bite) + bow
}

/**
 * Where the neighboring strip bites into an open (or leaving) panel this frame: one rect
 * per ROW_PX rows, [x, y, w, h] in device px, snapped to whole pixels so the
 * overlay that paints them has hard edges (no antialiased blend). Empty when
 * no seam beside the panel is moving.
 */
export function panelBites(col: Column, seams: Seam[], dpr: number, hit?: Hit): Rect[] {
  const out: Rect[] = []
  const [, top, , h] = col.rect
  for (const s of seams) {
    if ((s.amp === 0 && !s.bend) || (s.panel === 'none' && !col.leaving) || (s.left !== col.index && s.right !== col.index)) continue
    const onRight = s.right === col.index
    const x0 = Math.round(s.x * dpr)
    for (let y = top; y < top + h; y += ROW_PX) {
      const y2 = Math.min(top + h, y + ROW_PX)
      const x1 = Math.round((s.x + seamOffset(s, (y + y2) / 2, hit)) * dpr)
      // Bowed outward, there is nothing of the panel's to bite.
      if (onRight ? x1 <= x0 : x1 >= x0) continue
      const y0 = Math.round(y * dpr)
      out.push([Math.min(x0, x1), y0, Math.abs(x1 - x0), Math.round(y2 * dpr) - y0])
    }
  }
  return out
}

/** A strip's edge for the shader: seam x, ripple px, phase, bow px, how far it can reach, and whether to cut there. */
export type Edge = { x: number; ampPx: number; phase: number; bend: number; reachPx: number; cut: boolean }

/**
 * A closed strip's two edges while they swirl (null when straight). The strip
 * is drawn `reachPx` past each live edge. Against another strip it cuts along the
 * wave (`cut`); against the panel it just extends under it, and the seam overlay
 * copies its bite over the panel (see panelBites).
 */
export function stripEdges(index: PanelIndex, seams: Seam[]): { left: Edge | null; right: Edge | null } {
  const edge = (s: Seam | undefined): Edge | null => {
    const bend = s?.bend ?? 0
    if (!s || (s.amp === 0 && bend === 0)) return null
    const ampPx = s.amp * SEAM_AMP_PX
    return { x: s.x, ampPx, phase: s.phase, bend, reachPx: ampPx + Math.abs(bend), cut: s.panel === 'none' }
  }
  return { left: edge(seams.find((s) => s.right === index)), right: edge(seams.find((s) => s.left === index)) }
}

/** How hard the current touch stirs this seam (0..1): a bog gently, a splash hard then fading. */
export function touchDrive(feel: StripFeel, splashT: number, s: Pick<Seam, 'left' | 'right'>): number {
  if (feel.strip === null || (feel.strip !== s.left && feel.strip !== s.right)) return 0
  if (feel.mode === 'bog') return BOG_DRIVE * feel.progress
  if (feel.mode === 'splash') return Math.max(0, 1 - splashT)
  return 0
}
