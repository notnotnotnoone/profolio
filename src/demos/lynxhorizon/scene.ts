/** Where everything is: the animation state, and from it the camera, the clay and the label positions. */
import { LYNX_SCALE, MODELS, columnHeight, computeText, lumpRadius, missText } from './scale'
import type { Mode } from './tabs'
import { smooth, trip } from './timeline'

/** Where the lynx and the three lumps stand, and where the four columns do (x, z / x). */
const BALLS = [[5, 46], [27, 34], [-22, 36], [8, 0]]
const COLUMN_X = [-18, -6, 6, 18]
const FOCAL = 9

export type Scene = {
  /** Camera pose mixes: close to far, lumps to columns, then the progress bar. */
  cam: [number, number, number]
  /** Each lump's lumps-to-columns spring, and its speed. */
  mo: number[]
  mv: number[]
  yaw: number
  yawTo: number
  look: [number, number]
  lookTo: [number, number]
  blink: number
  nextBlink: number
  clock: number
  /** Seconds into the example run. */
  run: number
}

export const newScene = (): Scene => ({
  cam: [0, 0, 0],
  mo: [0, 0, 0, 0],
  mv: [0, 0, 0, 0],
  yaw: 0,
  yawTo: 0,
  look: [0, 0],
  lookTo: [0, 0],
  blink: 1,
  nextBlink: 2,
  clock: 0,
  run: 0,
})

/** Moves the scene on by `dt` seconds. Returns how much is still moving: near 0, there is nothing new to draw. */
export function stepScene(s: Scene, mode: Mode, dt: number, random = Math.random): number {
  s.clock += dt
  const to = [mode ? 1 : 0, mode === 2 ? 1 : 0, mode === 3 ? 1 : 0]
  let moving = 0
  for (let i = 0; i < 3; i++) {
    const d = to[i] - s.cam[i]
    s.cam[i] += d * (1 - Math.exp(-dt * (i ? 3.6 : 2.3)))
    moving += Math.abs(d)
  }
  for (let i = 0; i < 4; i++) {
    const d = to[1] - s.mo[i]
    s.mv[i] += (d * (62 - i * 7) - s.mv[i] * (11.5 - i * 0.6)) * dt
    s.mo[i] += s.mv[i] * dt
    moving += Math.abs(d) + Math.abs(s.mv[i])
  }
  if (s.cam[2] > 0.4 && mode === 3) s.run += dt
  if (s.cam[2] > 0.01) moving += 1
  s.yaw += (s.yawTo - s.yaw) * (1 - Math.exp(-dt * 9))
  moving += Math.abs(s.yawTo - s.yaw)
  for (let i = 0; i < 2; i++) {
    s.look[i] += (s.lookTo[i] - s.look[i]) * (1 - Math.exp(-dt * 7))
    moving += Math.abs(s.lookTo[i] - s.look[i])
  }
  if (s.cam[0] < 0.05 || s.cam[1] > 0.95) s.nextBlink -= dt
  s.blink = s.nextBlink < 0 ? Math.abs(s.nextBlink + 0.09) / 0.09 : 1
  if (s.nextBlink < -0.18) {
    s.nextBlink = 2.4 + random() * 3
    s.blink = 1
  }
  if (s.nextBlink < 0.02) moving += 1
  return moving
}

export type View = {
  /** The canvas, css px. */
  width: number
  height: number
  /** Where the stage starts; 0 when the panel is stacked. */
  stageX: number
  stacked: boolean
}

