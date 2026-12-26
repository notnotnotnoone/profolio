// Ported from completionist_engine (words.py, counts.py, ngrams.py, fuzzy.py):
// English frequency, re-ranked by bigram context from the previous word and by the sentence's tense.
// Left out on purpose: the personal store's pair counts and fuzzy typo lookup.
import { tenseFactor, type Tense } from './tense'

export type WordData = {
  freq: Record<string, number>
  bigram: Record<string, Record<string, number>>
  /** How often each context word was seen at all (the engine's `Counts.total`). */
  ctxTotal?: Record<string, number>
}

// Same constants as words.py.
const ZIPF_OFFSET = 10
const ZIPF_NORMALISER = 13.0
const MIN_CONTEXT_TOTAL = 5
const CONTEXT_SMOOTHING = 5.0
const NEXT_THRESHOLD = 0.05

type Index = { words: string[]; base: Map<string, number> }
const indexes = new WeakMap<WordData, Index>()

function indexOf(data: WordData): Index {
  let index = indexes.get(data)
  if (!index) {
    // Rank by weight (alphabetical on ties, as the engine does), then Zipf: 1 / ((rank + 10) * 13).
    const words = Object.keys(data.freq).sort()
    const byWeight = [...words].sort((a, b) => data.freq[b] - data.freq[a])
    const base = new Map<string, number>()
    byWeight.forEach((w, rank) => base.set(w, 1 / ((rank + ZIPF_OFFSET) * ZIPF_NORMALISER)))
    index = { words, base }
    indexes.set(data, index)
  }
  return index
}

export function matchCase(word: string, prefix: string): string {
  if (word === 'i' || word.startsWith("i'")) word = 'I' + word.slice(1)
  if (prefix.length > 1 && prefix === prefix.toUpperCase()) return word.toUpperCase()
  if (prefix[0] !== prefix[0].toLowerCase()) return word[0].toUpperCase() + word.slice(1)
  return word
}

export function suggest(prefix: string, prevWords: string[], data: WordData, limit = 5, tense: Tense = ''): string[] {
  if (!prefix) return []
  const key = prefix.toLowerCase()
  const { words, base } = indexOf(data)
  const prev = prevWords.length ? prevWords[prevWords.length - 1].toLowerCase() : ''
  const row = prev ? data.bigram[prev] : undefined
  const total = prev ? (data.ctxTotal?.[prev] ?? 0) : 0
  const usable = row !== undefined && total >= MIN_CONTEXT_TOTAL
  const weight = usable ? total / (total + CONTEXT_SMOOTHING) : 0

  const scored: [number, string][] = []
  for (const word of words) {
    if (!word.startsWith(key) || word === key) continue // never suggest the word already typed
    let p = base.get(word) as number
    if (usable) p = (1 - weight) * p + (weight * (row[word] ?? 0)) / total
    scored.push([p * tenseFactor(word, tense), word])
  }
  scored.sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1))
  return [...new Set(scored.slice(0, limit).map(([, w]) => matchCase(w, prefix)))]
}

/** Likely words to come after `prev`, offered after a space and before any letter; usually none are likely enough. */
export function nextWords(prev: string, data: WordData, limit = 5, tense: Tense = ''): string[] {
  const row = data.bigram[prev]
  const total = data.ctxTotal?.[prev] ?? 0
  if (!row || total < MIN_CONTEXT_TOTAL) return []
  return Object.entries(row)
    .map(([word, count]): [number, string] => [(count / (total + CONTEXT_SMOOTHING)) * tenseFactor(word, tense), word])
    .filter(([p, word]) => p >= NEXT_THRESHOLD && word.length > 1)
    .sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1))
    .slice(0, limit)
    .map(([, word]) => (word.startsWith("i'") ? `I${word.slice(1)}` : word))
}

export const inDictionary = (word: string, data: WordData) => word in data.freq
