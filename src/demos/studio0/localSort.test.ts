import { afterEach, describe, expect, it, vi } from 'vitest'
import { localSort } from './localSort'
import { EXAMPLES, FOLDERS, sortNote } from './sortClient'

const THREE = ['MATH', 'ENGLISH', 'SCIENCE']

describe('localSort', () => {
  it('sorts by keyword', () => {
    expect(localSort('chapter 4 vocab', THREE)).toBe('ENGLISH')
    expect(localSort('finish the lab report', THREE)).toBe('SCIENCE')
    expect(localSort('algebra quiz on friday', THREE)).toBe('MATH')
    expect(localSort('volunteered 3 hours at the food bank', [...THREE, 'CAS'])).toBe('CAS')
  })

  it('only answers with folders it was given', () => {
    expect(localSort('volunteered 3 hours at the food bank', THREE)).toBe('MATH')
    expect(localSort('photosynthesis notes', ['ENGLISH', 'MATH'])).toBe('ENGLISH')
  })

  it('defaults to the first folder and never throws', () => {
    expect(localSort('hmm', THREE)).toBe('MATH')
    expect(localSort('', THREE)).toBe('MATH')
    expect(localSort(undefined as unknown as string, THREE)).toBe('MATH')
    expect(localSort('lab', [])).toBe('')
  })

  it('every example note sorts cleanly offline too', () => {
    const want = ['SCIENCE', 'ENGLISH', 'MATH', 'CAS']
    expect(EXAMPLES.map((e) => localSort(e, FOLDERS))).toEqual(want)
  })
})

describe('sortNote', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('uses Jev when the API answers with a known folder', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ folder: 'ENGLISH', via: 'jev' }), { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    await expect(sortNote('chapter 4 vocab', FOLDERS)).resolves.toEqual({ folder: 'ENGLISH', via: 'jev' })
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('/api/sort')
    expect(JSON.parse(init.body)).toEqual({ phrase: 'chapter 4 vocab', subjects: FOLDERS })
  })

  it('(a) falls back to localSort when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(sortNote('chapter 4 vocab', FOLDERS)).resolves.toEqual({ folder: 'ENGLISH', via: 'local' })
  })

  it('(b) falls back after 1500ms when the API is slow (even if fetch ignores the abort)', async () => {
    vi.useFakeTimers()
    const slow = () => new Promise<Response>((r) => setTimeout(() => r(new Response(JSON.stringify({ folder: 'MATH', via: 'jev' }))), 2000))
    vi.stubGlobal('fetch', vi.fn(slow))
    let done: unknown = null
    sortNote('finish the lab report', FOLDERS).then((r) => (done = r))
    await vi.advanceTimersByTimeAsync(1499)
    expect(done).toBeNull()
    await vi.advanceTimersByTimeAsync(2)
    expect(done).toEqual({ folder: 'SCIENCE', via: 'local' })
  })

  it('(c) falls back on 429 and 502', async () => {
    for (const status of [429, 502]) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'x' }), { status })))
      await expect(sortNote('algebra quiz on friday', FOLDERS)).resolves.toEqual({ folder: 'MATH', via: 'local' })
    }
  })

  it('falls back when the API names a folder that is not on screen', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ folder: 'HISTORY', via: 'jev' }))))
    await expect(sortNote('chapter 4 vocab', FOLDERS)).resolves.toEqual({ folder: 'ENGLISH', via: 'local' })
  })
})
