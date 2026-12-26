import { describe, expect, it } from 'vitest'
import {
  barTone,
  bandGap,
  BEATS,
  blastMix,
  cameraPose,
  COUNT,
  drop,
  FALL_FROM,
  falling,
  floodMix,
  follow,
  HITS,
  pageTurns,
  paintOrder,
  paperMix,
  quarterTurns,
  ringRadius,
  ringRise,
  rotation,
  sheetPoint,
  sheetPose,
  sheetWid,
  skipProgress,
  skipTime,
  SLAPS,
  wordBand,
  type Stage,
} from './flight'

const stage = (w: number, h: number, stacked = false): Stage => {
  const top = 46
  const dh = h - top - 56
  return {
    w,
    h,
    top,
    bottom: 58,
    columns: [0, 1, 2, 3, 4].map((i) =>
      stacked ? { x: 0, y: top + (dh / 5) * i, w, h: dh / 5 } : { x: (w / 5) * i, y: top, w: w / 5, h: dh },
    ),
  }
}
const STAGES = { laptop: stage(1440, 900), wide: stage(2560, 1080), phone: stage(390, 844, true) }

describe.each(Object.entries(STAGES))('opening flight on %s', (_name, s) => {
  it('starts as five flat word bands that fill the screen without overlapping', () => {
    for (let i = 0; i < COUNT; i++) {
      const o = sheetPose(i, 0, s)
      for (const v of [o.kappa, o.heading, o.roll, o.flip, o.warp, o.thick, o.swell, o.z]) expect(v).toBeCloseTo(0, 9)
      const b = wordBand(i, s)
      expect(b.y).toBeGreaterThanOrEqual(s.top)
      expect(b.y + b.h).toBeLessThanOrEqual(s.h - s.bottom + 0.01)
      if (i) expect(b.y - (wordBand(i - 1, s).y + b.h)).toBeCloseTo(bandGap(s))
    }
  })

  it('lands every sheet exactly on its deck column, flat and unlit, so the hand-over cannot be seen', () => {
    for (let i = 0; i < COUNT; i++) {
      const o = sheetPose(i, 1, s)
      const c = s.columns[i]
      expect(o.x + s.w / 2 - o.len / 2).toBeCloseTo(c.x, 3)
      expect(o.y + s.h / 2 - o.wid / 2).toBeCloseTo(c.y, 3)
      expect(o.len).toBeCloseTo(c.w, 3)
      expect(o.wid).toBeCloseTo(c.h, 3)
      expect(o.z).toBeCloseTo(0, 3)
      for (const turn of [o.heading, o.roll, o.flip]) expect(Math.abs(turn % 360)).toBeCloseTo(0, 6)
      for (const v of [o.kappa, o.warp, o.lit, o.vivid, o.front, o.climb, o.thick]) expect(v).toBeCloseTo(0, 6)
    }
    expect(paperMix(1)).toBe(1)
    const cam = cameraPose(1, s)
    expect(cam.pitch).toBeCloseTo(0)
    expect(cam.roll).toBeCloseTo(0)
    expect(cam.yaw).toBeCloseTo(0)
    expect(cam.x).toBeCloseTo(0)
    expect(cam.y).toBeCloseTo(0)
    expect(cam.z).toBeCloseTo(s.h * 1.55)
  })

  it('never jumps: every value moves smoothly from one step to the next', () => {
    const N = 2000
    for (let i = 0; i < COUNT; i++) {
      let prev = sheetPose(i, 0, s)
      for (let k = 1; k <= N; k++) {
        const o = sheetPose(i, k / N, s)
        for (const key of ['x', 'y', 'z', 'len', 'wid'] as const) expect(Math.abs(o[key] - prev[key])).toBeLessThan(s.w * 0.06)
        for (const key of ['heading', 'roll', 'flip'] as const) expect(Math.abs(o[key] - prev[key])).toBeLessThan(12)
        prev = o
      }
    }
    let cam = cameraPose(0, s)
    for (let k = 1; k <= N; k++) {
      const c = cameraPose(k / N, s)
      expect(Math.abs(c.z - cam.z)).toBeLessThan(s.h * 0.06)
      expect(Math.abs(c.y - cam.y)).toBeLessThan(s.h * 0.06)
      expect(Math.abs(c.x - cam.x)).toBeLessThan(s.h * 0.06)
      cam = c
    }
  })

  it('never passes one sheet through another, from the words to the landing', () => {
    const bad: string[] = []
    for (let k = 0; k <= 500; k++) {
      const p = k / 500
      const nets = Array.from({ length: COUNT }, (_, i) => i).map((i) => net(i, p, s))
      for (let i = 0; i < COUNT; i++)
        for (let j = i + 1; j < COUNT; j++) if (crosses(nets[i], nets[j])) bad.push(`${i}x${j} at ${p.toFixed(3)}`)
    }
    expect(bad).toEqual([])
  })

  it('keeps the camera outside the ring and every sheet well in front of the lens', () => {
    for (let p = 0; p <= 1; p += 0.004) {
      const cam = cameraPose(p, s)
      if (p < BEATS.gather[1]) expect(Math.hypot(cam.x, cam.z)).toBeGreaterThan(ringRadius(s) * 1.3)
      const a = [cam.yaw, cam.pitch].map((d) => (d * Math.PI) / 180)
      const ahead = [-Math.sin(a[0]) * Math.cos(a[1]), Math.sin(a[1]), -Math.cos(a[0]) * Math.cos(a[1])]
      for (let i = 0; i < COUNT; i++)
        for (const row of net(i, p, s))
          for (const q of row) {
            const deep = (q[0] - cam.x) * ahead[0] + (q[1] - cam.y) * ahead[1] + (q[2] - cam.z) * ahead[2]
            expect(deep, `sheet ${i} at ${p.toFixed(3)}`).toBeGreaterThan(100)
          }
    }
  })
})

