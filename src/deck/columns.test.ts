import { describe, expect, it } from 'vitest'
import type { DeckState, PanelIndex } from './deckState'
import { atRest, columnSpan, leanFor, openRect, restingRow, seamGoals, stepRow, stripSize, throwRow, type Row } from './columns'

const W = 1440
const S = stripSize(W, false)
const open = (n: PanelIndex): DeckState => ({ phase: 'open', open: n })
const boot: DeckState = { phase: 'boot', open: 1 }
const run = (r: Row, s: number, each?: (r: Row) => void) => {
  for (let t = 0; t < s; t += 1 / 60) {
    stepRow(r, 1 / 60)
    each?.(r)
  }
}
const spans = (r: Row) => ([0, 1, 2, 3, 4] as const).map((i) => columnSpan(r, i)[1])

describe('columns', () => {
  it('comes to rest exactly where the stylesheet puts the columns', () => {
    for (const from of [boot, open(0), open(1), open(2), open(3), open(4)])
      for (const to of [boot, open(0), open(1), open(2), open(3), open(4)]) {
        const r = restingRow(from, W, S)
        throwRow(r, to)
        run(r, 2.5)
        expect(atRest(r)).toBe(true)
        seamGoals(to, W, S).forEach((g, k) => expect(Math.abs(r.x[k] - g)).toBeLessThan(0.3))
      }
    expect(openRect(2, W, S)).toEqual([2 * S, W - 2 * S])
  })

  it('winds up first: the pressed strip narrows before it surges, and it is most of the way in 350ms', () => {
    const r = restingRow(open(1), W, S)
    throwRow(r, open(2))
    run(r, 0.05)
    expect(columnSpan(r, 2)[1]).toBeLessThan(S)
    run(r, 0.3)
    expect(columnSpan(r, 2)[1]).toBeGreaterThan(0.75 * (W - 4 * S))
  })

  it('squeezes the strips it runs into, never to nothing and never out of order', () => {
    const r = restingRow(open(1), W, S)
    throwRow(r, open(2))
    let least = Infinity
    run(r, 1.5, () => {
      const w = spans(r)
      expect(Math.min(...w)).toBeGreaterThan(S * 0.35)
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(W)
      least = Math.min(least, w[1])
    })
    expect(least).toBeLessThan(S * 0.97)
  })

  it('takes a new target mid-flight without a jump in place or speed', () => {
    const r = restingRow(open(1), W, S)
    throwRow(r, open(2))
    run(r, 0.18)
    const x = [...r.x]
    const v = [...r.v]
    throwRow(r, open(3))
    expect(r.x).toEqual(x)
    expect(r.v).toEqual(v)
    expect(r.wind).toBe(0)
    throwRow(r, open(0))
    run(r, 2.5)
    expect(atRest(r)).toBe(true)
  })

  it('does not depend on the frame rate', () => {
    const at = (fps: number) => {
      const r = restingRow(open(1), W, S)
      throwRow(r, open(3))
      for (let i = 0; i < fps * 0.3; i++) stepRow(r, 1 / fps)
      return r.x[1]
    }
    expect(Math.abs(at(30) - at(120))).toBeLessThan(12)
  })

  it('leans toward the pointer only when open, most on the nearest strip', () => {
    const r = restingRow(open(1), W, S)
    expect(leanFor(boot, r, 700, null, null)).toEqual([0, 0, 0, 0])
    expect(leanFor(open(1), r, null, null, null).every((l) => Math.abs(l) === 0)).toBe(true)
    // Over the middle of strip 3: it swells most, strip 4 a little, and the panel gives up the room.
    const [a, b, c, d] = leanFor(open(1), r, W - S * 1.5, null, null)
    expect(a).toBeCloseTo(0)
    expect(b).toBeLessThan(0)
    const two = d - c
    const three = -d
    expect(three).toBeGreaterThan(0)
    expect(two).toBeGreaterThan(three)
    // Pressed, it gives instead.
    const [, , pc, pd] = leanFor(open(1), r, W - S * 1.5, 3, null)
    expect(pd - pc).toBeLessThan(0)
  })
})
