/**
 * The picture as plain maths (no DOM, no WebGL): 260 upright sheets, the camera that looks at them, and
 * the springs that move both. World units; y is up, weeks run along x, plans along z.
 */
import { monthOf, PLANS, WEEKS } from './data'

export type Vec = [number, number, number]

const SPACING = 0.168
const MONTH_GAP = 0.13
export const PITCH = (51 * SPACING + 11 * MONTH_GAP) / 51
export const HALF = (51 * SPACING + 11 * MONTH_GAP) / 2
/** Where each week stands along x, with a little more room between months. */
export const WEEK_X = Float32Array.from({ length: WEEKS }, (_, i) => i * SPACING + monthOf(i) * MONTH_GAP - HALF)

/** One end of the zoom. */
export type Lens = {
  az: number
  el: number
  d: number
  ta: Vec
  zm: number
  /** Picture shift, in canvas heights. */
  sh: number
  /** Half thickness, half depth and height of a sheet; distance between plans. */
  TH: number
  DZ: number
  HT: number
  RP: number
}
/** All five plans. */
export const FAR: Lens = { az: 0.62, el: 0.62, d: 17, ta: [-0.45, 0.2, 0.25], zm: 1.31, sh: -0.034, TH: 0.066, DZ: 0.46, HT: 1.15, RP: 1.38 }
/** One plan. */
export const NEAR: Lens = { az: 0.8, el: 0.36, d: 15.4, ta: [-0.25, 1, 0.1], zm: 0.93, sh: -0.045, TH: 0.03, DZ: 0.95, HT: 2.1, RP: 4.2 }

const CELLS = PLANS * WEEKS * PLANS

export type Scene = {
  /** Share of each week used, [plan][week][person]: where it is, how fast it moves, where it is going. */
  cur: Float32Array
  vel: Float32Array
  tgt: Float32Array
  /** Zoom, 0 = all five plans, 1 = one plan. */
  z: number
  zv: number
  /** Seconds since the last change of target, and seconds per week for it to sweep the year. */
  since: number
  stagger: number
  /** The sheets coming up out of the floor, 0..1. */
  rise: number
  /** How far each week is lifted by the pointer. */
  lift: Float32Array
  /** The pointer's tilt of the view, eased. */
  tilt: [number, number]
  /** What the shader reads: two texels per sheet. */
  texels: Float32Array
}

export const newScene = (): Scene => ({
  cur: new Float32Array(CELLS),
  vel: new Float32Array(CELLS),
  tgt: new Float32Array(CELLS),
  z: 0,
  zv: 0,
  since: 0,
  stagger: 0,
  rise: 0,
  lift: new Float32Array(PLANS * WEEKS),
  tilt: [0, 0],
  texels: new Float32Array(WEEKS * PLANS * 2 * 4),
})

export function retarget(s: Scene, year: Float32Array, stagger: number): void {
  s.tgt.set(year)
  s.since = 0
  s.stagger = stagger
}

