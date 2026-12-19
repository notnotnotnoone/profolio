import { describe, it, expect } from 'vitest'
import {
  at,
  beat,
  BEATS,
  cardSpacing,
  columnBox,
  heroPose,
  LAND_AT,
  scrollToProgress,
  SCROLL_LENGTH,
  SPIRAL_SPAN,
  GROW_H,
  GROW_SPAN,
  GROW_STRETCH,
  GROW_W,
  SPIRAL_STRETCH,
  TIMELINE_Q,
  TURNS,
  ribbonPose,
  ringRadius,
  sliceTransform,
  stageScale,
  worldPose,
  RIBBON_COUNT,
  type Geo,
  type I,
} from './ribbonPose'

const g: Geo = { L: 810, T: 480, W: 1440, H: 810 }
const ids: I[] = [0, 1, 2, 3]
const sideOf = (i: I) => i - (RIBBON_COUNT - 1) / 2

describe('ribbonPose', () => {
  it('starts flat and off-stage: left, top, right, right', () => {
    const [a, b, c, d] = ids.map((i) => ribbonPose(i, 0, g))
    expect(a.cx).toBeLessThan(-g.W / 2)
    expect(b.cy).toBeLessThan(-g.H / 2)
    expect(c.cx).toBeGreaterThan(g.W / 2)
    expect(d.cx).toBeGreaterThan(g.W / 2)
    for (const s of [a, b, c, d]) expect(s.kappa).toBeCloseTo(0, 6)
  })

  it('arrives as four small cards on ONE row, flat and landscape, before anything bends', () => {
    for (const i of ids) {
      const s = ribbonPose(i, at(0.37), g)
      expect(s.cx).toBeCloseTo(sideOf(i) * cardSpacing(g), 5)
      expect(s.cy).toBeCloseTo(0, 5)
      expect(s.cz).toBeCloseTo(0, 5)
      expect(s.scale).toBeCloseTo(stageScale(g), 5)
      expect(s.heading).toBeCloseTo(0, 5)
      expect(s.kappa).toBeCloseTo(0, 6)
    }
    // four cards fit side by side, with gaps, inside the stage
    expect(cardSpacing(g)).toBeGreaterThan(g.L * stageScale(g))
    expect(3 * cardSpacing(g) + g.L * stageScale(g)).toBeLessThan(g.W)
    expect(RIBBON_COUNT).toBe(4)
  })

  it('closes into a ring of four arcs while spinning', () => {
    expect(ringRadius(g.L)).toBeCloseTo((4 * g.L) / (2 * Math.PI), 9)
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
      expect(s.cx).toBeCloseTo(sideOf(i) * cardSpacing(g), 5)
      expect(s.cy).toBeCloseTo(0, 5)
      expect(s.cz).toBeCloseTo(0, 5)
      expect(s.scale).toBeCloseTo(stageScale(g), 5)
      expect(s.roll).toBeCloseTo(0, 5)
      expect(s.heading % 360).toBeCloseTo(0, 5)
      expect(s.kappa).toBeCloseTo(0, 6)
      expect(s.slope).toBeCloseTo(0, 6)
    })
  })

  it('arrives one after another: STUDIO/0 drops in first, then flexrouter from the left, then the right pair', () => {
    const t = at(0.16)
    const [a, b, c, d] = ids.map((i) => ribbonPose(i, t, g))
    expect(Math.abs(b.cy)).toBeLessThan(60) // already dropped onto the row
    expect(a.cx).toBeLessThan(-cardSpacing(g)) // still sliding in from the left
    expect(c.cx).toBeGreaterThan(g.W / 2) // not on yet
    expect(d.cx).toBeGreaterThan(g.W / 2) // not on yet
  })

  it('stays on one centre line from arrival until it curls', () => {
    for (let n = 0; n <= 200; n++) {
      const p = at(0.36 + (n / 200) * 0.02)
      for (const i of ids) expect(ribbonPose(i, p, g).cy).toBeCloseTo(0, 5)
    }
  })

  it('is smaller as a card than on the ring', () => {
    for (const i of ids) expect(ribbonPose(i, at(0.37), g).scale).toBeLessThan(0.6)
    expect(ribbonPose(0, at(1.0), g).scale).toBeGreaterThan(stageScale(g) * 1.5)
  })

  it('turns two full rotations, finishing before any sheet peels off', () => {
    expect(TURNS).toBe(2)
    for (const i of ids) {
      const a = ribbonPose(i, BEATS.spin[0], g).heading
      const b = ribbonPose(i, BEATS.spin[1], g).heading
      expect(b - a).toBeCloseTo(720, 6)
      // still fully curled at the end of the spin: no disbanding mid-rotation
      expect(ribbonPose(i, BEATS.spin[1], g).kappa).toBeCloseTo(1 / ringRadius(g.L), 6)
    }
    const firstUnwind = Math.min(...BEATS.unwind.map((s) => s[0]))
    expect(BEATS.spin[1]).toBeLessThanOrEqual(firstUnwind)
  })

  it('forms each sheet onto the ring in half the old time, still staggered', () => {
    for (const s of BEATS.curl) expect((s[1] - s[0]) * TIMELINE_Q).toBeCloseTo(0.1, 9)
    // outer cards start before inner ones, the centre sheet last, so none cross on the shared row
    expect(BEATS.curl[0][0]).toBeLessThan(BEATS.curl[3][0])
    expect(BEATS.curl[3][0]).toBeLessThan(BEATS.curl[2][0])
    expect(BEATS.curl[2][0]).toBeLessThan(BEATS.curl[1][0])
  })

  it('moves continuously (no big jumps between frames)', () => {
    const STEPS = 1000
    for (const i of ids) {
      let prev = ribbonPose(i, 0, g)
      for (let n = 1; n <= STEPS; n++) {
        const s = ribbonPose(i, n / STEPS, g)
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

describe('columnBox: the landed cards grow into the four columns', () => {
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
      const box = columnBox(i, GROW_W[1], g)
      expect(box.w).toBeCloseTo(g.W / 4, 3)
      expect(box.x).toBeCloseTo((sideOf(i) * g.W) / 4, 3)
      expect(box.h).toBeLessThan(g.H / 2)
    }
  })
  it('then stretches to the full height and holds as four columns', () => {
    for (const i of ids) {
      for (const p of [GROW_H[1], 1]) {
        const box = columnBox(i, p, g)
        expect(box.w).toBeCloseTo(g.W / 4, 3)
        expect(box.h).toBeCloseTo(g.H, 3)
        expect(box.x).toBeCloseTo((sideOf(i) * g.W) / 4, 3)
        expect(box.y).toBe(0)
      }
      expect(columnBox(i, 1, g).label).toBe(0)
    }
    expect(sc * g.L).toBeLessThan(g.W / 4)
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
  it('keeps arrival and finale wheel speed, and stretches the spiral', () => {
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
    /** Scroll spent on a p span, in raw-timeline units (same units as the original intro). */
    const cost = (a: number, b: number) => scrollFor(a, b) * SCROLL_LENGTH
    expect(cost(0, SPIRAL_SPAN[0])).toBeCloseTo(0.36, 6)
    expect(cost(...GROW_SPAN)).toBeCloseTo((GROW_SPAN[1] - GROW_SPAN[0]) * GROW_STRETCH, 6)
    expect(cost(...GROW_SPAN)).toBeCloseTo(0.14 * 2.5, 6)
    // Spiral (the circle part): 1.32 raw units of p-span, 1.5x faster in scroll px than stretch 4.
    expect(SPIRAL_STRETCH).toBeCloseTo(4 / 1.5, 9)
    expect(cost(...SPIRAL_SPAN)).toBeCloseTo((1.32 * (4 / 1.5)) / TIMELINE_Q, 6)
    expect(cost(...SPIRAL_SPAN)).toBeGreaterThan(1.9)
    // Arrival and finale keep their exact scroll px; only the spiral gets shorter.
    expect(cost(0, SPIRAL_SPAN[0])).toBeCloseTo(0.36, 6)
    expect(cost(...GROW_SPAN)).toBeCloseTo(0.35, 6)
  })
})
