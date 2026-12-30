import { describe, expect, it } from 'vitest'
import { clockAt, CREW, ideas, LANES, LEFT, leftAt, MORNING, ORDERS, REST, WILD, workTime } from './nights'

describe('a night of TokenBuild', () => {
  it('uses exactly what was ordered, and nothing while everyone rests', () => {
    for (const { cost } of Object.values(ORDERS)) {
      expect(cost).toBeLessThanOrEqual(LEFT)
      expect(leftAt(0, cost)).toBe(LEFT)
      expect(leftAt(REST[0], cost)).toBe(leftAt(REST[1], cost))
      expect(leftAt(MORNING, cost)).toBeCloseTo(LEFT - cost)
    }
  })

  it('runs from 11 pm to 7 am', () => {
    expect(clockAt(0)).toEqual(['11:00', 'pm'])
    expect(clockAt(75)).toEqual(['12:15', 'am'])
    expect(clockAt(MORNING)).toEqual(['7:00', 'am'])
    expect(workTime(40)).toBe('9 h 4 min')
  })

  it('keeps four ideas out of twelve', () => {
    const all = ideas(ORDERS.nuts)
    expect(all).toHaveLength(12)
    expect(all.filter((i) => i.good)).toHaveLength(4)
  })

  it('every wild page names its trade-off, and so does everything that isn’t safe', () => {
    for (const p of ORDERS.nuts.pages) expect(WILD[p]?.tradeoff).toMatch(/^Trade-off/)
    for (const p of CREW) expect(!!p.lost).toBe(!p.safe)
    expect(LANES).toHaveLength(CREW.length + 1)
  })
})
