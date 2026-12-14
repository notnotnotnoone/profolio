import { afterEach, describe, expect, it, vi } from 'vitest'
import { acquireGl, disposeGl, warmUp } from './gl'

/** A WebGL2 stand-in whose `isContextLost` answer the test controls. */
function fakeGl(lost: () => boolean) {
  return new Proxy({} as Record<string, unknown>, {
    get(_t, prop: string) {
      if (prop === 'isContextLost') return lost
      if (prop === 'getShaderInfoLog' || prop === 'getProgramInfoLog') return () => ''
      return () => ({})
    },
  }) as unknown as RenderingContext
}

afterEach(() => {
  disposeGl()
  vi.restoreAllMocks()
})

describe('acquireGl', () => {
  it('tries to create the context only once when WebGL2 is unavailable', async () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    await warmUp()
    expect(acquireGl()).toBeNull()
    expect(acquireGl()).toBeNull()
    expect(getContext).toHaveBeenCalledTimes(1)
  })

  it('hands back the same bundle while the context is healthy', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeGl(() => false))
    const a = acquireGl()
    expect(a).not.toBeNull()
    expect(acquireGl()).toBe(a)
  })

  it('replaces a bundle whose context was lost', () => {
    let lost = false
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => fakeGl(() => lost))
    const a = acquireGl()
    lost = true
    const b = acquireGl()
    expect(b).not.toBeNull()
    expect(b).not.toBe(a)
  })
})
