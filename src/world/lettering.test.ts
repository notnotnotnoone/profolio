import { describe, expect, it } from 'vitest'
import { ARCHIVE } from '../data/projects'
import { glyph, letterBoxes, WALL_ROWS, WORDS, type Letter } from './glyphs'
import { fieldFromCoverage } from './sdf'
import { lookOf } from './worlds'

describe('lettering', () => {
  it('spells the handle, one word per flagship', () => {
    expect(WORDS.map((w) => w.join(''))).toEqual(['not', 'not', 'not', 'no', 'one'])
    expect(WALL_ROWS.map((row) => row.flatMap((i) => WORDS[i]).join(''))).toEqual(['not', 'not', 'not', 'noone'])
    expect(WALL_ROWS.flat()).toEqual(WORDS.map((_, i) => i))
  })

  it.each(['n', 'o', 't', 'e'] as Letter[])('%s fills its box and never leaves it, at any proportions', (ch) => {
    for (const [w, h] of [[470, 190], [120, 170], [280, 190]]) {
      const g = glyph(ch, w, h)
      const xs = g.outer.map((c) => c[0])
      const ys = g.outer.map((c) => c[1])
      expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([0, w, 0, h])
      for (const [x, y, r] of [...g.outer, ...g.holes.flat()]) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(w)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(h)
        expect(r).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('spreads a word across its whole band', () => {
    const b = letterBoxes(5, 1000, 200)
    expect(b[0].x).toBe(0)
    expect(b[4].x + b[4].w).toBeCloseTo(1000)
  })
})

describe('distance field', () => {
  it('is positive inside, negative outside, and knows how far the widest gap is', () => {
    // 9 x 1: ink, then a five-pixel slit, then ink.
    const f = fieldFromCoverage([255, 255, 0, 0, 0, 0, 0, 255, 255], 9, 1, 2)
    expect(f.data[1]).toBeGreaterThan(0)
    expect(f.data[4]).toBeCloseTo(-6)
    expect(f.max).toBeCloseTo(6)
  })
})

describe('archive colours', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
  it.each(ARCHIVE.map((p) => p.id))('%s has its own look, readable at body size', (id) => {
    const l = lookOf(id)
    expect(l.flood).not.toBe('#f6f3ec')
    expect(ratio(l.flood, l.ink)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(l.flood, l.accent)).toBeGreaterThanOrEqual(4.5)
  })
})
