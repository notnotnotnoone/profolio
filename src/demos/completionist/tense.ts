// Ported from completionist_engine/tense.py: past or present, read from the sentence's verbs and time words.
import raw from './tense.json'

/** '' when the sentence gives no sign, or gives both. */
export type Tense = '' | 'past' | 'present'

/** P past, S present, s present third person that is also a plural noun (walks, works). */
const FORMS = new Map<string, string>(Object.entries(raw).flatMap(([code, list]) => list.split(' ').map((w): [string, string] => [w, code])))
// A past-looking word after these is a participle (has walked, is closed), not a past tense.
const AUXILIARIES = new Set(['have', 'has', 'had', 'having', 'be', 'been', 'being', 'am', 'is', 'are', "'ve"])
const PAST_TIME = new Set(['yesterday', 'ago', 'earlier', 'previously', 'formerly'])
const PRESENT_TIME = new Set(['today', 'now', 'currently', 'nowadays'])

const FIT = 1.15
const CLASH = 0.6

export function tenseOf(words: readonly string[]): Tense {
  let past = false
  let present = false
  let before = ''
  for (const word of words) {
    const code = FORMS.get(word)
    if (PAST_TIME.has(word) || (code === 'P' && !AUXILIARIES.has(before))) past = true
    else if (PRESENT_TIME.has(word) || code === 'S') present = true
    before = word
  }
  return past === present ? '' : past ? 'past' : 'present'
}

/** Lifts a verb form that fits the sentence a little, and pushes down one that clearly doesn't. */
export function tenseFactor(word: string, tense: Tense): number {
  const code = tense && FORMS.get(word)
  if (!code) return 1
  if ((code === 'P') === (tense === 'past')) return FIT
  return code === 's' ? 1 : CLASH
}
