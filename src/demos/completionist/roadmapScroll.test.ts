import { describe, expect, it } from 'vitest'
import { consumeWheel } from './roadmapScroll'

describe('consumeWheel', () => {
  it('moves and consumes in the middle (deltaY + deltaX)', () => {
    expect(consumeWheel(100, 500, 10, 30)).toEqual({ pos: 140, consumed: true })
    expect(consumeWheel(100, 500, 0, -40)).toEqual({ pos: 60, consumed: true })
  })
  it('clamps but still consumes when a push overshoots an end', () => {
    expect(consumeWheel(490, 500, 0, 50)).toEqual({ pos: 500, consumed: true })
    expect(consumeWheel(10, 500, 0, -50)).toEqual({ pos: 0, consumed: true })
  })
  it('does not consume at max when pushing forward', () => {
    expect(consumeWheel(500, 500, 0, 40)).toEqual({ pos: 500, consumed: false })
  })
  it('does not consume at 0 when pushing back', () => {
    expect(consumeWheel(0, 500, 0, -40)).toEqual({ pos: 0, consumed: false })
  })
  it('consumes at an end when pushing back into the road', () => {
    expect(consumeWheel(500, 500, 0, -40).consumed).toBe(true)
    expect(consumeWheel(0, 500, 0, 40).consumed).toBe(true)
  })
})
