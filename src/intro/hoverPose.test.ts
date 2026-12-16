import { describe, it, expect } from 'vitest'
import { ARCHIVE } from '../data/projects'
import { at as atQ, GROW_H, GROW_W, LAND_AT, stageScale, type Geo } from './ribbonPose'
import { HOVER_BEATS, HOVER_CAP, chipSize, hoverPeriphery, hoverPose, hoverSlot } from './hoverPose'

const geo = (W: number, H: number): Geo => ({ W, H, L: H, T: W / 3 })
const GEOS: Geo[] = [
  geo(1440, 810),
  geo(1366, 768),
  geo(1024, 691),
  geo(1920, 1010),
  geo(375, 812),
]
const desktop = GEOS[0]
const n = ARCHIVE.length

describe('hover layout: archive chips around the flagship row', () => {
  it('fits the current archive and has room for five more', () => {
    expect(n).toBe(7)
    expect(n).toBeLessThanOrEqual(HOVER_CAP)
    expect(HOVER_CAP - n).toBeGreaterThanOrEqual(5)
  })

  it('keeps chips small and responsive', () => {
    for (const g of GEOS) {
      const size = chipSize(g)
      expect(size).toBeGreaterThanOrEqual(32)
      expect(size).toBeLessThanOrEqual(56)
      expect(size).toBeLessThanOrEqual(Math.min(g.W, g.H) * 0.09)
      expect(Number.isInteger(size)).toBe(true)
    }
  })

  it('spaces any count 1..12 evenly above and below the row, inside the stage, never overlapping', () => {
    for (const g of GEOS) {
      const size = chipSize(g)
      const rowH = g.T * stageScale(g)
      for (let count = 1; count <= HOVER_CAP; count++) {
        const slots = Array.from({ length: count }, (_, i) => hoverSlot(i, count, g))
        expect(slots.filter((s) => s.band < 0)).toHaveLength(Math.ceil(count / 2))
        expect(slots.filter((s) => s.band > 0)).toHaveLength(Math.floor(count / 2))
        slots.forEach((s, i) => {
          expect(s.band).toBe(i % 2 === 0 ? -1 : 1)
          // on stage
          expect(Math.abs(s.x) + size / 2).toBeLessThan(g.W / 2)
          expect(Math.abs(s.y) + size / 2).toBeLessThan(g.H / 2)
          // hovering outside the row, never on the cards
          expect(Math.abs(s.y) - size / 2).toBeGreaterThan(rowH / 2)
        })
        for (const band of [-1, 1] as const) {
          const xs = slots
            .filter((s) => s.band === band)
            .map((s) => s.x)
            .sort((a, b) => a - b)
          for (let k = 1; k < xs.length; k++) expect(xs[k] - xs[k - 1]).toBeGreaterThan(size)
        }
      }
    }
  })

  it('pushes chips to the stage edges during the spiral, still fully in view', () => {
    for (const g of GEOS) {
      const size = chipSize(g)
      for (let i = 0; i < HOVER_CAP; i++) {
        const slot = hoverSlot(i, HOVER_CAP, g)
        const edge = hoverPeriphery(i, HOVER_CAP, g)
        expect(Math.abs(edge.y)).toBeGreaterThan(Math.abs(slot.y) + 40)
        expect(Math.abs(edge.y) + (size * 0.84) / 2).toBeLessThan(g.H / 2)
        expect(Math.abs(edge.x) + (size * 0.84) / 2).toBeLessThan(g.W / 2)
      }
    }
  })
})

