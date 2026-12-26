import { describe, expect, it } from 'vitest'
import { DIGIT_COLUMNS, digitRows } from './digits'
import type { Recording } from './types'

const event = (provider: string, ms: number, outcome: 'ok' | 'fail' = 'ok') => ({ t: 0, model: 'm', provider, ms, outcome })
const rec: Recording = {
  recordedAt: '',
  providers: ['a', 'b'],
  events: [...Array.from({ length: 6 }, (_, i) => event('a', 101 + i)), event('b', 999, 'fail')],
}
const word = (row: Uint8Array, w: number) =>
  Array.from(row.slice(w * 5, w * 5 + 5), (v) => (v === 200 ? ' ' : String(v / 20))).join('')

describe('digitRows', () => {
  it("writes a provider's successful response times, one per 5-cell slot", () => {
    const data = digitRows(rec, ['a', 'b'])
    expect(data).toHaveLength(DIGIT_COLUMNS * 2)
    expect(word(data.slice(0, DIGIT_COLUMNS), 0)).toBe('101  ')
    expect(word(data.slice(0, DIGIT_COLUMNS), 6)).toBe('101  ')
  })

  it('draws a provider with no successful answers from the pooled times, never the failed one', () => {
    const data = digitRows(rec, ['a', 'b'])
    expect(data.slice(DIGIT_COLUMNS)).toEqual(data.slice(0, DIGIT_COLUMNS))
  })
})
