import { describe, it, expect } from 'vitest'
import { beat, BEATS, heroPose, ribbonPose, ringRadius, sliceTransform, worldPose, type Geo, type I } from './ribbonPose'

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

  it('arrives flat and landscape before it bends', () => {
    for (const i of ids) {
      const s = ribbonPose(i, 0.37, g)
      expect(s.cx).toBeCloseTo(0, 5)
      expect(s.heading).toBeCloseTo(0, 5)
      expect(s.kappa).toBeCloseTo(0, 6)
    }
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

  it('ends as three upright columns, side by side, facing front', () => {
    ids.forEach((i) => {
      const s = ribbonPose(i, 1, g)
      expect(s.cx).toBeCloseTo((i - 1) * g.T, 5)
      expect(s.cy).toBeCloseTo(0, 5)
      expect(s.cz).toBeCloseTo(0, 5)
      expect(s.roll).toBeCloseTo(-90, 5)
      expect(s.heading % 360).toBeCloseTo(0, 5)
      expect(s.kappa).toBeCloseTo(0, 6)
      expect(s.slope).toBeCloseTo(0, 6)
    })
  })

  it('arrives one after another, never all together', () => {
    const t = 0.16
    const [a, b, c] = ids.map((i) => ribbonPose(i, t, g))
    expect(Math.abs(a.cx)).toBeLessThan(Math.abs(c.cx)) // left is further along than right
    expect(Math.abs(c.cx)).toBeGreaterThan(g.W / 2)
    expect(b.cy).toBeLessThan(0) // still on its way down from the top
  })

  it('keeps top-to-bottom order (flexrouter above STUDIO/0 above Completionist) from arrival until they stand up', () => {
    for (let n = 0; n <= 500; n++) {
      const p = 0.34 + (n / 500) * (0.84 - 0.34)
      const [a, b, c] = [0, 1, 2].map((i) => ribbonPose(i as 0 | 1 | 2, p, g).cy)
      expect(a, `p=${p.toFixed(3)}`).toBeLessThan(b)
      expect(b, `p=${p.toFixed(3)}`).toBeLessThan(c)
    }
  })

  it('stages smaller than the ring so every name fits', () => {
    for (const i of ids) expect(ribbonPose(i, 0.37, g).scale).toBeLessThan(0.7)
    for (const i of ids) expect(ribbonPose(i, 0.7, g).scale).toBeCloseTo(1, 0)
  })

  it('moves continuously (no big jumps between frames)', () => {
    for (const i of ids) {
      let prev = ribbonPose(i, 0, g)
      for (let n = 1; n <= 500; n++) {
        const s = ribbonPose(i, n / 500, g)
        expect(Math.abs(s.cx - prev.cx)).toBeLessThan(120)
        expect(Math.abs(s.heading - prev.heading)).toBeLessThan(25)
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
  it('a flat sheet puts slice centres in a straight line', () => {
    const flat = { cx: 0, cy: 0, cz: 0, pitch: 0, heading: 0, roll: 0, kappa: 0, slope: 0, scale: 1 }
    expect(sliceTransform(flat, 0, 4, 400)).toContain('translate3d(-150.0px,0.0px,0.0px) rotateY(0.00deg)')
    expect(sliceTransform(flat, 3, 4, 400)).toContain('translate3d(150.0px,')
  })
})
