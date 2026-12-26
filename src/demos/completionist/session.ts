import { inDictionary, matchCase, nextWords, suggest, type WordData } from './rank'
import { tenseOf, type Tense } from './tense'

/** What the writer has around the caret. */
export type Caret = { word: string; start: number; sentence: string[]; tense: Tense; afterSpace: boolean }

export type Row = { word: string; origin: 'local' | 'learned' }

export type State = {
  text: string
  pos: number
  caret: Caret
  rows: Row[]
  /** The row Tab takes: -1 is the phrase, null is none (next words wait for an arrow key). */
  selected: number | null
  phrase: string
  /** The popup's status line while a phrase is on its way. */
  status: string
  open: boolean
  presses: number
  /** The last key the self-typing pressed, shown as a keycap. */
  key: string
  /** Counts text changes made here rather than by the text box, whose caret must then be moved. */
  moves: number
}

export type Phrases = Record<string, string>

const WORD_AT_END = /[A-Za-z][A-Za-z']*$/
const SENTENCE_END = /[.!?\n]/
/** Uses of a new word before it is suggested. */
const LEARN_AFTER = 3
/** The app's own pauses: before it asks for a phrase, and before the new phrase takes the highlight. */
const ASK_AFTER = 350
const WORK_FOR = 300
const LIGHT_AFTER = 150

export function readCaret(text: string, pos: number): Caret {
  const before = text.slice(0, pos)
  const word = WORD_AT_END.exec(before.slice(-100))?.[0] ?? ''
  const start = pos - word.length
  const sentence = (before.slice(0, start).split(SENTENCE_END).pop() ?? '').toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []
  return { word, start, sentence, tense: tenseOf(sentence), afterSpace: !word && /[a-z'] $/i.test(before) }
}

/** The first word of a phrase with the space before it: what Ctrl+Right takes. */
export const firstWord = (phrase: string) => /^\s*\S+/.exec(phrase)?.[0] ?? phrase

/** The popup's behaviour, with no page attached: typing goes in, rows and phrases come out. */
export class Session {
  state: State
  /** Written ahead of time by the trained model; they arrive after the page does. */
  phrases: Phrases = {}
  /** Rows that fit on the page under the caret. */
  limit = 5
  private learned = new Map([['completionist', LEARN_AFTER]])
  private listeners = new Set<() => void>()
  private timers: ReturnType<typeof setTimeout>[] = []

  constructor(private data: WordData) {
    this.state = this.blank()
  }

  private blank(): State {
    return { text: '', pos: 0, caret: readCaret('', 0), rows: [], selected: null, phrase: '', status: '', open: false, presses: 0, key: '', moves: 0 }
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }
  snapshot = () => this.state

  private set(change: Partial<State>) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((fn) => fn())
  }

  /** Drops a phrase that is still on its way. */
  halt() {
    this.timers.forEach(clearTimeout)
    this.timers = []
  }
  private later(ms: number, fn: () => void) {
    this.timers.push(setTimeout(fn, ms))
  }

  suggestions(prefix: string, sentence: string[], tense: Tense, limit = this.limit): Row[] {
    const key = prefix.toLowerCase()
    const known = [...this.learned].filter(([w, n]) => n >= LEARN_AFTER && w !== key && w.startsWith(key)).map(([w]) => w)
    const rows: Row[] = known.map((w) => ({ word: matchCase(w, prefix), origin: 'learned' }))
    return [...rows, ...suggest(prefix, sentence.slice(-1), this.data, limit, tense).map((word): Row => ({ word, origin: 'local' }))].slice(0, limit)
  }

  private read(text: string, pos: number): Partial<State> {
    const caret = readCaret(text, pos)
    const rows = caret.word
      ? this.suggestions(caret.word, caret.sentence, caret.tense)
      : caret.afterSpace
        ? nextWords(caret.sentence[caret.sentence.length - 1] ?? '', this.data, this.limit, caret.tense).map((word): Row => ({ word, origin: 'local' }))
        : []
    return { text, pos, caret, rows, selected: caret.word && rows.length ? 0 : null, phrase: '', status: '', open: rows.length > 0 }
  }

  private learn(text: string, pos: number) {
    const word = /([A-Za-z']+)[ .,!?]$/.exec(text.slice(0, pos))?.[1].toLowerCase()
    if (word && word.length > 2 && !inDictionary(word, this.data)) this.learned.set(word, (this.learned.get(word) ?? 0) + 1)
  }

  /** The text box changed by hand. */
  input(text: string, pos: number) {
    this.halt()
    if (text.length > this.state.text.length) this.learn(text, pos)
    this.set(this.read(text, pos))
    this.ask()
  }

  /** The caret moved without typing. */
  moveCaret(pos: number) {
    if (pos === this.state.pos) return
    this.halt()
    this.set({ ...this.read(this.state.text, pos), open: false })
  }

  press(key = '') {
    this.set({ presses: this.state.presses + 1, key })
  }

  /** One letter from the self-typing. */
  type(char: string) {
    const text = this.state.text + char
    this.set(this.read(text, text.length))
  }

  step(by: 1 | -1) {
    const { rows, phrase, selected } = this.state
    const low = phrase ? -1 : 0
    const count = rows.length - low
    if (!count) return
    const at = selected === null ? (by > 0 ? -1 : 0) : selected - low
    this.set({ selected: ((at + by + count) % count) + low })
  }

  private put(insert: string, from: number): { text: string; pos: number } {
    const { text, pos } = this.state
    return { text: text.slice(0, from) + insert + text.slice(pos), pos: from + insert.length }
  }

  /** Takes a row (or the phrase) and stays closed until the next key. */
  accept(row = this.state.selected) {
    if (row === null) return
    this.halt()
    const { caret, pos, phrase, rows, moves } = this.state
    const next = row === -1 ? this.put(phrase, pos) : this.put(rows[row].word, caret.start)
    this.set({ ...this.read(next.text, next.pos), rows: [], open: false, moves: moves + 1 })
  }

  /** Takes only the phrase's next word; the rest stays offered. */
  acceptWord() {
    const { phrase, pos, moves } = this.state
    if (!phrase) return
    this.halt()
    const word = firstWord(phrase)
    const rest = phrase.slice(word.length)
    const next = this.put(word, pos)
    this.set({ ...this.read(next.text, next.pos), rows: [], phrase: rest, selected: rest ? -1 : null, open: rest !== '', moves: moves + 1 })
  }

  close() {
    this.halt()
    this.set({ open: false, phrase: '', status: '' })
  }

  clear() {
    this.halt()
    this.set({ ...this.blank(), moves: this.state.moves + 1 })
  }

  /** The phrase for the words before the caret, finishing the top suggestion if a word is half typed. */
  private phraseHere(): string {
    const { caret, rows } = this.state
    const { word, sentence, afterSpace } = caret
    const after = (a: string | undefined, b: string) => this.phrases[`${a} ${b}`] ?? this.phrases[b]
    const last = sentence[sentence.length - 1]
    if (!word) return afterSpace && last ? after(sentence[sentence.length - 2], last) ?? '' : ''
    const typed = word.toLowerCase()
    const own = inDictionary(typed, this.data) ? after(last, typed) : undefined
    if (own) return ` ${own}`
    if (!rows.length) return ''
    const rest = after(last, rows[0].word.toLowerCase())
    return rest ? `${rows[0].word.slice(word.length)} ${rest}` : ''
  }

  /** Counts down as the app does, then shows the phrase. `now` is Ctrl+Space: no pause first. */
  ask(now = false) {
    this.halt()
    const phrase = this.phraseHere()
    if (!phrase) return
    const wait = now ? 0 : ASK_AFTER
    const tick = (t: number) => {
      if (t >= wait + WORK_FOR) return this.offer(phrase)
      const status = t < wait ? `${(Math.ceil((wait - t) / 100) / 10).toFixed(1)}s until AI` : `Working · ${((t - wait) / 1000).toFixed(1)}s`
      this.set({ status, open: true })
      this.later(100, () => tick(t + 100))
    }
    tick(0)
  }

  status(status: string) {
    this.set({ status, open: true })
  }

  /** Shows a phrase; it takes the highlight a moment later unless an arrow key has moved it. */
  offer(phrase: string) {
    this.set({ status: '', phrase, open: true })
    this.later(LIGHT_AFTER, () => {
      if (this.state.phrase && (this.state.selected ?? 0) < 1) this.set({ selected: -1 })
    })
  }
}
