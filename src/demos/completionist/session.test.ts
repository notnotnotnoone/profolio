import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import phrases from './phrases.json'
import type { WordData } from './rank'
import { LINE, PHRASE, selfType } from './script'
import { Session } from './session'
import { tenseFactor, tenseOf } from './tense'
import raw from './words.json'

const make = () => {
  const s = new Session(raw as WordData)
  s.phrases = phrases
  return s
}
const input = (s: Session, text: string) => s.input(text, text.length)
const words = (s: Session) => s.state.rows.map((r) => r.word)

describe('tense', () => {
  it('reads time words and verbs, and gives up when they disagree', () => {
    expect(tenseOf(['yesterday', 'i'])).toBe('past')
    expect(tenseOf(['now', 'i'])).toBe('present')
    expect(tenseOf(['yesterday', 'now'])).toBe('')
    expect(tenseOf(['i', 'have', 'walked'])).toBe('')
    expect(tenseOf([])).toBe('')
  })
  it('lifts forms that fit, and never pushes down a word that is also a noun', () => {
    expect(tenseFactor('wrote', 'past')).toBe(1.15)
    expect(tenseFactor('wrote', 'present')).toBe(0.6)
    expect(tenseFactor('walks', 'past')).toBe(1)
    expect(tenseFactor('wrote', '')).toBe(1)
  })
  it('puts wrote before write after yesterday, and after it now', () => {
    const s = make()
    input(s, 'Yesterday I wr')
    expect(words(s).indexOf('wrote')).toBeLessThan(words(s).indexOf('write'))
    input(s, 'Now I wr')
    expect(words(s).indexOf('write')).toBeLessThan(words(s).indexOf('wrote'))
  })
})

describe('session', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('offers a phrase after a pause, takes one word, then the rest', () => {
    const s = make()
    s.phrases = { 'think they': 'were having a chat' }
    input(s, 'I think they ')
    expect(s.state.status).toBe('0.4s until AI')
    expect(s.state.selected).toBeNull()
    vi.advanceTimersByTime(1000)
    expect(s.state).toMatchObject({ phrase: 'were having a chat', selected: -1, status: '' })
    s.acceptWord()
    expect(s.state).toMatchObject({ text: 'I think they were', phrase: ' having a chat', open: true })
    s.accept()
    expect(s.state).toMatchObject({ text: 'I think they were having a chat', phrase: '', open: false })
  })

  it('drops a phrase that is on its way when typing goes on', () => {
    const s = make()
    s.phrases = { they: 'were late' }
    input(s, 'they ')
    vi.advanceTimersByTime(200)
    input(s, 'they x')
    vi.advanceTimersByTime(2000)
    expect(s.state.phrase).toBe('')
  })

  it('finishes the half-typed word before the phrase goes on', () => {
    const s = make()
    s.phrases = { the: 'end' }
    input(s, 'th')
    s.ask(true)
    vi.advanceTimersByTime(1000)
    s.accept(-1)
    expect(s.state.text).toBe('the end')
  })

  it('learns a new word on its third use', () => {
    const s = make()
    let text = ''
    for (let n = 0; n < 2; n++) {
      for (const c of 'blorp ') input(s, (text += c))
    }
    input(s, text + 'blo')
    expect(words(s)).not.toContain('blorp')
    for (const c of 'blorp ') input(s, (text += c))
    input(s, text + 'blo')
    expect(s.state.rows[0]).toEqual({ word: 'blorp', origin: 'learned' })
  })

  it('arrows wrap through the phrase and the words', () => {
    const s = make()
    input(s, 'th')
    s.offer(' x y')
    s.step(-1)
    expect(s.state.selected).toBe(-1)
    s.step(-1)
    expect(s.state.selected).toBe(s.state.rows.length - 1)
    s.step(1)
    expect(s.state.selected).toBe(-1)
  })

  it.each([5, 2])('types its whole line, saving most of the keys, with room for %i rows', (limit) => {
    const s = make()
    s.limit = limit
    const tenses = new Set<string>()
    for (const wait of selfType(s)) {
      expect(wait).toBeGreaterThan(0)
      tenses.add(s.state.caret.tense)
    }
    expect(s.state.text).toBe(LINE + PHRASE)
    expect(tenses).toEqual(new Set(['', 'past', 'present']))
    expect(s.state.text.length - s.state.presses).toBeGreaterThanOrEqual(limit === 5 ? 100 : 90)
  })
})
