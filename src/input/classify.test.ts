import { describe, it, expect } from 'vitest'
import { classifyEntry, wheelPush, type Sample } from './classify'
import { WHEEL_BREAK } from './constants'

// Strip occupies x 250..400 over the full height.
const strip = { left: 250, right: 400, top: 0, bottom: 900 }

/** Samples every 10ms along y=100 from x0 at `speed` px/ms until x reaches x1. */
function sweep(x0: number, x1: number, speed: number, t0 = 0): Sample[] {
  const out: Sample[] = []
  for (let t = t0, x = x0; x <= x1; t += 10, x += speed * 10) out.push({ x, y: 100, t })
  return out
}

describe('classifyEntry', () => {
  it('a fast sweep (2px/ms) that ends stopped inside the strip is a fling', () => {
    const s = sweep(0, 300, 2) // ends at x=300, t=150
    s.push({ x: 300, y: 100, t: 280 }) // held still for 130ms
    expect(classifyEntry(s, strip, true)).toBe('fling')
  })

  it('the same sweep exiting past the far edge is a pass', () => {
    const s = sweep(0, 450, 2)
    s.push({ x: 450, y: 100, t: 355 })
    expect(classifyEntry(s, strip, false)).toBe('pass')
    // even if the caller claims inside, a last point outside the rect is a pass
    expect(classifyEntry(s, strip, true)).toBe('pass')
  })

  it('a fast sweep still moving inside the strip is not yet a fling', () => {
    const s = sweep(0, 300, 2)
    expect(classifyEntry(s, strip, true)).toBe('pass')
  })

  it('a slow 0.3px/ms entry is a drift', () => {
    const s = sweep(240, 260, 0.3)
    expect(classifyEntry(s, strip, true)).toBe('drift')
  })

  it('a fling whose peak is older than the lookback becomes a drift', () => {
    const s = sweep(0, 300, 2)
    s.push({ x: 300, y: 100, t: 400 })
    expect(classifyEntry(s, strip, true)).toBe('drift')
  })
})

describe('wheelPush', () => {
  it('accumulates deltaX and breaks at WHEEL_BREAK', () => {
    expect(WHEEL_BREAK).toBe(220)
    let r = wheelPush(0, 100)
    expect(r).toEqual({ acc: 100, broke: false })
    r = wheelPush(r.acc, 119)
    expect(r).toEqual({ acc: 219, broke: false })
    r = wheelPush(r.acc, 1)
    expect(r).toEqual({ acc: 220, broke: true })
  })

  it('breaks in the negative direction too', () => {
    expect(wheelPush(-200, -30)).toEqual({ acc: -230, broke: true })
  })
})
