import { describe, it, expect } from 'vitest'
import {
  beat,
  BEATS,
  cardSpacing,
  columnBox,
  heroPose,
  LAND_AT,
  scrollToProgress,
  SPIRAL_SPAN,
  GROW_SPAN,
  GROW_STRETCH,
  SPIRAL_STRETCH,
  ribbonPose,
  ringRadius,
  sliceTransform,
  stageScale,
  worldPose,
  type Geo,
  type I,
} from './ribbonPose'

const g: Geo = { L: 810, T: 480, W: 1440, H: 810 }
const ids: I[] = [0, 1, 2]

describe('ribbonPose', () => {
  it('starts flat and off-stage: left, top, right', () => {
    const [a, b, c] = ids.map((i) => ribbonPose(i, 0, g))
    expect(a.cx).toBeLessThan(-g.W / 2)
    expect(c.cx).toBeGreaterThan(g.W / 2)
    expect(b.cy).toBeLessThan(-g.H / 2)
    for (const s of [a, b, c]) expect(s.kappa).toBeCloseTo(0, 6)
  })

  it('arrives as three small cards on ONE row, flat and landscape, before anything bends', () => {
    for (const i of ids) {
      const s = ribbonPose(i, 0.37, g)
      expect(s.cx).toBeCloseTo((i - 1) * cardSpacing(g), 5)
      expect(s.cy).toBeCloseTo(0, 5)
      expect(s.cz).toBeCloseTo(0, 5)
      expect(s.scale).toBeCloseTo(stageScale(g), 5)
      expect(s.heading).toBeCloseTo(0, 5)
      expect(s.kappa).toBeCloseTo(0, 6)
    }
    // three cards fit side by side, with a gap
    expect(cardSpacing(g)).toBeGreaterThan(g.L * stageScale(g))
    expect(2 * cardSpacing(g) + g.L * stageScale(g)).toBeLessThan(g.W)
  })

  it('closes into a ring of three arcs while spinning', () => {
    const mid = 0.6
    for (const i of ids) {
      const s = ribbonPose(i, mid, g)
      expect(s.kappa).toBeGreaterThan(0)
      expect(s.kappa).toBeLessThanOrEqual(1 / ringRadius(g.L) + 1e-9)
      expect(Math.hypot(s.cx, s.cz)).toBeGreaterThan(0)
    }
  })

  it('lands back on the same centred row, flat, facing front', () => {
    ids.forEach((i) => {
      const s = ribbonPose(i, LAND_AT, g)
      expect(s.cx).toBeCloseTo((i - 1) * cardSpacing(g), 5)
      expect(s.cy).toBeCloseTo(0, 5)
      expect(s.cz).toBeCloseTo(0, 5)
      expect(s.scale).toBeCloseTo(stageScale(g), 5)
      expect(s.roll).toBeCloseTo(0, 5)
      expect(s.heading % 360).toBeCloseTo(0, 5)
      expect(s.kappa).toBeCloseTo(0, 6)
      expect(s.slope).toBeCloseTo(0, 6)
    })
  })

  it('arrives one after another: STUDIO/0 first, then flexrouter from the left, then Completionist from the right', () => {
    const t = 0.16
    const [a, b, c] = ids.map((i) => ribbonPose(i, t, g))
    expect(Math.abs(b.cy)).toBeLessThan(60) // already dropped into the centre
    expect(a.cx).toBeLessThan(-cardSpacing(g)) // still sliding in from the left
    expect(Math.abs(a.cx)).toBeLessThan(Math.abs(c.cx))
    expect(c.cx).toBeGreaterThan(g.W / 2) // not on yet
  })

  it('stays on one centre line from arrival until it curls', () => {
    for (let n = 0; n <= 200; n++) {
      const p = 0.36 + (n / 200) * 0.02
      for (const i of ids) expect(ribbonPose(i, p, g).cy).toBeCloseTo(0, 5)
    }
  })

  it('is smaller as a card than on the ring', () => {
    for (const i of ids) expect(ribbonPose(i, 0.37, g).scale).toBeLessThan(0.6)
    expect(ribbonPose(0, 0.58, g).scale).toBeGreaterThan(stageScale(g) * 1.5)
  })

  it('moves continuously (no big jumps between frames)', () => {
    for (const i of ids) {
      let prev = ribbonPose(i, 0, g)
      for (let n = 1; n <= 500; n++) {
        const s = ribbonPose(i, n / 500, g)
        expect(Math.abs(s.cx - prev.cx)).toBeLessThan(120)
        expect(Math.abs(s.heading - prev.heading)).toBeLessThan(30)
        prev = s
      }
    }
  })
})

