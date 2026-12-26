import type { Recording } from './types'

/** One row per provider: 48 response times of up to 4 digits, each in a 5-cell slot. */
export const DIGIT_COLUMNS = 240
const WORDS = DIGIT_COLUMNS / 5
/** The shader reads bytes as digit * 20; this one is a blank cell. */
const BLANK = 200
/** A provider with fewer successful answers than this is drawn from everyone's. */
const ENOUGH = 6

export function digitRows(rec: Recording, providers: string[]): Uint8Array {
  const ok = rec.events.filter((e) => e.outcome !== 'fail')
  const pooled = ok.map((e) => e.ms)
  const data = new Uint8Array(DIGIT_COLUMNS * providers.length).fill(BLANK)
  providers.forEach((id, row) => {
    const own = ok.filter((e) => e.provider === id).map((e) => e.ms)
    const times = own.length >= ENOUGH ? own : pooled
    for (let w = 0; w < WORDS; w++) {
      const text = String(times[w % times.length]).slice(0, 4)
      for (let j = 0; j < text.length; j++) data[row * DIGIT_COLUMNS + w * 5 + j] = Number(text[j]) * 20
    }
  })
  return data
}
