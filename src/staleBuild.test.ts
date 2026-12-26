import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { recoverFromStaleBuild } from './staleBuild'

const fail = () => window.dispatchEvent(new Event('vite:preloadError'))

describe('recoverFromStaleBuild', () => {
  let stop = () => {}
  beforeEach(() => sessionStorage.clear())
  afterEach(() => stop())

  it('reloads once when a chunk is missing, and never loops on the same build', () => {
    const reload = vi.fn()
    stop = recoverFromStaleBuild('a.js', reload)
    fail()
    fail()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads again for a later build', () => {
    const reload = vi.fn()
    stop = recoverFromStaleBuild('a.js', reload)
    fail()
    stop()
    stop = recoverFromStaleBuild('b.js', reload)
    fail()
    expect(reload).toHaveBeenCalledTimes(2)
  })
})
