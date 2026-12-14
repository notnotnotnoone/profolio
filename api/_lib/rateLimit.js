// Sliding-window limit: each key (a visitor's IP) gets MAX sorts per WINDOW_MS.
// The store lives in the function instance's memory, so it is best effort: a cold start or another instance
// starts fresh. The OpenRouter spending cap the owner sets is the hard backstop.
export const MAX = 8
export const WINDOW_MS = 10 * 60_000

/**
 * @param {string} key
 * @param {number} now
 * @param {Map<string, number[]>} store
 * @returns {boolean}
 */
export function allow(key, now, store) {
  const recent = (store.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  if (recent.length >= MAX) {
    store.set(key, recent)
    return false
  }
  recent.push(now)
  store.set(key, recent)
  // keep the map from growing without bound on a long-lived instance
  if (store.size > 5000) for (const [k, ts] of store) if (!ts.some((t) => now - t < WINDOW_MS)) store.delete(k)
  return true
}
