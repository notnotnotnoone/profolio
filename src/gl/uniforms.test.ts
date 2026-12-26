import { describe, expect, it } from 'vitest'
import { FLAGSHIPS } from '../data/projects'
import { feelUniforms, groundFirst, paletteUniform, stripRects } from './uniforms'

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

  it('lays out the five-column open deck (7 / 72 / 7 / 7 / 7)', () => {
    const r = stripRects([7, 72, 7, 7, 7], { w: 1000, h: 900 })
    expect(r.map(([x]) => Math.round(x))).toEqual([0, 70, 790, 860, 930])
    expect(r.map(([, , w]) => Math.round(w))).toEqual([70, 720, 70, 70, 70])
  })

  it('splits the opening widths evenly across five columns', () => {
    const r = stripRects([20, 20, 20, 20, 20], { w: 1200, h: 800 })
    expect(r).toHaveLength(5)
    r.forEach(([, , w]) => expect(w).toBeCloseTo(240, 0))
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
    expect(groundFirst(FLAGSHIPS[2].palette)[0]).toBe('#E9E8EA') // pale studio
    expect(groundFirst(FLAGSHIPS[3].palette)[0]).toBe('#006B3F') // sign green
    expect(groundFirst(FLAGSHIPS[4].palette)[0]).toBe('#1C3FB0') // cobalt clay
  })

  it('keeps the other colors in their original order', () => {
    expect(groundFirst(FLAGSHIPS[3].palette)).toEqual(['#006B3F', '#FF9F1C', '#1F9D6A', '#F4F1E8', '#5A5F66'])
    expect(groundFirst(FLAGSHIPS[4].palette)).toEqual(['#1C3FB0', '#E8EDFF', '#FF6A3D', '#F5F0E6', '#3458CC'])
  })
})

describe('feelUniforms', () => {
  const viewport = { w: 1000, h: 800 }

  it('maps a bog onto the shader values with the position normalized to 0..1', () => {
    const u = feelUniforms({ strip: 2, mode: 'bog', progress: 0.5, x: 950, y: 400 }, viewport)
    expect(u).toEqual({ strip: 2, mode: 1, progress: 0.5, pos: [0.95, 0.5], splashT: 0 })
  })

  it('maps a splash and carries its elapsed fraction', () => {
    const u = feelUniforms({ strip: 0, mode: 'splash', progress: 1, x: 50, y: 200 }, viewport, 0.4)
    expect(u).toEqual({ strip: 0, mode: 2, progress: 1, pos: [0.05, 0.25], splashT: 0.4 })
  })

  it('is inert when idle: no strip, no mode, no progress', () => {
    const u = feelUniforms({ strip: null, mode: 'idle', progress: 0, x: 0, y: 0 }, viewport)
    expect(u).toMatchObject({ strip: -1, mode: 0, progress: 0, splashT: 0 })
  })

  it('survives a zero-sized viewport', () => {
    const u = feelUniforms({ strip: 1, mode: 'bog', progress: 1, x: 10, y: 10 }, { w: 0, h: 0 })
    expect(u.pos).toEqual([0, 0])
  })
})
