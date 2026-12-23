import { describe, expect, it } from 'vitest'
import { settle, wavyClip } from './roll'

describe('settle', () => {
  it('rests on whole projects and passes through the middle', () => {
    for (const n of [0, 1, 5]) {
      expect(settle(n)).toBe(n)
      expect(settle(n + 0.15)).toBe(n)
      expect(settle(n + 0.5)).toBeCloseTo(n + 0.5)
      expect(settle(n + 0.85)).toBe(n + 1)
    }
  })
})

describe('wavyClip', () => {
  it('covers nothing at the start, everything at the end', () => {
    const ys = [...wavyClip(0, 1000, 800, 0).matchAll(/ ([\d.]+)px/g)].map((m) => Number(m[1]))
    expect(Math.min(...ys)).toBeCloseTo(800)
    expect(wavyClip(1, 1000, 800, 0)).toBe('none')
  })
})
