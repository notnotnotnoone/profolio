import { describe, expect, it } from 'vitest'
import { BEATS, bandGap, cameraPose, COUNT, floodMix, paperMix, quarterTurns, ringRise, sheetPose, sheetWid, wordBand, type Stage } from './flight'

const stage = (w: number, h: number, stacked = false): Stage => {
  const top = 46
  const dh = h - top - 56
  return {
    w,
    h,
    top,
    bottom: 58,
    columns: [0, 1, 2, 3].map((i) =>
      stacked ? { x: 0, y: top + (dh / 4) * i, w, h: dh / 4 } : { x: (w / 4) * i, y: top, w: w / 4, h: dh },
    ),
  }
}
const STAGES = { laptop: stage(1440, 900), wide: stage(2560, 1080), phone: stage(390, 844, true) }

describe.each(Object.entries(STAGES))('opening flight on %s', (_name, s) => {
  it('starts as four flat word bands that fill the screen without overlapping', () => {
    for (let i = 0; i < COUNT; i++) {
      const o = sheetPose(i, 0, s)
      for (const v of [o.kappa, o.heading, o.roll, o.swell, o.z]) expect(v).toBeCloseTo(0, 9)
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
      expect(Math.abs(o.heading % 360)).toBeCloseTo(0, 6)
      for (const v of [o.kappa, o.lit, o.vivid, o.front, o.back, o.climb]) expect(v).toBeCloseTo(0, 6)
    }
    expect(paperMix(1)).toBe(1)
    const cam = cameraPose(1, s)
    expect(cam.pitch).toBeCloseTo(0)
    expect(cam.roll).toBeCloseTo(0)
    expect(cam.y).toBeCloseTo(0)
  })

  it('never jumps: every value moves smoothly from one step to the next', () => {
    const N = 2000
    for (let i = 0; i < COUNT; i++) {
      let prev = sheetPose(i, 0, s)
      for (let k = 1; k <= N; k++) {
        const o = sheetPose(i, k / N, s)
        for (const key of ['x', 'y', 'z', 'len', 'wid'] as const) expect(Math.abs(o[key] - prev[key])).toBeLessThan(s.w * 0.06)
        expect(Math.abs(o.heading - prev.heading)).toBeLessThan(12)
        prev = o
      }
    }
    let cam = cameraPose(0, s)
    for (let k = 1; k <= N; k++) {
      const c = cameraPose(k / N, s)
      expect(Math.abs(c.z - cam.z)).toBeLessThan(s.h * 0.06)
      expect(Math.abs(c.y - cam.y)).toBeLessThan(s.h * 0.06)
      cam = c
    }
  })
})

describe('the ring', () => {
  const s = STAGES.laptop
  it('turns twice, always forward, and visits every flagship in order', () => {
    expect(quarterTurns(0)).toBe(0)
    expect(quarterTurns(1)).toBe(8)
    let prev = 0
    const fronts: number[] = []
    for (let p = 0; p <= 1; p += 0.0005) {
      const q = quarterTurns(p)
      expect(q).toBeGreaterThanOrEqual(prev - 1e-9)
      prev = q
      const f = Math.round(q) % 4
      if (fronts[fronts.length - 1] !== f) fronts.push(f)
    }
    expect(fronts).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0])
  })

  it('climbs past one sheet height per turn, so the last sheet clears the first', () => {
    expect(ringRise(s) * COUNT).toBeGreaterThan(sheetWid(s))
  })

  it('has flooded the page before the parade and gone inside by the second lap', () => {
    expect(floodMix(BEATS.inside[0])).toBe(1)
    expect(cameraPose(0.67, s).z).toBeLessThan(200)
  })
})
