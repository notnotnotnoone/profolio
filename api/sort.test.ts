import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { allow } from './rateLimit.js'
import handler, { limits } from './sort.js'

const SENTINEL = 'sk-or-test-SENTINEL-1234'
const MIN = 60_000

function fakeRes() {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    payload: undefined as unknown,
    setHeader(k: string, v: string) {
      res.headers[k.toLowerCase()] = v
      return res
    },
    status(code: number) {
      res.statusCode = code
      return res
    },
    json(body: unknown) {
      res.payload = body
      return res
    },
  }
  return res
}

function req(body: unknown, { method = 'POST', ip = '203.0.113.7' } = {}) {
  return { method, body, headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` } }
}

const NOTE = { phrase: 'finish the lab report', subjects: ['MATH', 'SCIENCE', 'ENGLISH', 'CAS'] }
const jevSays = (choice: string) =>
  ({ ok: true, status: 200, json: async () => ({ model: 'typesafe/jev-2', answers: { folder: { choice, confidence: 0.93 } } }) }) as Response

describe('allow (rate limit)', () => {
  it('permits 8 sorts per key and blocks the 9th inside 10 minutes', () => {
    const store = new Map<string, number[]>()
    const t0 = 1_000_000
    for (let i = 0; i < 8; i++) expect(allow('a', t0 + i * 1000, store)).toBe(true)
    expect(allow('a', t0 + 9 * MIN, store)).toBe(false)
    expect(allow('b', t0 + 9 * MIN, store)).toBe(true) // other keys are unaffected
  })

  it('frees a slot once the oldest sort is more than 10 minutes old', () => {
    const store = new Map<string, number[]>()
    const t0 = 1_000_000
    for (let i = 0; i < 8; i++) allow('a', t0 + i * 1000, store)
    expect(allow('a', t0 + 10 * MIN + 1, store)).toBe(true)
    expect(allow('a', t0 + 10 * MIN + 2, store)).toBe(false)
  })
})

describe('api/sort', () => {
  const saved = process.env.OPENROUTER_API_KEY
  beforeEach(() => {
    limits.clear()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    if (saved === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = saved
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('returns 502 without OPENROUTER_API_KEY, never calls out and never echoes env', async () => {
    delete process.env.OPENROUTER_API_KEY
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const res = fakeRes()
    await handler(req(NOTE), res)
    expect(res.statusCode).toBe(502)
    expect(fetch).not.toHaveBeenCalled()
    const text = JSON.stringify(res.payload)
    for (const v of Object.values(process.env)) if (v && v.length > 3) expect(text).not.toContain(v)
    expect(Object.keys(res.payload as object)).toEqual(['error'])
  })

  it('asks Jev for the folder and returns { folder, via: "jev" }', async () => {
    process.env.OPENROUTER_API_KEY = SENTINEL
    const fetch = vi.fn().mockResolvedValue(jevSays('SCIENCE'))
    vi.stubGlobal('fetch', fetch)
    const res = fakeRes()
    await handler(req(NOTE), res)
    expect(res.statusCode).toBe(200)
    expect(res.payload).toEqual({ folder: 'SCIENCE', via: 'jev' })
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('https://openrouter.ai/api/alpha/decisions')
    expect(init.headers.Authorization).toBe(`Bearer ${SENTINEL}`)
    const sent = JSON.parse(init.body)
    expect(sent.model).toBe('~typesafe/jev-latest')
    expect(Object.keys(sent.questions.folder.criteria)).toEqual(NOTE.subjects)
    expect(sent.state).toContain('finish the lab report')
  })

  it('returns 502 when Jev fails, without leaking the key in the body or the log', async () => {
    process.env.OPENROUTER_API_KEY = SENTINEL
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error(`boom ${SENTINEL}`)))
    const res = fakeRes()
    await handler(req(NOTE), res)
    expect(res.statusCode).toBe(502)
    expect(JSON.stringify(res.payload)).not.toContain(SENTINEL)
    for (const call of vi.mocked(console.warn).mock.calls) expect(JSON.stringify(call)).not.toContain(SENTINEL)
  })

  it('returns 502 when Jev picks a folder that is not on the list', async () => {
    process.env.OPENROUTER_API_KEY = SENTINEL
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jevSays('HISTORY')))
    const res = fakeRes()
    await handler(req(NOTE), res)
    expect(res.statusCode).toBe(502)
  })

  it('returns 429 on the 9th sort from the same IP', async () => {
    process.env.OPENROUTER_API_KEY = SENTINEL
    const fetch = vi.fn().mockResolvedValue(jevSays('SCIENCE'))
    vi.stubGlobal('fetch', fetch)
    for (let i = 0; i < 8; i++) {
      const res = fakeRes()
      await handler(req(NOTE), res)
      expect(res.statusCode).toBe(200)
    }
    const res = fakeRes()
    await handler(req(NOTE), res)
    expect(res.statusCode).toBe(429)
    expect(fetch).toHaveBeenCalledTimes(8)
    const other = fakeRes()
    await handler(req(NOTE, { ip: '198.51.100.2' }), other)
    expect(other.statusCode).toBe(200)
  })

  it('rejects non-POST and empty notes', async () => {
    process.env.OPENROUTER_API_KEY = SENTINEL
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jevSays('SCIENCE')))
    const get = fakeRes()
    await handler(req(NOTE, { method: 'GET' }), get)
    expect(get.statusCode).toBe(405)
    const empty = fakeRes()
    await handler(req({ phrase: '   ', subjects: NOTE.subjects }), empty)
    expect(empty.statusCode).toBe(400)
    const asString = fakeRes()
    await handler(req(JSON.stringify(NOTE)), asString) // vercel dev may hand over a raw string body
    expect(asString.statusCode).toBe(200)
  })
})