describe('the ring', () => {
  const s = STAGES.laptop
  it('stops on every flagship in order, then spins once more to empty itself', () => {
    expect(quarterTurns(0)).toBe(0)
    const fronts: number[] = []
    for (let p = 0; p <= 1; p += 0.0005) {
      const f = Math.round(quarterTurns(p))
      if (fronts[fronts.length - 1] !== f) fronts.push(f)
    }
    expect(fronts).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    SLAPS.forEach((at, i) => expect(quarterTurns(at)).toBeCloseTo(COUNT + i, 6))
  })

  it('pulls back before the last spin', () => {
    let least = Infinity
    for (let p = BEATS.gather[0]; p < SLAPS[0]; p += 0.001) least = Math.min(least, quarterTurns(p))
    expect(least).toBeLessThan(quarterTurns(BEATS.gather[0]) - 0.03)
  })

  it('climbs past one sheet height per turn, so the last sheet clears the first', () => {
    expect(ringRise(s) * COUNT).toBeGreaterThan(sheetWid(s))
  })
})

describe('the deck of cards', () => {
  const s = STAGES.laptop
  it('has all five cards on the stack at the last slap, and throws the keycaps only then', () => {
    for (let i = 0; i < COUNT; i++) {
      const o = sheetPose(i, SLAPS[COUNT - 1], s)
      expect(o.card).toBeCloseTo(1)
      expect(o.kappa).toBeCloseTo(0)
      expect(Math.abs(o.x)).toBeLessThan(2)
    }
    expect(blastMix(SLAPS[COUNT - 1])).toBe(0)
    expect(blastMix(BEATS.tumble[1])).toBe(1)
  })

  it('deals left to right, each card down before the next', () => {
    for (let i = 0; i < COUNT; i++) {
      expect(sheetPose(i, HITS[i], s).z).toBeCloseTo(0, 3)
      if (i) expect(sheetPose(i, HITS[i - 1], s).z).toBeGreaterThan(20)
    }
  })

  it('hangs each card over its own column, then drops it: no spin, faster and faster, dead on impact', () => {
    for (const st of Object.values(STAGES))
      for (let i = 0; i < COUNT; i++) {
        const col = st.columns[i]
        const zs = [0.0135, 0.009, 0.0045, 0].map((d) => {
          const o = sheetPose(i, HITS[i] - d, st)
          for (const turn of [o.roll, o.heading, o.flip]) expect(Math.abs(turn % 360)).toBeCloseTo(0, 6)
          expect(Math.abs(o.x + st.w / 2 - col.x - col.w / 2)).toBeLessThan(col.w / 2)
          return o.z
        })
        expect(zs[0]).toBeGreaterThan(st.h * 0.2)
        expect(zs[1] - zs[2]).toBeGreaterThan(zs[0] - zs[1])
        expect(zs[2] - zs[3]).toBeGreaterThan(zs[1] - zs[2])
        // It does not bounce.
        for (let d = 0; d < 0.007; d += 0.001) expect(sheetPose(i, HITS[i] + d, st).z).toBeCloseTo(0, 6)
      }
  })

  it('finishes the drops by itself once the first card lets go', () => {
    expect(falling(FALL_FROM - 0.001)).toBe(false)
    const m = { at: FALL_FROM, v: 0 }
    let t = 0
    while (falling(m.at)) {
      drop(m, m.at, 1 / 60)
      t += 1 / 60
    }
    expect(m.at).toBe(1)
    expect(t).toBeGreaterThan(1.5)
    expect(t).toBeLessThan(2.2)
  })

  it('paints the stack back to front from whichever side it is seen', () => {
    const at = (p: number) => paintOrder(Array.from({ length: COUNT }, (_, i) => i).map((i) => sheetPose(i, p, s)), cameraPose(p, s), p, [])
    expect(at(SLAPS[COUNT - 1] + 0.002)).toEqual([0, 1, 2, 3, 4])
    expect(at((BEATS.tumble[0] + BEATS.tumble[1]) / 2 - 0.006)).toEqual([4, 3, 2, 1, 0])
    // Over the columns, whatever is higher covers what is lower.
    for (const p of [0.87, 0.91, 0.95, 0.99]) {
      const zs = at(p).map((i) => sheetPose(i, p, s).z)
      expect(zs).toEqual([...zs].sort((a, b) => a - b))
    }
  })

  it('changes the page for the stack, the flip and the fan, and leaves it to paper', () => {
    expect(floodMix(BEATS.gather[0])).toBe(1)
    expect([BEATS.tumble[0] + 0.02, BEATS.fan[0] + 0.01, BEATS.fan[1]].map((p) => Math.round(pageTurns(p)))).toEqual([5, 6, 7])
    expect(paperMix(HITS[COUNT - 1])).toBe(1)
  })
})

