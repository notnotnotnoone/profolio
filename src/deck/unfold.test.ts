import { describe, expect, it } from 'vitest'
import { arcControl, quadPoint, scaleBetween } from './names'
import { canAnimate, spring, springAt } from './unfold'

describe('name arc', () => {
  it('bows toward the top whichever way the name travels', () => {
    const rightToLeft = arcControl({ x: 1368, y: 740 }, { x: 537, y: 84 }, 0.16)
    expect(rightToLeft.y).toBeLessThan((740 + 84) / 2)
    const leftToRight = arcControl({ x: 72, y: 740 }, { x: 207, y: 79 }, 0.16)
    expect(leftToRight.y).toBeLessThan((740 + 79) / 2)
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

describe('unfold numbers', () => {
  it('scales strip lettering to the header lettering and back', () => {
    expect(scaleBetween(25.6, 22.4)).toBeCloseTo(25.6 / 22.4)
    expect(scaleBetween(22.4, 22.4)).toBe(1)
    expect(scaleBetween(22.4, 0)).toBe(1)
  })

  it('agrees with WAAPI availability', () => {
    expect(canAnimate()).toBe(typeof Element.prototype.animate === 'function')
  })

  it('springs start still at 0, overshoot when loose, and end exactly home', () => {
    expect(springAt(0, 12, 0.5)).toBeCloseTo(0)
    const { easing, duration } = spring(12, 0.5)
    const stops = easing.slice(7, -1).split(',').map(Number)
    expect(stops[0]).toBe(0)
    expect(Math.max(...stops)).toBeGreaterThan(1.1)
    expect(stops[stops.length - 1]).toBe(1)
    expect(Math.abs(stops[stops.length - 2] - 1)).toBeLessThan(0.01)
    expect(duration).toBeLessThan(1000)
  })
})
