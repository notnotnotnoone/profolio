// STUDIO/0 demo: one short typed note -> the folder it belongs in, picked by Jev.
// Ported from studio0/api/brain.js, the `decide` action only (the `tidy` agent and the Haiku backup are dropped:
// the client falls back to its own keyword sorter instead).
//   POST { phrase, subjects: [NAME..] } -> 200 { folder, via: 'jev' } | 400 | 405 | 429 | 502
// The key lives only in the OPENROUTER_API_KEY env var on Vercel. Never log it, never echo it.
import { allow } from './_lib/rateLimit.js'

export const config = { maxDuration: 10 }

const DECISIONS_URL = 'https://openrouter.ai/api/alpha/decisions'
const MODEL = '~typesafe/jev-latest'
const MAX_SUBJECTS = 6
/** the client gives up at 1500ms, so there is no point waiting longer here */
const JEV_TIMEOUT_MS = 1400

/** per-IP sort timestamps for this instance (exported so tests can reset it) */
/** @type {Map<string, number[]>} */
export const limits = new Map()

/** @typedef {{ method?: string, body?: unknown, headers?: Record<string, string | string[] | undefined> }} Req */
/** @typedef {{ setHeader(name: string, value: string): unknown, status(code: number): { json(body: unknown): unknown } }} Res */

const MAX_PHRASE = 400
const MAX_SUBJECTS_IN = 12

/** a failure with a fixed, loggable code (never built from upstream text) */
class JevError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code)
    this.name = 'JevError'
    this.code = code
  }
}
/** what gets logged: a fixed code or the error's name, never any part of its message */
/** @param {unknown} e */
const why = (e) =>
  e instanceof JevError ? e.code : e instanceof Error ? (e.name === 'AbortError' ? 'timeout' : e.name) : 'unknown'

/**
 * @param {unknown[]} list
 * @returns {string[]}
 */
function cleanSubjects(list) {
  return list
    .slice(0, MAX_SUBJECTS_IN)
    .map((s) => String(s).toUpperCase().replace(/[^A-Z ]/g, '').trim().slice(0, 20))
    .filter(Boolean)
    .slice(0, MAX_SUBJECTS)
}

/** @param {string[]} subjects */
function folderQuestion(subjects) {
  /** @type {Record<string, string>} */
  const criteria = {}
  for (const s of subjects) {
    criteria[s] =
      s === 'CAS'
        ? 'Volunteering, creativity, activity, service hours, clubs'
        : `Schoolwork, tests, deadlines or things to learn for ${s}`
  }
  return { type: 'choice', instructions: 'Which folder does this note belong in?', criteria }
}

/**
 * @param {Req} req
 * @returns {string}
 */
function clientIp(req) {
  const h = req.headers ?? {}
  const fwd = h['x-forwarded-for']
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim()
  const real = h['x-real-ip']
  return first || (Array.isArray(real) ? real[0] : real) || 'unknown'
}

/**
 * @param {string} key
 * @param {string} phrase
 * @param {string[]} subjects
 * @returns {Promise<string>}
 */
async function jev(key, phrase, subjects) {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), JEV_TIMEOUT_MS)
  try {
    const r = await fetch(DECISIONS_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        state: `A student typed a short note into a study app. Folders: ${subjects.join(', ')}. Note: "${phrase}"`,
        questions: { folder: folderQuestion(subjects) },
      }),
      signal: ac.signal,
    })
    if (!r.ok) throw new JevError(`http_${r.status}`)
    const j = await r.json()
    const folder = String(j?.answers?.folder?.choice ?? '').toUpperCase().replace(/_/g, ' ')
    if (!subjects.includes(folder)) throw new JevError('bad_folder')
    return folder
  } finally {
    clearTimeout(timer)
  }
}

/**
 * @param {Req} req
 * @param {Res} res
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })

  let body = req.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      body = {}
    }
  }
  const { phrase, subjects: rawSubjects } = /** @type {{ phrase?: unknown, subjects?: unknown }} */ (body ?? {})
  // cheap shape and size checks first, before any per-item work
  if (typeof phrase !== 'string') return res.status(400).json({ error: 'phrase required' })
  if (phrase.length > MAX_PHRASE) return res.status(400).json({ error: 'phrase too long' })
  if (!phrase.trim()) return res.status(400).json({ error: 'phrase required' })
  if (!Array.isArray(rawSubjects) || rawSubjects.length > MAX_SUBJECTS_IN) return res.status(400).json({ error: 'bad subjects' })

  const key = process.env.OPENROUTER_API_KEY
  if (!key) return res.status(502).json({ error: 'brain offline' })
  if (!allow(clientIp(req), Date.now(), limits)) return res.status(429).json({ error: 'too many sorts' })

  const subjects = cleanSubjects(rawSubjects)
  if (subjects.length < 2) return res.status(400).json({ error: 'subjects required' })
  // one line for the prompt: control characters and runs of whitespace collapse to a single space
  const note = phrase.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200).replace(/"/g, "'")

  try {
    const folder = await jev(key, note, subjects)
    return res.status(200).json({ folder, via: 'jev' })
  } catch (e) {
    console.warn('[sort] jev failed:', why(e))
    return res.status(502).json({ error: 'no decision' })
  }
}
