import { describe, expect, it } from 'vitest'
import { DEFAULT_LIMITS, MAX_LIMIT } from './data'
import { advance, cancelAutoplay, isSharing, setLimit, share, SHARE_AT, startModel, zoom, ZOOM_AT, type Model } from './model'

const wait = (m: Model, seconds: number, from = 0) => {
  for (let age = from; age < from + seconds; age += 0.1) m = advance(m, 0.1, age)
  return m
}

describe('sharing', () => {
  it('switches all five plans on and off at once', () => {
    const on = share(startModel(), true)
    expect(on.limits).toEqual(DEFAULT_LIMITS)
    expect(isSharing(on)).toBe(true)
    expect(isSharing(share(on, false))).toBe(false)
  })

  it('brings friends into the one plan in view one by one, and takes only them out again', () => {
    let m = share(zoom(startModel(), 1), true)
    expect(m.limits[1].filter((v) => v > 0)).toHaveLength(1)
    m = wait(m, 3, 0)
    expect(m.limits[1]).toEqual(DEFAULT_LIMITS[1])
    expect(m.limits[0].every((v) => v === 0)).toBe(true)
    expect(isSharing(wait(share(m, false), 1))).toBe(false)
  })

  it('keeps a limit between nothing and half, and ignores the owner', () => {
    const m = zoom(startModel(), 0)
    expect(setLimit(m, 2, 9).limits[0][2]).toBe(MAX_LIMIT)
    expect(setLimit(m, 2, -1).limits[0][2]).toBe(0)
    expect(setLimit(m, 0, 0.3)).toBe(m)
  })
})

describe('zoom', () => {
  it('goes into a plan and back out, remembering which', () => {
    const near = zoom(startModel(), 3)
    expect(near).toMatchObject({ near: true, plan: 3 })
    expect(zoom(near, null)).toMatchObject({ near: false, plan: 3 })
  })

  it('finishes anyone still joining before it moves', () => {
    const m = zoom(share(zoom(startModel(), 1), true), null)
    expect(m.ramp).toBeNull()
    expect(m.limits[1]).toEqual(DEFAULT_LIMITS[1])
  })
})

describe('autoplay', () => {
  it('shares, then zooms into your plan', () => {
    let m = wait(startModel(), SHARE_AT - 0.2)
    expect(isSharing(m)).toBe(false)
    m = wait(m, 0.6, SHARE_AT - 0.2)
    expect(isSharing(m)).toBe(true)
    expect(m.near).toBe(false)
    m = wait(m, 1, ZOOM_AT)
    expect(m).toMatchObject({ near: true, plan: 0, auto: 2 })
  })

  it('does nothing more once the visitor has stepped in', () => {
    const m = cancelAutoplay(startModel())
    expect(wait(m, ZOOM_AT + 2)).toBe(m)
  })

  it('does not run again', () => {
    const m = startModel(false)
    expect(wait(m, ZOOM_AT + 2)).toBe(m)
  })
})
