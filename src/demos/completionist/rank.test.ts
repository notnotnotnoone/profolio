import { describe, expect, it } from 'vitest'
import { suggest, type WordData } from './rank'
import raw from './words.json'

const data = raw as WordData

describe('suggest', () => {
  it('puts the most common word first for a plain prefix', () => {
    expect(suggest('th', [], data)[0]).toBe('the')
  })

  it('returns [] when nothing matches, and never throws', () => {
    expect(suggest('qzxqzx', [], data)).toEqual([])
    expect(suggest('', [], data)).toEqual([])
    expect(suggest('th', ['nonexistent'], data).length).toBeGreaterThan(0)
  })

  it('never offers the word already typed, and respects the limit', () => {
    const out = suggest('the', [], data, 3)
    expect(out).not.toContain('the')
    expect(out.length).toBeLessThanOrEqual(3)
  })

  it('keeps the typed capitalisation', () => {
    expect(suggest('Th', [], data)[0]).toBe('The')
  })

  it('lets the previous word change the order', () => {
    const alone = suggest('st', [], data)[0]
    const after = suggest('st', ['united'], data)[0]
    expect(after).toBe('states')
    expect(alone).not.toBe(after)
  })
})
