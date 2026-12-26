import { describe, expect, it } from 'vitest'
import { action, advance, failure, nameState, press, START, wipe, type Timeline } from './beats'

const run = (tl: Timeline, ms: number) => advance(tl, ms)
const cut = run(START, 3000)
const fixed = press(run(cut, 1300))

describe('beat progression', () => {
  it('leaves beat 0 by itself after 3 seconds', () => {
    expect(run(START, 2999).beat).toBe(0)
    expect(cut).toEqual({ beat: 1, from: 0, ms: 0 })
  })

  it('waits on beat 1 however long it is left', () => {
    expect(run(cut, 600_000).beat).toBe(1)
  })

  it('offers "add" 1.3s into beat 1 and only then listens', () => {
    expect(action(run(cut, 1299))).toBeNull()
    expect(press(run(cut, 1299)).beat).toBe(1)
    expect(action(run(cut, 1300))).toBe('add')
    expect(fixed).toEqual({ beat: 2, from: 1, ms: 0 })
  })

  it('offers "replay" 5s into beat 2, back to beat 0', () => {
    expect(action(run(fixed, 4999))).toBeNull()
    expect(action(run(fixed, 5000))).toBe('replay')
    expect(press(run(fixed, 5000))).toEqual({ beat: 0, from: 2, ms: 0 })
  })
})

describe('failures', () => {
  const at = (ms: number) => failure(run(fixed, ms))

  it('happen only in beat 2, first after 2.8s', () => {
    expect(failure(run(cut, 60_000))).toBeNull()
    expect(at(2799)).toBeNull()
    expect(at(2800)).toMatchObject({ provider: 3, down: true, share: 1, red: 0 })
  })

  it('go mistral, googleai, llm7 and round again', () => {
    expect([0, 1, 2, 3].map((k) => at(2800 + k * 7000 + 100)!.provider)).toEqual([3, 0, 2, 3])
  })

  it('turn red, give up their share, then come back', () => {
    expect(at(2800 + 300)).toMatchObject({ red: 1, share: 1, down: true })
    expect(at(2800 + 2500)).toMatchObject({ red: 1, share: 0, down: true })
    expect(at(2800 + 4100)).toMatchObject({ red: 0, down: false })
    expect(at(2800 + 5150)!.share).toBe(1)
    expect(at(2800 + 5300)).toBeNull()
  })

  it('start again with mistral after a replay', () => {
    const replayed = press(run(fixed, 20_000))
    const again = press(run(run(replayed, 3000), 1300))
    expect(failure(run(again, 2900))!.provider).toBe(3)
  })
})

describe('names', () => {
  it('only groq answers before flexrouter, and it goes down with the cut-off', () => {
    expect([0, 1, 2, 3].map((i) => nameState(0, i, null))).toEqual(['off', 'on', 'off', 'off'])
    expect([0, 1, 2, 3].map((i) => nameState(1, i, null))).toEqual(['off', 'down', 'off', 'off'])
    expect([0, 1, 2, 3].map((i) => nameState(2, i, 3))).toEqual(['on', 'on', 'on', 'down'])
  })
})

describe('the front', () => {
  it('sweeps right to left on the cut-off and left to right on the fix', () => {
    expect(wipe(START, -0.6).position).toBe(2)
    expect(wipe(cut, -0.6)).toEqual({ position: 1.12, dir: -1, kick: 1 })
    expect(wipe(run(cut, 10_000), -0.6).position).toBeCloseTo(-0.8)
    expect(wipe(fixed, -0.6)).toEqual({ position: -0.6, dir: 1, kick: 0 })
    expect(wipe(run(fixed, 10_000), -0.6).position).toBe(1.3)
  })
})