export type Label = { x: number; y: number; opacity: number; value: string; name: string; below: boolean; column: boolean }

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** The uniforms (css units) and labels (px inside the stage) for this moment. */
export function pose(s: Scene, view: View) {
  const { height: H, stageX, stacked } = view
  const stageW = view.width - stageX
  const w = stageW - (stacked ? 16 : 44)
  const h = H - (stacked ? 30 : 56)
  const { cam, mo, mv, look } = s
  const c0 = smooth(0, 1, cam[0])
  const k = cam[1]
  const k3 = cam[2]
  const run = trip(s.run)

  // Half height of the view in world units: close-up, lumps, columns, progress bar.
  const hh = [
    Math.max((4.0 * H) / h, (3.1 * H) / w) / 2,
    Math.max((63 * H) / h, (79 * H) / w) / 2,
    Math.max((39 * H) / h, (47 * H) / w) / 2,
    Math.max((30 * H) / h, (48 * H) / w) / 2,
  ]
  const e = Math.exp(mix(mix(mix(Math.log(hh[0]), Math.log(hh[1]), cam[0]), Math.log(hh[2]), k), Math.log(hh[3]), k3))
  const zoom = clamp01((e - hh[0]) / (hh[1] - hh[0]))
  const near = [5, 1.62 * LYNX_SCALE, 46]
  const far = [0.4, 24, 20]
  const columns = [0, 15.5, 0]
  const bar = [0, 8.5, 0]
  const target = near.map((v, i) => mix(mix(mix(v, far[i], cam[0] < 0.999 ? zoom : 1), columns[i], k), bar[i], k3))
  const dist = FOCAL * e
  const pitch = mix(mix(0.17, 0.21, c0), 0.2, k)
  const yaw = s.yaw + mix(-0.3, 0, c0) - 0.16 * k3
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const back = [sy * cp, sp, cy * cp]
  const ro = target.map((v, i) => v + back[i] * dist)
  const forward = back.map((v) => -v)
  const right = [cy, 0, -sy]
  const up = [-sy * sp, cp, -cy * sp]

  const base: number[] = []
  const shape: number[] = []
  MODELS.forEach((m, i) => {
    const grow = i ? smooth(0.12 + i * 0.09, 0.52 + i * 0.14, cam[0]) : 0
    const r = i ? lumpRadius(m.compute) * grow * (1 + 0.06 * Math.sin(Math.PI * grow) * (1 - grow)) : 0
    const t = mo[i]
    const ball = BALLS[i]
    const sink = 1 - smooth(0, 0.75, k3)
    const across = Math.max(0, mix(r, 4.7, t)) * sink
    const half = Math.max(0, mix(r, columnHeight(m.miss) / 2, t)) * sink
    const x = mix(ball[0], COLUMN_X[i], t)
    const z = mix(ball[1], 0, t)
    const squash = 1 - Math.max(-0.12, Math.min(0.12, mv[i] * 0.03))
    base.push(x, 0, z, 0)
    const radius = i ? across : Math.max(0, 4.7 * t) * sink
    shape.push(
      radius * squash,
      i ? half : Math.max(0, half * t),
      Math.min(radius * squash * 0.999, i ? half * 0.999 : half * t * 0.999, mix(i ? r : 0.1, 1.5, Math.min(1, t)) * Math.max(sink, 0.001)),
      1,
    )
  })

  // The lynx: on the floor, on its own column, then riding the progress bar.
  const end = -14.5 + 36.8 * run.progress
  const riding = [end - 3.6, 3.25, -0.3, LYNX_SCALE * 2.9]
  const standing = [base[0], shape[1] * 2 - (shape[0] > 0.05 ? 0.05 : 0), base[2], LYNX_SCALE * mix(1, 2.35, mo[0])]
  const lynx = standing.map((v, i) => mix(v, riding[i], smooth(0, 1, k3)))

  const light = [-0.72 + look[0] * 0.9, 0.8, 0.46 + look[1] * 0.7]
  const len = Math.hypot(...light)

  const project = (p: number[]) => {
    const d = p.map((v, i) => v - ro[i])
    const depth = dot(d, forward)
    return [stageW / 2 + ((dot(d, right) / depth) * FOCAL * H) / 2, H / 2 - ((dot(d, up) / depth) * FOCAL * H) / 2]
  }

  const labels: Label[] = MODELS.map((m, i) => {
    const t = clamp01(mo[i])
    const x = base[i * 4]
    const z = base[i * 4 + 2]
    const y = shape[i * 4 + 1] * 2
    const column = t > 0.5
    const ly = column ? y - 6.2 : i === 0 ? 0 : i === 3 ? y * 0.76 : y * 0.56
    const zz = column ? 4.7 : i ? shape[i * 4] * 0.8 : 0
    const [px, py] = project([x + sy * zz, ly, z + cy * zz])
    const opacity = column ? smooth(0.8, 0.98, t) : smooth(0.2, 0.02, t) * smooth(0.82, 0.97, cam[0]) * (1 - smooth(0, 0.2, k3))
    const below = !column && i === 0
    return {
      x: px,
      // the label under the lynx stays on screen in a short window
      y: below ? Math.min(py, H - 68) : py,
      opacity,
      value: column ? missText(m.miss) : computeText(m.compute),
      name: column ? m.name : m.long,
      below,
      column,
    }
  })
  const [bx, by] = project([0, 17.5, 0])
  /** Screen px between neighbouring columns: how wide a column label may be. */
  const columnGap = Math.abs(project([COLUMN_X[2], 0, 0])[0] - project([COLUMN_X[1], 0, 0])[0])

  return {
    uniforms: {
      centerX: stageX + stageW / 2,
      focal: FOCAL,
      ro,
      right,
      up,
      forward,
      base,
      shape,
      lynx,
      head: [-look[0], look[1], s.blink],
      light: light.map((v) => v / len),
      bar: [smooth(0.1, 0.9, k3), end],
      seed: (s.clock * 7) % 5,
    },
    labels,
    columnGap,
    countdown: { x: bx, y: by, opacity: smooth(0.75, 0.98, k3), eta: run.eta, note: run.note },
  }
}

export type Uniforms = ReturnType<typeof pose>['uniforms']
