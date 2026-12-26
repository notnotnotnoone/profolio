import type { Session } from './session'
import { tenseOf } from './tense'

/** What the demo types to itself. The phrase is what the trained model wrote after exactly these words. */
export const LINE = 'Yesterday I discovered Completionist. Now it automatically finishes professional documents'
export const PHRASE = ' for me, and even suggests the best words to use in a sentence!'

/** The cheapest way to a word through the real list: letters to type, then arrow presses. */
export function shortcut(session: Session, word: string, sentence: string[]): { letters: number; downs: number } | null {
  let best = null as { letters: number; downs: number } | null
  let cost = word.length
  for (let letters = 1; letters < word.length; letters++) {
    const downs = session.suggestions(word.slice(0, letters), sentence, tenseOf(sentence)).findIndex((r) => r.word === word)
    if (downs >= 0 && letters + downs + 1 < cost) {
      best = { letters, downs }
      cost = letters + downs + 1
    }
  }
  return best
}

/** Drives a session as someone who knows the app would. Each value is how long to wait, in ms. */
export function* selfType(session: Session): Generator<number> {
  const press = (key: string) => session.press(key)
  const type = (char: string) => {
    press(char === ' ' ? 'Space' : char)
    session.type(char)
  }
  session.clear()
  yield 500
  const tokens = LINE.split(' ')
  let sentence: string[] = []
  for (const [i, token] of tokens.entries()) {
    const word = token.replace(/\W+$/, '')
    const quick = shortcut(session, word, sentence)
    for (const char of word.slice(0, quick?.letters ?? word.length)) {
      type(char)
      yield 62
    }
    if (quick) {
      yield 170
      for (let n = 0; n < quick.downs; n++) {
        press('↓')
        session.step(1)
        yield 62
      }
      yield 110
      press('Tab')
      session.accept()
      yield 150
    }
    for (const char of token.slice(word.length)) {
      type(char)
      yield 60
    }
    sentence = token === word ? [...sentence, word.toLowerCase()] : []
    if (i < tokens.length - 1) {
      type(' ')
      yield 55
    }
  }
  for (const status of ['0.3s until AI', '0.2s until AI', '0.1s until AI', 'Working · 0.0s', 'Working · 0.1s', 'Working · 0.2s']) {
    session.status(status)
    yield 100
  }
  session.offer(PHRASE)
  yield 1300
  for (let n = 0; n < 2; n++) {
    press('Ctrl →')
    session.acceptWord()
    yield 520
  }
  yield 400
  press('Tab')
  session.accept()
  yield 5600
}
