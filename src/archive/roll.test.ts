import { describe, expect, it } from 'vitest'
import { caught, spring, stopsAt, strain, tide } from './roll'

describe('the detent', () => {
  it('rests on whole projects and lets go past the middle', () => {
    for (const n of [0, 1, 5]) {
      expect(caught(n, n)).toBe(n)
      expect(caught(n + 0.5, n)).toBe(n)
      expect(caught(n + 0.6, n)).toBe(n + 1)
      // Coming back needs to pass the middle again: no flapping on the edge.
      expect(caught(n + 0.5, n + 1)).toBe(n + 1)
      expect(caught(n + 0.4, n + 1)).toBe(n)
    }
    expect(caught(5, 0)).toBe(5)
  })

  it('strains only while pushed, and only away from its stop', () => {
    expect(strain(2.4, 2, 0)).toBeCloseTo(0)
    expect(strain(2.4, 2, 1)).toBeGreaterThan(0.05)
    expect(strain(1.6, 2, -1)).toBeLessThan(-0.05)
    expect(strain(1.6, 2, 1)).toBeCloseTo(0)
  })
})

describe('spring', () => {
  const run = (w: number, z: number, fps: number, secs: number) => {
    const s = { x: 0, v: 0 }
    let peak = 0
    for (let i = 0; i < fps * secs; i++) {
      spring(s, 1, w, z, 1 / fps)
      peak = Math.max(peak, s.x)
    }
    return { ...s, peak }
  }

  it('is the same motion at any frame rate', () => {
    for (const z of [0.6, 1]) expect(run(11, z, 30, 0.2).x).toBeCloseTo(run(11, z, 120, 0.2).x, 6)
  })

  it('overshoots slightly, then stops exactly', () => {
    const s = run(11, 0.64, 60, 2)
    expect(s.peak).toBeGreaterThan(1.04)
    expect(s.peak).toBeLessThan(1.12)
    expect(s).toMatchObject({ x: 1, v: 0 })
    expect(run(9.5, 1, 60, 2).peak).toBeLessThanOrEqual(1)
  })
})

describe('stopsAt', () => {
  it('is continuous from the deck, through every stop, into the finale', () => {
    const at = (y: number) => stopsAt(y, 900, 6000, 900, 6)
    expect(at(0)).toBe(-1)
    expect(at(899.999)).toBeCloseTo(0)
    expect(at(900)).toBe(0)
    expect(at(2900)).toBeCloseTo(2)
    expect(at(6900)).toBe(6)
    expect(at(7800)).toBe(7)
  })
})

describe('tide', () => {
  it('covers nothing at the start, everything at the end, crest included', () => {
    expect(tide(0, 800, 90)).toBe(890)
    expect(tide(1, 800, 90)).toBe(-90)
  })
})
