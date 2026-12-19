import { describe, it, expect } from 'vitest'
import { RIBBON_COUNT, RIBBON_IDS, ribbonPose, sliceTransform, SLICES, type Geo, type I } from './ribbonPose'

/**
 * 3D collision check: two ribbons must never cut through each other. One passing in front of another
 * is fine; a surface crossing a surface is not.
 *
 * Each sheet is a mesh of planar slices. If two meshes intersect, an edge of one pierces a triangle
 * of the other, so that's what's tested, for every pair of sheets, on every frame of the flight.
 * Edges that merely touch (the shared seams of the helix) are ignored. The slice transforms are read
 * back from the same CSS string the browser gets, so this tests what is drawn.
 */

type V = [number, number, number]
type Op = { n: string; v: number[] }

const parse = (css: string): Op[] =>
  [...css.matchAll(/(translate3d|scale|rotateX|rotateY|rotateZ|skewY)\(([^)]*)\)/g)].map((m) => ({
    n: m[1],
    v: m[2].split(',').map((s) => parseFloat(s)),
  }))

const rad = (d: number) => (d * Math.PI) / 180

function apply(o: Op, p: V): V {
  const [x, y, z] = p
  switch (o.n) {
    case 'translate3d':
      return [x + o.v[0], y + o.v[1], z + o.v[2]]
    case 'scale':
      return [x * o.v[0], y * o.v[0], z * o.v[0]]
    case 'rotateX': {
      const c = Math.cos(rad(o.v[0])), s = Math.sin(rad(o.v[0]))
      return [x, y * c - z * s, y * s + z * c]
    }
    case 'rotateY': {
      const c = Math.cos(rad(o.v[0])), s = Math.sin(rad(o.v[0]))
      return [x * c + z * s, y, -x * s + z * c]
    }
    case 'skewY':
      return [x, y + x * Math.tan(rad(o.v[0])), z]
    default: {
      const c = Math.cos(rad(o.v[0])), s = Math.sin(rad(o.v[0]))
      return [x * c - y * s, x * s + y * c, z]
    }
  }
}

const world = (ops: Op[], p: V): V => {
  let q = p
  for (let i = ops.length - 1; i >= 0; i--) q = apply(ops[i], q)
  return q
}

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

type Slice = { c: V[]; min: V; max: V }
type Tri = [V, V, V]

function mesh(i: I, p: number, g: Geo): Slice[] {
  const pose = ribbonPose(i, p, g)
  const w = g.L / SLICES / 2
  const h = g.T / 2
  const out: Slice[] = []
  for (let k = 0; k < SLICES; k++) {
    const ops = parse(sliceTransform(pose, k, SLICES, g.L))
    const c = ([[-w, -h], [w, -h], [w, h], [-w, h]] as const).map(([x, y]) =>
      world(ops, [x * SHRINK, y * SHRINK, 0]),
    )
    const min: V = [Infinity, Infinity, Infinity]
    const max: V = [-Infinity, -Infinity, -Infinity]
    for (const v of c)
      for (let a = 0; a < 3; a++) {
        if (v[a] < min[a]) min[a] = v[a]
        if (v[a] > max[a]) max[a] = v[a]
      }
    out.push({ c, min, max })
  }
  return out
}

const SHRINK = 0.995
const EPS = 1e-4
/** Does segment p0-p1 pass through the interior of triangle t? (Möller-Trumbore, ends and rim excluded.) */
function pierces(p0: V, p1: V, t: Tri): boolean {
  const e1 = sub(t[1], t[0])
  const e2 = sub(t[2], t[0])
  const d = sub(p1, p0)
  const h = cross(d, e2)
  const a = dot(e1, h)
  if (Math.abs(a) < 1e-9) return false
  const f = 1 / a
  const s = sub(p0, t[0])
  const u = f * dot(s, h)
  if (u < EPS || u > 1 - EPS) return false
  const q = cross(s, e1)
  const v = f * dot(d, q)
  if (v < EPS || u + v > 1 - EPS) return false
  const tt = f * dot(e2, q)
  return tt > EPS && tt < 1 - EPS
}

function sliceHits(a: Slice, b: Slice): boolean {
  for (let k = 0; k < 3; k++) if (a.min[k] > b.max[k] || b.min[k] > a.max[k]) return false
  const tris = (s: Slice): Tri[] => [
    [s.c[0], s.c[1], s.c[2]],
    [s.c[0], s.c[2], s.c[3]],
  ]
  const cut = (x: Slice, y: Slice) => {
    const ts = tris(y)
    for (let e = 0; e < 4; e++) {
      const p0 = x.c[e]
      const p1 = x.c[(e + 1) % 4]
      for (const t of ts) if (pierces(p0, p1, t)) return true
    }
    return false
  }
  return cut(a, b) || cut(b, a)
}

/** The one place two ribbons are meant to meet: the end slice of one against the first slice of the next around the ring. */
const isSeam = (a: I, ia: number, b: I, ib: number) =>
  (b === (a + 1) % RIBBON_COUNT && ia === SLICES - 1 && ib === 0) ||
  (a === (b + 1) % RIBBON_COUNT && ib === SLICES - 1 && ia === 0)

const sizes: Array<[number, number]> = [
  [1440, 810],
  [1024, 691],
  [1920, 1010],
  [1280, 720],
]
const STEP = 0.0025
const PAIRS: Array<[I, I]> = []
for (let a = 0; a < RIBBON_COUNT; a++) for (let b = a + 1; b < RIBBON_COUNT; b++) PAIRS.push([a as I, b as I])

/** p ranges (and pairs) where two ribbons cut through each other. */
export function collisions(g: Geo): string[] {
  const names = ['flexrouter', 'STUDIO/0', 'Completionist', 'lynxhorizon-1']
  const open = new Map<string, number>()
  const out: string[] = []
  const close = (key: string, end: number) => {
    out.push(`${key} p ${open.get(key)!.toFixed(3)}–${end.toFixed(3)}`)
    open.delete(key)
  }
  for (let n = 0; n <= 1 / STEP; n++) {
    const p = n * STEP
    const m = RIBBON_IDS.map((i) => mesh(i, p, g))
    for (const [a, b] of PAIRS) {
      const key = `${names[a]} × ${names[b]}`
      let hit = false
      // cheap whole-sheet reject first
      for (let ia = 0; ia < SLICES && !hit; ia++)
        for (let ib = 0; ib < SLICES; ib++) {
          if (isSeam(a, ia, b, ib)) continue
          if (sliceHits(m[a][ia], m[b][ib])) {
            hit = true
            break
          }
        }
      if (hit && !open.has(key)) open.set(key, p)
      if (!hit && open.has(key)) close(key, p - STEP)
    }
  }
  for (const key of [...open.keys()]) close(key, 1)
  return out
}

describe('3D collision: ribbons never cut through each other', () => {
  for (const [W, H] of sizes) {
    it(`${W}x${H}`, () => {
      const hits = collisions({ W, H, L: H, T: W / RIBBON_COUNT })
      expect(hits.length, `cut through each other:\n  ${hits.join('\n  ')}`).toBe(0)
    })
  }
})
