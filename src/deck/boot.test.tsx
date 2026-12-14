import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { useReducer } from 'react'
import { BOOT_CAP_MS, BOOT_MIN_MS, bootDoneAt, shouldSkipBoot } from './boot'
import { Deck } from './Deck'
import { deckReducer, type DeckState } from './deckState'
import { initialDeckState, replayBoot, useBoot } from './useBoot'

/** Deck columns in order (the open one has no role, so they are found by class). */
const col = (i: number) => document.querySelectorAll<HTMLElement>('.deck-col')[i]

describe('shouldSkipBoot', () => {
  it('skips when either flag is set', () => {
    expect(shouldSkipBoot({ seenThisSession: true, reducedMotion: false })).toBe(true)
    expect(shouldSkipBoot({ seenThisSession: false, reducedMotion: true })).toBe(true)
    expect(shouldSkipBoot({ seenThisSession: false, reducedMotion: false })).toBe(false)
  })
})

describe('bootDoneAt', () => {
  const base = { startedAt: 1000 }
  it('waits for the minimum even when ready', () => {
    expect(bootDoneAt({ ...base, readyAt: 1100, now: 1800 })).toBe(false)
  })
  it('finishes at the minimum when ready', () => {
    expect(bootDoneAt({ ...base, readyAt: 1100, now: 1000 + BOOT_MIN_MS })).toBe(true)
  })
  it('keeps waiting past the minimum when not ready', () => {
    expect(bootDoneAt({ ...base, readyAt: null, now: 3000 })).toBe(false)
  })
  it('finishes at the hard cap when not ready', () => {
    expect(bootDoneAt({ ...base, readyAt: null, now: 1000 + BOOT_CAP_MS })).toBe(true)
  })
})

function Harness({ preload, seen = [] }: { preload: () => Promise<void>; seen?: DeckState[] }) {
  const [state, dispatch] = useReducer(deckReducer, undefined, initialDeckState)
  seen.push(state)
  useBoot(dispatch, preload, state.phase)
  return <Deck state={state} dispatch={dispatch} renderPanel={(i) => <span>{`p${i}`}</span>} />
}

describe('useBoot with Deck', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('reaches open [10,80,10] by the hard cap even if preload never resolves, ignoring resize', () => {
    render(<Harness preload={() => new Promise<void>(() => {})} />)
    expect(col(0).closest('.deck')).toHaveAttribute('data-phase', 'boot')
    act(() => {
      window.dispatchEvent(new Event('resize'))
      vi.advanceTimersByTime(BOOT_CAP_MS)
    })
    expect(col(0).closest('.deck')).toHaveAttribute('data-phase', 'open')
    expect([0, 1, 2].map((i) => parseFloat(col(i).style.flexBasis))).toEqual([10, 80, 10])
    expect(sessionStorage.getItem('nnn.booted')).toBe('1')
  })

  it('skips the opening when already seen this session: open on STUDIO/0 from the first render, still preloading', () => {
    sessionStorage.setItem('nnn.booted', '1')
    const preload = vi.fn(() => Promise.resolve())
    const seen: DeckState[] = []
    render(<Harness preload={preload} seen={seen} />)
    expect(seen.length).toBeGreaterThan(0)
    for (const s of seen) expect(s).toEqual({ phase: 'open', open: 1 })
    expect(preload).toHaveBeenCalledTimes(1)
  })

  it('skips the opening under reduced motion from the first render, still preloading', () => {
    window.matchMedia = ((q: string) =>
      ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList) as typeof window.matchMedia
    const preload = vi.fn(() => Promise.resolve())
    const seen: DeckState[] = []
    render(<Harness preload={preload} seen={seen} />)
    for (const s of seen) expect(s).toEqual({ phase: 'open', open: 1 })
    expect(preload).toHaveBeenCalledTimes(1)
    expect(sessionStorage.getItem('nnn.booted')).toBe('1')
    // @ts-expect-error restore jsdom default (no matchMedia)
    delete window.matchMedia
  })

  it('a first visit starts in the boot phase', () => {
    expect(initialDeckState()).toEqual({ phase: 'boot', open: 1 })
  })
})

describe('replayBoot', () => {
  it('scrolls smoothly to the top first, then dispatches REPLAY', () => {
    const order: string[] = []
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(((o: ScrollToOptions) => {
      order.push(`scroll:${o.top}:${o.behavior}`)
    }) as typeof window.scrollTo)
    replayBoot((a) => order.push(a.type), false)
    expect(order).toEqual(['scroll:0:smooth', 'REPLAY'])
    scroll.mockRestore()
  })

  it('jumps without smoothing under reduced motion', () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    replayBoot(() => {}, true)
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'auto' })
    scroll.mockRestore()
  })
})
