import { describe, expect, it } from 'vitest'
import { apportion, DEFAULT_LIMITS, MAX_LIMIT, noLimits, planWeek, planWeeks, PLANS, squadWeeks, tally, WEEKS, yearOf } from './data'

const full = DEFAULT_LIMITS.map((row, r) => row.map((_, k) => (k === r ? 0 : MAX_LIMIT)))
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0)

describe('the example year', () => {
  it.each([
    ['unshared', noLimits()],
    ['shared', DEFAULT_LIMITS],
    ['every limit at most', full],
  ])('adds up when %s', (_, limits) => {
    const t = tally(yearOf(limits))
    expect(sum(squadWeeks(t))).toBe(PLANS * WEEKS)
    for (let r = 0; r < PLANS; r++) expect(sum(planWeeks(t, r))).toBe(WEEKS)
  })

  it('never fills a week past its plan, or a friend past their limit', () => {
    for (const limits of [DEFAULT_LIMITS, full])
      for (let r = 0; r < PLANS; r++)
        for (let i = 0; i < WEEKS; i++) {
          const used = planWeek(r, i, limits)
          expect(sum(used)).toBeLessThanOrEqual(1)
          used.forEach((v, k) => {
            expect(v).toBeGreaterThanOrEqual(0)
            if (k !== r) expect(v).toBeLessThanOrEqual(limits[r][k])
          })
        }
  })

  it('has nobody else in an unshared plan, and deletes less once shared', () => {
    const before = tally(yearOf(noLimits()))
    before.used.forEach((row, r) => row.forEach((v, k) => k !== r && expect(v).toBe(0)))
    const after = squadWeeks(tally(yearOf(DEFAULT_LIMITS)))
    expect(after[PLANS]).toBeLessThan(squadWeeks(before)[PLANS] / 2)
  })

  it('rounds to an exact total', () => {
    expect(apportion([1.4, 1.4, 1.2], 4)).toEqual([2, 1, 1])
    expect(sum(apportion([0.2, 0.2, 51.6], 52))).toBe(52)
  })
})