describe('worldPose, heroPose, sliceTransform', () => {
  it('levels the camera at both ends', () => {
    expect(worldPose(0, g)).toEqual({ scale: 1, tilt: 0, z: -0 })
    expect(worldPose(1, g).tilt).toBe(0)
    expect(worldPose(1, g).scale).toBe(1)
    expect(worldPose(0.7, g).tilt).toBeGreaterThan(0)
    expect(worldPose(0.7, g).z).toBeLessThan(0)
  })
  it('hero leaves left and is gone before the sheets arrive', () => {
    expect(heroPose(0, 1000).x).toBeCloseTo(0, 5)
    expect(heroPose(0, 1000).opacity).toBe(1)
    expect(heroPose(BEATS.fly[0][1], 1000).opacity).toBe(0)
    expect(heroPose(0.12, 1000).x).toBeLessThan(0)
  })
  it('beat clamps', () => {
    expect(beat(-1, BEATS.fly[0])).toBe(0)
    expect(beat(2, BEATS.fly[0])).toBe(1)
  })
  it('a helix slice shears (edges stay vertical) instead of turning', () => {
    const helix = { cx: 0, cy: 0, cz: 0, pitch: 0, heading: 0, roll: 0, kappa: 0, slope: 0.2, scale: 1 }
    expect(sliceTransform(helix, 0, 4, 400)).toContain('skewY(')
    expect(sliceTransform(helix, 0, 4, 400)).not.toContain('rotateZ(-')
  })
  it('a flat sheet puts slice centres in a straight line', () => {
    const flat = { cx: 0, cy: 0, cz: 0, pitch: 0, heading: 0, roll: 0, kappa: 0, slope: 0, scale: 1 }
    expect(sliceTransform(flat, 0, 4, 400)).toContain('translate3d(-150.0px,0.0px,0.0px) rotateY(0.00deg)')
    expect(sliceTransform(flat, 3, 4, 400)).toContain('translate3d(150.0px,')
  })
})

describe('columnBox: the landed cards grow into the three columns', () => {
  const sc = stageScale(g)
  it('is the sheet, unchanged, at the landing', () => {
    for (const i of ids) {
      const box = columnBox(i, LAND_AT, g)
      const sheet = ribbonPose(i, LAND_AT, g)
      expect(box.live).toBe(true)
      expect(box.x).toBeCloseTo(sheet.cx, 5)
      expect(box.y).toBeCloseTo(sheet.cy, 5)
      expect(box.w).toBeCloseTo(g.L * sheet.scale, 5)
      expect(box.h).toBeCloseTo(g.T * sheet.scale, 5)
      expect(columnBox(i, LAND_AT - 0.01, g).live).toBe(false)
    }
  })
  it('swells sideways first: the row fills the width while the cards are still short', () => {
    for (const i of ids) {
      const box = columnBox(i, 0.93, g)
      expect(box.w).toBeCloseTo(g.W / 3, 3)
      expect(box.x).toBeCloseTo(((i - 1) * g.W) / 3, 3)
      expect(box.h).toBeLessThan(g.H / 2)
    }
  })
  it('then stretches to the full height and holds as three columns', () => {
    for (const i of ids) {
      for (const p of [0.985, 1]) {
        const box = columnBox(i, p, g)
        expect(box.w).toBeCloseTo(g.W / 3, 3)
        expect(box.h).toBeCloseTo(g.H, 3)
        expect(box.x).toBeCloseTo(((i - 1) * g.W) / 3, 3)
        expect(box.y).toBe(0)
      }
      expect(columnBox(i, 1, g).label).toBe(0)
    }
    expect(sc * g.L).toBeLessThan(g.W / 3)
  })
  it('only ever grows', () => {
    for (const i of ids) {
      let prev = columnBox(i, LAND_AT, g)
      for (let n = 1; n <= 200; n++) {
        const box = columnBox(i, LAND_AT + (n / 200) * (1 - LAND_AT), g)
        expect(box.w).toBeGreaterThanOrEqual(prev.w - 1e-6)
        expect(box.h).toBeGreaterThanOrEqual(prev.h - 1e-6)
        prev = box
      }
    }
  })
})

describe('scrollToProgress', () => {
  it('maps the ends to the ends and never goes backwards', () => {
    expect(scrollToProgress(0)).toBe(0)
    expect(scrollToProgress(1)).toBeCloseTo(1, 9)
    let prev = 0
    for (let n = 1; n <= 1000; n++) {
      const p = scrollToProgress(n / 1000)
      expect(p).toBeGreaterThanOrEqual(prev)
      prev = p
    }
  })
  it('spends 2x the scroll on the spiral and 2.5x on the three-column finale', () => {
    const scrollFor = (p0: number, p1: number) => {
      const inv = (p: number) => {
        let lo = 0, hi = 1
        for (let i = 0; i < 60; i++) {
          const m = (lo + hi) / 2
          if (scrollToProgress(m) < p) lo = m
          else hi = m
        }
        return lo
      }
      return inv(p1) - inv(p0)
    }
    const rate = (a: number, b: number) => scrollFor(a, b) / (b - a)
    const base = rate(0, SPIRAL_SPAN[0])
    expect(rate(...SPIRAL_SPAN) / base).toBeCloseTo(SPIRAL_STRETCH, 4)
    expect(rate(...GROW_SPAN) / base).toBeCloseTo(GROW_STRETCH, 4)
  })
})
