import { describe, expect, it } from 'vitest'
import { level, newStory, POWER_UP, press, startOver, step, wordsFor } from './story'

const run = (s: ReturnType<typeof newStory>, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.05) step(s, 0.05)
}

describe('the Token Suite story', () => {
  it('opens on a full plan and leaves most of it unused', () => {
    const s = newStory()
    expect(wordsFor(s).percent).toBe(100)
    run(s, 5)
    expect(wordsFor(s)).toMatchObject({ percent: 64, status: ['Out of AI for the week', 'Nobody has solved it', 'Never finished'], over: false })
  })

  it('each app uses the same share, in any order', () => {
    for (const i of [0, 1, 2]) {
      const s = newStory()
      press(s, i)
      run(s, POWER_UP + 0.5)
      expect(level(s)).toBeCloseTo(46)
    }
  })

  it('fails twice, checks, then solves', () => {
    const s = newStory()
    press(s, 1)
    const seen: string[] = []
    for (let t = 0; t < POWER_UP + 0.2; t += 0.05) {
      step(s, 0.05)
      const now = wordsFor(s).status[1]
      if (seen[seen.length - 1] !== now) seen.push(now)
    }
    expect(seen).toEqual([
      'Nobody has solved it', 'AI is trying it', 'First try failed', 'Trying again', 'Second try failed',
      'This one is holding', 'Checking every step', 'Solved and checked',
    ])
  })

  it('ends at 10% with everything done, and starts over at 64%', () => {
    const s = newStory()
    for (const i of [0, 1, 2]) press(s, i)
    run(s, POWER_UP + 0.5)
    expect(wordsFor(s)).toMatchObject({ percent: 10, status: ['Back on, using your plan', 'Solved and checked', 'All three finished'], over: true })
    startOver(s)
    expect(wordsFor(s)).toMatchObject({ percent: 64, over: false })
  })
})
