import { afterEach, describe, expect, it, vi } from 'vitest'
import { warmSort } from './sortClient'

describe('warmSort (boot preloader)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sends one fire-and-forget GET /api/sort off localhost and resolves at once', async () => {
    const fetch = vi.fn(() => new Promise<Response>(() => {})) // never answers: the boot must not wait on it
    vi.stubGlobal('fetch', fetch)
    await expect(warmSort('notnotnotnoone.vercel.app')).resolves.toBeUndefined()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/api/sort', { method: 'GET' })
  })

  it('ignores a failed warm-up', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
    await expect(warmSort('example.com')).resolves.toBeUndefined()
  })

  it.each(['localhost', '127.0.0.1', '[::1]', 'app.localhost'])('does nothing on %s (dev has no api)', async (host) => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await warmSort(host)
    expect(fetch).not.toHaveBeenCalled()
  })
})