describe('the top bar', () => {
  it('turns light over a dark page or a dark sheet, and dark again for the deck', () => {
    const s = STAGES.laptop
    expect([0, 0.08, 0.18, 0.26, 0.36, 0.46, 0.8, 1].map((p) => barTone(p, s))).toEqual(
      ['dark', 'light', 'dark', 'dark', 'dark', 'light', 'dark', 'dark'],
    )
  })
})

describe('the scroll spring', () => {
  it('settles on its target at any frame time, inside 0..1', () => {
    for (const dt of [0.001, 0.016, 0.05, 1, 20]) {
      const m = { at: 0, v: 0 }
      for (let t = 0; t < 3; t += dt) {
        follow(m, 1, dt, 12)
        expect(m.at).toBeGreaterThanOrEqual(0)
        expect(m.at).toBeLessThanOrEqual(1)
      }
      expect(m.at).toBeCloseTo(1, 3)
    }
  })

  it('does not depend on the frame rate, and keeps its speed when reversed', () => {
    const run = (n: number) => {
      const m = { at: 0.2, v: 0 }
      for (let k = 0; k < n; k++) follow(m, 0.6, 0.2 / n, 12)
      return m
    }
    expect(run(4).at).toBeCloseTo(run(40).at, 9)
    const m = run(10)
    const before = m.v
    follow(m, 0.1, 0.0001, 12)
    expect(Math.abs(m.v - before)).toBeLessThan(0.02)
  })

  it('fast-forwards from wherever it is to the end', () => {
    for (const p of [0, 0.1, 0.4, 0.7, 0.95]) expect(skipProgress(skipTime(p))).toBeCloseTo(p, 9)
    expect(skipProgress(99)).toBe(1)
  })
})

type P3 = [number, number, number]
/** A sheet as a coarse net of points on its middle surface. */
function net(i: number, p: number, s: Stage): P3[][] {
  const o = sheetPose(i, p, s)
  const m = rotation(o)
  return [-0.5, -0.17, 0.17, 0.5].map((v) => [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((u) => sheetPoint(o, u, v, m)))
}
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** Does the segment a-b go through the triangle? Touching at the very end does not count. */
function pierces(a: P3, b: P3, [q, r, t]: P3[]): boolean {
  const e1 = sub(r, q)
  const e2 = sub(t, q)
  const d = sub(b, a)
  const h = cross(d, e2)
  const det = dot(e1, h)
  if (Math.abs(det) < 1e-6) return false
  const v0 = sub(a, q)
  const u = dot(v0, h) / det
  const c = cross(v0, e1)
  const v = dot(d, c) / det
  const at = dot(e2, c) / det
  return u > 0.001 && v > 0.001 && u + v < 0.999 && at > 0.001 && at < 0.999
}
function crosses(a: P3[][], b: P3[][]): boolean {
  const through = (m: P3[][], n: P3[][]) => {
    for (let j = 0; j < m.length; j++)
      for (let i = 0; i < m[0].length; i++)
        for (const end of [m[j][i + 1], m[j + 1]?.[i]]) {
          if (!end) continue
          for (let y = 0; y + 1 < n.length; y++)
            for (let x = 0; x + 1 < n[0].length; x++) {
              if (pierces(m[j][i], end, [n[y][x], n[y][x + 1], n[y + 1][x]])) return true
              if (pierces(m[j][i], end, [n[y][x + 1], n[y + 1][x + 1], n[y + 1][x]])) return true
            }
        }
    return false
  }
  return through(a, b) || through(b, a)
}