export type Inputs = {
  near: boolean
  plan: number
  /** [plan, week] under the pointer or the week picker. */
  hot: readonly [number, number] | null
  /** Pointer over the panel, -0.5..0.5 each way. */
  pointer: readonly [number, number]
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Advances everything and refills the texels. Returns how much is still moving (0 = still). */
export function stepScene(s: Scene, at: Inputs, dt: number): number {
  let moving = 0
  const was = s.rise
  s.rise = Math.min(1, s.rise + dt / 1.5)
  if (s.rise !== was) moving = 1

  const goal = at.near ? 1 : 0
  s.zv += ((goal - s.z) * 26 - s.zv * 10.2) * dt
  s.z += s.zv * dt
  moving += Math.abs(goal - s.z) * 4 + Math.abs(s.zv)
  const z = clamp(s.z, 0, 1)
  const HT = mix(FAR.HT, NEAR.HT, z)

  s.since += dt
  const { cur, vel, tgt, texels } = s
  for (let r = 0; r < PLANS; r++) {
    for (let i = 0; i < WEEKS; i++) {
      const week = r * WEEKS + i
      const reached = s.since > (i + r * PLANS) * s.stagger
      if (!reached) moving = Math.max(moving, 1)
      const lifted = at.hot && at.hot[0] === r ? (at.near ? (at.hot[1] === i ? HT * 0.2 : 0) : 0.13) : 0
      const rest = lifted - s.lift[week]
      s.lift[week] += rest * (1 - Math.exp(-dt * (at.near ? 16 : 12)))
      moving += Math.abs(rest) * 0.5

      for (let k = 0; k < PLANS; k++) {
        const c = week * PLANS + k
        const err = (reached ? tgt[c] : cur[c]) - cur[c]
        vel[c] += (err * 80 - vel[c] * 16) * dt
        cur[c] += vel[c] * dt
        moving += Math.abs(err) + Math.abs(vel[c]) * 0.1
      }

      // Cumulative tops, the owner's share first, then friends in order.
      const a = (r * 2 * WEEKS + i) * 4
      const b = ((r * 2 + 1) * WEEKS + i) * 4
      let top = Math.max(0, cur[week * PLANS + r])
      texels[a] = top
      let j = 1
      for (let k = 0; k < PLANS; k++) {
        if (k === r) continue
        top += Math.max(0, cur[week * PLANS + k])
        if (j < 4) texels[a + j] = top
        else texels[b] = top
        j++
      }
      const up = 1 - Math.pow(1 - clamp(s.rise * 2.2 - (i / WEEKS) * 1.1 - r * 0.02, 0, 1), 3)
      // The other plans go down into the floor as one is zoomed into.
      const sunk = r === at.plan ? 0 : clamp(z * 2.4, 0, 1)
      texels[b + 1] = s.lift[week] - (1 - up + sunk) * (HT + 0.75)
      texels[b + 3] = at.near ? s.lift[week] * 1.2 : 0
    }
  }

  const k = 1 - Math.exp(-dt * 6)
  for (const axis of [0, 1] as const) {
    s.tilt[axis] += (at.pointer[axis] - s.tilt[axis]) * k
    moving += Math.abs(at.pointer[axis] - s.tilt[axis])
  }
  return moving
}

export type Camera = {
  ro: Vec
  U: Vec
  V: Vec
  W: Vec
  width: number
  height: number
  zm: number
  /** Picture shift, CSS px. */
  shift: number
  TH: number
  DZ: number
  HT: number
  /** 1 = solid colour (far), 0 = glass (near). */
  solid: number
  /** Where each plan stands along z. */
  RZ: number[]
  /** Half the depth of floor the sheets cover. */
  AZ: number
}

const norm = (v: Vec): Vec => {
  const l = Math.hypot(...v)
  return [v[0] / l, v[1] / l, v[2] / l]
}
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

export function camera(s: Scene, plan: number, width: number, height: number): Camera {
  const z = clamp(s.z, 0, 1)
  const at = (k: Exclude<keyof Lens, 'ta'>) => mix(FAR[k], NEAR[k], z)
  const ta = FAR.ta.map((v, i) => mix(v, NEAR.ta[i], z)) as Vec
  // Under 620 px the caption sits above the picture and the tiles take two rows or more.
  const narrow = width < 620
  const phone = width < 460
  // A short stage pulls back a little, so the front row clears the tiles.
  const short = 1 + (Math.max(0, 700 - height) / 700) * 0.55
  const zm = at('zm') * Math.max(1, (1.4 / (width / height)) * (phone ? 0.8 : 1)) * short
  const az = at('az') + s.tilt[0] * 0.22
  const el = at('el') + s.tilt[1] * 0.1
  const d = at('d')
  const ro: Vec = [ta[0] - Math.cos(az) * Math.cos(el) * d, ta[1] + Math.sin(el) * d, ta[2] + Math.sin(az) * Math.cos(el) * d]
  const W = norm([ta[0] - ro[0], ta[1] - ro[1], ta[2] - ro[2]])
  const U = norm(cross(W, [0, 1, 0]))
  return {
    ro,
    U,
    V: cross(U, W),
    W,
    width,
    height,
    zm,
    // On a phone the panel only shows the top of the stage at first: keep the picture up there.
    shift: (at('sh') - (phone ? 0.09 : narrow ? 0.03 : 0)) * height,
    TH: at('TH'),
    DZ: at('DZ'),
    HT: at('HT'),
    solid: 1 - z,
    RZ: Array.from({ length: PLANS }, (_, r) => mix((2 - r) * FAR.RP, (plan - r) * at('RP'), z)),
    AZ: mix(2 * FAR.RP + FAR.DZ, NEAR.DZ, z),
  }
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** A world point on screen, CSS px from the stage's top left. */
export function project(cam: Camera, p: Vec): [number, number] {
  const d: Vec = [p[0] - cam.ro[0], p[1] - cam.ro[1], p[2] - cam.ro[2]]
  const k = (3.6 / cam.zm / dot(cam.W, d)) * cam.height
  return [(dot(cam.U, d) * k + cam.width) / 2, cam.height - (dot(cam.V, d) * k + cam.height) / 2 + cam.shift]
}

/** The [plan, week] a screen point falls on, nearest first. In one plan's view only that plan counts. */
export function hitWeek(cam: Camera, px: number, py: number, near: boolean, plan: number): [number, number] | null {
  const ux = ((2 * px - cam.width) * cam.zm) / cam.height
  const uy = ((2 * (cam.height - py) - cam.height + 2 * cam.shift) * cam.zm) / cam.height
  const d = norm([0, 1, 2].map((i) => ux * cam.U[i] + uy * cam.V[i] + 3.6 * cam.W[i]) as Vec)
  let best: [number, number] | null = null
  let nearest = Infinity
  for (let r = 0; r < PLANS; r++) {
    if (near && r !== plan) continue
    for (let i = 0; i < WEEKS; i++) {
      const t = (WEEK_X[i] - cam.ro[0]) / d[0]
      if (t < 0 || t > nearest) continue
      const y = cam.ro[1] + d[1] * t
      const z = cam.ro[2] + d[2] * t - cam.RZ[r]
      if (y > 0 && y < cam.HT && Math.abs(z) < cam.DZ) {
        nearest = t
        best = [r, i]
      }
    }
  }
  return best
}
