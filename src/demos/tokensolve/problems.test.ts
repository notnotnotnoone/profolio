import { describe, expect, it } from 'vitest'
import { chances, PROBLEMS, REAL, runsOut, SHARES } from './problems'

describe('TokenSolve’s problems', () => {
  it('the odds add up, and more budget never makes them worse', () => {
    for (const p of PROBLEMS) {
      let last = 0
      for (const [share] of SHARES) {
        const [solved, more, never] = chances(p, share)
        expect(solved + more + never).toBe(100)
        expect(Math.min(solved, more, never)).toBeGreaterThan(0)
        expect(solved).toBeGreaterThanOrEqual(last)
        last = solved
      }
    }
  })

  it('a small budget runs out early, a middling one a brick short, all of it lasts', () => {
    expect(SHARES.map(([share]) => runsOut(share, false))).toEqual([1, 3, null])
  })

  it('only one of them claims to have really happened', () => {
    expect(PROBLEMS.filter((p) => p.ends === 'solved' && p.real)).toEqual([REAL])
  })
})
