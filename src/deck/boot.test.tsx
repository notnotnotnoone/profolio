import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { useReducer } from 'react'
import { BOOT_CAP_MS, BOOT_MIN_MS, bootDoneAt, shouldSkipBoot } from './boot'
import { Deck } from './Deck'
import { INITIAL, deckReducer } from './deckState'
import { useBoot } from './useBoot'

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

function Harness({ preload }: { preload: () => Promise<void> }) {
  const [state, dispatch] = useReducer(deckReducer, INITIAL)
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
    expect(screen.getByTestId('deck-col-0').closest('.deck')).toHaveAttribute('data-phase', 'boot')
    act(() => {
      window.dispatchEvent(new Event('resize'))
      vi.advanceTimersByTime(BOOT_CAP_MS)
    })
    expect(screen.getByTestId('deck-col-0').closest('.deck')).toHaveAttribute('data-phase', 'open')
    expect([0, 1, 2].map((i) => parseFloat(screen.getByTestId(`deck-col-${i}`).style.flexBasis))).toEqual([10, 80, 10])
    expect(sessionStorage.getItem('nnn.booted')).toBe('1')
  })

  it('skips the opening when already seen this session', () => {
    sessionStorage.setItem('nnn.booted', '1')
    render(<Harness preload={() => Promise.resolve()} />)
    expect(screen.getByTestId('deck-col-0').closest('.deck')).toHaveAttribute('data-phase', 'open')
  })
})
