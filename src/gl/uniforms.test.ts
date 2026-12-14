import { describe, expect, it } from 'vitest'
import { FLAGSHIPS } from '../data/projects'
import { groundFirst, paletteUniform, stripRects } from './uniforms'

describe('stripRects', () => {
  it('lays the open widths out left to right across the viewport', () => {
    const r = stripRects([10, 80, 10], { w: 1000, h: 900 })
    expect(r.map(([x]) => x)).toEqual([0, 100, 900])
    expect(r.map(([, , w]) => w)).toEqual([100, 800, 100])
    expect(r.every(([, y, , h]) => y === 0 && h === 900)).toBe(true)
  })

  it('never makes a column narrower than the 64px strip minimum', () => {
    const r = stripRects([10, 80, 10], { w: 400, h: 300 })
    expect(r.map(([, , w]) => w)).toEqual([64, 320, 64])
    expect(r.map(([x]) => x)).toEqual([0, 64, 384])
  })

  it('splits the opening widths evenly', () => {
    const r = stripRects([33.333, 33.333, 33.333], { w: 1200, h: 800 })
    r.forEach(([, , w]) => expect(w).toBeCloseTo(400, 0))
  })
})

describe('paletteUniform', () => {
  it.each(FLAGSHIPS.map((p) => [p.id, p.palette] as const))('%s gives 15 linear floats in 0..1', (_, palette) => {
    const u = paletteUniform(palette)
    expect(u).toBeInstanceOf(Float32Array)
    expect(u).toHaveLength(15)
    u.forEach((v) => {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    })
  })

  it('decodes sRGB to linear light (mid grey is ~0.214, not 0.5)', () => {
    const u = paletteUniform(['#808080', '#000000', '#FFFFFF', '#FF0000', '#00FF00'])
    expect(u[0]).toBeCloseTo(0.2158, 3)
    expect(Array.from(u.slice(3, 9))).toEqual([0, 0, 0, 1, 1, 1])
    expect(Array.from(u.slice(9, 12))).toEqual([1, 0, 0])
  })
})

describe('groundFirst', () => {
  it('moves the most extreme-luminance color (the strip ground) to the front', () => {
    expect(groundFirst(FLAGSHIPS[0].palette)[0]).toBe('#0B0F14') // near-black
    expect(groundFirst(FLAGSHIPS[1].palette)[0]).toBe('#FFFFFF') // white
    expect(groundFirst(FLAGSHIPS[2].palette)[0]).toBe('#2B2D31') // asphalt
  })

  it('keeps the other colors in their original order', () => {
    expect(groundFirst(FLAGSHIPS[2].palette)).toEqual(['#2B2D31', '#006B3F', '#FF9F1C', '#F4F1E8', '#5A5F66'])
  })
})
