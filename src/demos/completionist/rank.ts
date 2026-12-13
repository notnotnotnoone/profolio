// Ported from completionist_engine (words.py, counts.py, ngrams.py, fuzzy.py):
// English frequency, re-ranked by bigram context from the previous word.
// Left out on purpose: learning, personal store, phrases (AI), tense, fuzzy typo lookup.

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

function matchCase(word: string, prefix: string): string {
  if (word === 'i' || word.startsWith("i'")) word = 'I' + word.slice(1)
  if (prefix.length > 1 && prefix === prefix.toUpperCase()) return word.toUpperCase()
  if (prefix[0] !== prefix[0].toLowerCase()) return word[0].toUpperCase() + word.slice(1)
  return word
}

export function suggest(prefix: string, prevWords: string[], data: WordData, limit = 5): string[] {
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
    scored.push([p, word])
  }
  scored.sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1))
  return [...new Set(scored.slice(0, limit).map(([, w]) => matchCase(w, prefix)))]
}