describe('hoverPose: enter, float, edge, return, squeeze', () => {
  const at = (p: number, t = 0, i = 0, count = n) => hoverPose(i, count, p, desktop, t)
  const all = (p: number, t = 0) => Array.from({ length: n }, (_, i) => ({ i, pose: hoverPose(i, n, p, desktop, t) }))
  const size = chipSize(desktop)

  it('starts hidden, then all chips have drifted into their slots by the row hold', () => {
    for (const { pose } of all(0)) {
      expect(pose.visible).toBe(false)
      expect(pose.opacity).toBe(0)
    }
    for (const { i, pose } of all(HOVER_BEATS.enter[1])) {
      const slot = hoverSlot(i, n, desktop)
      expect(pose.visible).toBe(true)
      expect(pose.opacity).toBeCloseTo(1, 5)
      expect(Math.abs(pose.x - slot.x)).toBeLessThan(size * 0.08)
      expect(Math.abs(pose.y - slot.y)).toBeLessThan(size * 0.14)
      expect(pose.scaleX).toBeCloseTo(1, 5)
      expect(pose.scaleY).toBeCloseTo(1, 5)
    }
  })

  it('floats on its own slow bob without changing slots', () => {
    const a = at(HOVER_BEATS.enter[1], 0)
    const b = at(HOVER_BEATS.enter[1], 2.5)
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(0.2)
    expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(size * 0.14 + 0.01)
    expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(size * 0.26 + 0.01)
    expect(Math.abs(a.rotate - b.rotate)).toBeGreaterThan(0.1)
    expect(Math.abs(a.rotate - b.rotate)).toBeLessThanOrEqual(7 + 0.01)
  })

  it('is pushed out to the top and bottom edges for the whole spiral, and still visible', () => {
    for (const p of [atQ(0.55), atQ(0.8), atQ(1.1), atQ(1.45)]) {
      for (const { i, pose } of all(p)) {
        const slot = hoverSlot(i, n, desktop)
        const edge = hoverPeriphery(i, n, desktop)
        expect(pose.visible).toBe(true)
        expect(pose.opacity).toBeGreaterThan(0.8)
        expect(Math.abs(pose.y)).toBeGreaterThan(Math.abs(slot.y) + 60)
        expect(Math.abs(pose.x - edge.x)).toBeLessThan(size * 0.08)
        expect(pose.scaleX).toBeCloseTo(0.84, 5)
        expect(pose.scaleY).toBeCloseTo(0.84, 5)
      }
    }
  })

  it('drifts back around the row just as the flagship cards land', () => {
    for (const { i, pose } of all(LAND_AT)) {
      const slot = hoverSlot(i, n, desktop)
      expect(pose.visible).toBe(true)
      expect(Math.abs(pose.x - slot.x)).toBeLessThan(size * 0.08)
      expect(Math.abs(pose.y - slot.y)).toBeLessThan(size * 0.14)
      expect(pose.scaleX).toBeCloseTo(1, 5)
    }
    expect(HOVER_BEATS.back[1]).toBeCloseTo(LAND_AT, 9)
  })

  it('squishes flat and shoots out vertically as the cards start widening', () => {
    expect(HOVER_BEATS.squeeze[0]).toBeGreaterThan(LAND_AT)
    expect(HOVER_BEATS.squeeze[0]).toBeLessThanOrEqual(GROW_W[0])
    expect(HOVER_BEATS.squeeze[1]).toBeLessThanOrEqual(GROW_H[0])

    // Present and around the row right as the widening starts.
    for (const { pose } of all(GROW_W[0])) {
      expect(pose.visible).toBe(true)
      expect(pose.opacity).toBeGreaterThan(0.9)
    }
    // Mid-squeeze: vertically squished, wider, and already moving outward (top chip goes up).
    const midP = atQ(1.7075)
    const mid = at(midP)
    const home = hoverSlot(0, n, desktop)
    expect(mid.scaleY).toBeLessThan(0.75)
    expect(mid.scaleX).toBeGreaterThan(1.05)
    expect(mid.y).toBeLessThan(home.y - 20)
    expect(mid.x).toBeCloseTo(home.x, 0)
    // A bottom-band chip is shoved the other way.
    const bottomMid = at(midP, 0, 1)
    const bottomHome = hoverSlot(1, n, desktop)
    expect(bottomMid.y).toBeGreaterThan(bottomHome.y + 20)
    expect(bottomMid.scaleY).toBeLessThan(0.75)
    // Gone before the vertical stretch begins.
    for (const { pose } of all(HOVER_BEATS.squeeze[1])) {
      expect(pose.visible).toBe(false)
      expect(pose.opacity).toBe(0)
    }
    for (const p of [atQ(1.75), atQ(1.78), 1]) {
      for (const { pose } of all(p)) expect(pose.visible).toBe(false)
    }
  })

  it('moves continuously across the whole scroll, with no jarring jumps', () => {
    const STEPS = 1200
    for (let i = 0; i < n; i++) {
      let prev = hoverPose(i, n, 0, desktop, 0)
      for (let step = 1; step <= STEPS; step++) {
        const next = hoverPose(i, n, step / STEPS, desktop, 0)
        expect(Math.abs(next.x - prev.x)).toBeLessThan(40)
        expect(Math.abs(next.y - prev.y)).toBeLessThan(40)
        expect(Math.abs(next.opacity - prev.opacity)).toBeLessThan(0.3)
        expect(Math.abs(next.scaleY - prev.scaleY)).toBeLessThan(0.35)
        prev = next
      }
    }
  })
})
