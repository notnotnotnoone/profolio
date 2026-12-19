import { describe, expect, it } from 'vitest'
import type { DeckState } from './deckState'
import {
  arcControl,
  canAnimate,
  peelDir,
  quadPoint,
  scaleBetween,
  UNFOLD_MS,
  PEEL_MS,
} from './unfold'

describe('unfold arc', () => {
  it('bows toward the top whichever way the name travels', () => {
    const rightToLeft = arcControl({ x: 1368, y: 740 }, { x: 537, y: 84 }, 0.16, 'up')
    expect(rightToLeft.y).toBeLessThan((740 + 84) / 2)
    const leftToRight = arcControl({ x: 72, y: 740 }, { x: 207, y: 79 }, 0.16, 'up')
    expect(leftToRight.y).toBeLessThan((740 + 79) / 2)
  })

  it('bows outward toward the destination side for the fold back to the strip', () => {
    const c = arcControl({ x: 537, y: 84 }, { x: 1368, y: 740 }, 0.14, 'out')
    expect(c.x).toBeGreaterThan((537 + 1368) / 2)
    expect(c.y).toBeLessThan((84 + 740) / 2)
    const left = arcControl({ x: 537, y: 84 }, { x: 240, y: 740 }, 0.14, 'out')
    expect(left.x).toBeLessThan((537 + 240) / 2)
    expect(left.y).toBeLessThan((84 + 740) / 2)
  })

  it('hits its endpoints and passes through the quadratic midpoint', () => {
    const s = { x: 0, y: 0 }
    const c = { x: 10, y: 20 }
    const t = { x: 30, y: 0 }
    expect(quadPoint(s, c, t, 0)).toEqual(s)
    expect(quadPoint(s, c, t, 1)).toEqual(t)
    expect(quadPoint(s, c, t, 0.5)).toEqual({ x: 12.5, y: 10 })
  })
})

describe('unfold direction', () => {
  const open = (n: 0 | 1 | 2 | 3): DeckState => ({ phase: 'open', open: n })
  const boot: DeckState = { phase: 'boot', open: 1 }

  it('peels along the column edge that sweeps across the old panel', () => {
    expect(peelDir(open(0), open(1))).toBe('left')
    expect(peelDir(open(1), open(0))).toBe('right')
    expect(peelDir(open(1), open(2))).toBe('left')
    expect(peelDir(open(2), open(1))).toBe('right')
    expect(peelDir(open(0), open(2))).toBe('left')
    expect(peelDir(open(2), open(0))).toBe('right')
    expect(peelDir(open(2), open(3))).toBe('left')
    expect(peelDir(open(3), open(0))).toBe('right')
  })

  it('opens the centre panel from both edges when boot finishes', () => {
    expect(peelDir(boot, open(1))).toBe('both')
  })
})

describe('unfold numbers', () => {
  it('scales strip lettering to the header lettering and back', () => {
    expect(scaleBetween(25.6, 22.4)).toBeCloseTo(25.6 / 22.4)
    expect(scaleBetween(22.4, 22.4)).toBe(1)
    expect(scaleBetween(22.4, 0)).toBe(1)
  })

  it('keeps the peel slightly longer than the width slide, and agrees with WAAPI availability', () => {
    expect(PEEL_MS).toBeGreaterThan(UNFOLD_MS)
    expect(canAnimate()).toBe(typeof Element.prototype.animate === 'function')
  })
})
