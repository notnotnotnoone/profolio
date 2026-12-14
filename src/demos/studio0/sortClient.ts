// Client side of the sort: ask /api/sort (Jev), and on any trouble sort locally without a word about it.
import { localSort } from './localSort'

export const FOLDERS = ['MATH', 'SCIENCE', 'ENGLISH', 'CAS']

/** Short typed notes: Jev's strongest case (studio0's Jev misfiles long rambling speech, not these). */
export const EXAMPLES = ['finish the lab report', 'chapter 4 vocab', 'algebra quiz on friday', 'volunteered 3 hours at the food bank']

export const TIMEOUT_MS = 1500

export type Sorted = { folder: string; via: 'jev' | 'local' }

async function ask(phrase: string, folders: string[], signal: AbortSignal): Promise<Sorted> {
  const r = await fetch('/api/sort', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phrase, subjects: folders }),
    signal,
  })
  if (!r.ok) throw new Error(String(r.status))
  const j = await r.json()
  if (j?.via !== 'jev' || !folders.includes(j?.folder)) throw new Error('bad answer')
  return { folder: j.folder, via: 'jev' }
}

const DEV_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/

/**
 * Boot preloader: wakes the serverless function so the first real sort is not a cold start.
 * Fire and forget: the 405 (GET) and any error are ignored, and the boot never waits on it.
 * Skipped in dev, which has no api.
 */
export function warmSort(hostname: string = location.hostname): Promise<void> {
  if (!DEV_HOST.test(hostname)) fetch('/api/sort', { method: 'GET' }).catch(() => {})
  return Promise.resolve()
}

export async function sortNote(phrase: string, folders: string[]): Promise<Sorted> {
  const local = (): Sorted => ({ folder: localSort(phrase, folders), via: 'local' })
  const ac = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ac.abort()
      reject(new Error('timeout'))
    }, TIMEOUT_MS)
  })
  try {
    return await Promise.race([ask(phrase, folders, ac.signal), timeout])
  } catch {
    return local()
  } finally {
    clearTimeout(timer)
  }
}
