import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { Deck } from '../deck/Deck'
import type { DeckAction, DeckState } from '../deck/deckState'
import { useDeckInput, type StripFeel } from './useDeckInput'
import { DWELL_MS, SPLASH_MS, WHEEL_IDLE_MS } from './constants'

/** Deck columns in order (the open one has no role, so they are found by class). */
const col = (i: number) => document.querySelectorAll<HTMLElement>('.deck-col')[i]

const OPEN_1: DeckState = { phase: 'open', open: 1 }

let lastFeel: { current: StripFeel } | null = null

function Harness({ state, dispatch }: { state: DeckState; dispatch: (a: DeckAction) => void }) {
  lastFeel = useDeckInput(state, dispatch)
  return (
    <>
      <input aria-label="search" />
      <div data-scroll-owner="" data-testid="roadmap">roadmap</div>
      <Deck state={state} dispatch={dispatch} renderPanel={(i) => <span>{`p${i}`}</span>} />
    </>
  )
}

function rect(left: number, right: number) {
  return { left, right, top: 0, bottom: 900, x: left, y: 0, width: right - left, height: 900, toJSON() {} } as DOMRect
}

function setup(state: DeckState = OPEN_1) {
  const dispatch = vi.fn()
  render(<Harness state={state} dispatch={dispatch} />)
  // Columns laid out at [8, 76, 8, 8]% of a 1000px deck.
  col(0).getBoundingClientRect = () => rect(0, 80)
  col(1).getBoundingClientRect = () => rect(80, 840)
  col(2).getBoundingClientRect = () => rect(840, 920)
  col(3).getBoundingClientRect = () => rect(920, 1000)
  return dispatch
}

const move = (x: number, y = 300) => fireEvent.mouseMove(document.body, { clientX: x, clientY: y })
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'],
  })
  lastFeel = null
})
afterEach(() => vi.useRealTimers())

/** Slow 0.3px/ms entry into strip 2 (x 840..920). */
function driftIntoStrip2() {
  move(820)
  for (let x = 823; x <= 852; x += 3) {
    advance(10)
    move(x)
  }
}

describe('useDeckInput: keys', () => {
  it('ArrowRight dispatches NEXT and ArrowLeft dispatches PREV', () => {
    const dispatch = setup()
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(dispatch).toHaveBeenCalledWith({ type: 'NEXT' })
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(dispatch).toHaveBeenCalledWith({ type: 'PREV' })
  })

  it('ArrowRight and Tab while an <input> is focused dispatch nothing', () => {
    const dispatch = setup()
    const input = screen.getByLabelText('search')
    input.focus()
    fireEvent.keyDown(input, { key: 'ArrowRight' })
    fireEvent.keyDown(input, { key: 'Tab' })
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('Tab never switches panels', () => {
    const dispatch = setup()
    fireEvent.keyDown(document.body, { key: 'Tab' })
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('useDeckInput: cursor', () => {
  it('a drift held for DWELL_MS dispatches OPEN for that strip', () => {
    expect(DWELL_MS).toBe(1000)
    const dispatch = setup()
    driftIntoStrip2()
    advance(500)
    expect(lastFeel!.current).toMatchObject({ strip: 2, mode: 'bog' })
    expect(lastFeel!.current.progress).toBeGreaterThan(0.4)
    expect(lastFeel!.current.progress).toBeLessThan(1)
    expect(dispatch).not.toHaveBeenCalled()
    advance(520)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith({ type: 'OPEN', index: 2 })
  })

  it('leaving the strip at 900ms dispatches nothing and resets the feel', () => {
    const dispatch = setup()
    driftIntoStrip2()
    advance(900)
    move(800)
    advance(2000)
    expect(dispatch).not.toHaveBeenCalled()
    expect(lastFeel!.current).toMatchObject({ strip: null, mode: 'idle', progress: 0 })
  })

  it('a fast fling that stops inside a strip opens it with a splash', () => {
    const dispatch = setup()
    for (let x = 600; x <= 880; x += 40) {
      move(x) // 4px/ms
      advance(10)
    }
    advance(200)
    expect(dispatch).toHaveBeenCalledWith({ type: 'OPEN', index: 2 })
    expect(lastFeel!.current).toMatchObject({ strip: 2, mode: 'splash' })
  })

  it('a fling that leaves the window dispatches nothing', () => {
    const dispatch = setup()
    for (let x = 600; x <= 880; x += 40) {
      move(x)
      advance(10)
    }
    fireEvent.mouseLeave(document.documentElement)
    advance(2000)
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('the open panel is never a target', () => {
    const dispatch = setup({ phase: 'open', open: 2 })
    driftIntoStrip2()
    advance(2000)
    expect(dispatch).not.toHaveBeenCalled()
  })
})

const deckEl = () => document.querySelector('.deck') as HTMLElement

describe('useDeckInput: trackpad', () => {
  it('a sideways push past WHEEL_BREAK dispatches NEXT once', () => {
    const dispatch = setup()
    for (let i = 0; i < 6; i++) {
      fireEvent.wheel(deckEl(), { deltaX: 60, deltaY: 0 })
      advance(16)
    }
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith({ type: 'NEXT' })
  })

  it('gentle pressure sinks the neighbouring strip without switching', () => {
    const dispatch = setup()
    fireEvent.wheel(deckEl(), { deltaX: -110, deltaY: 0 })
    expect(dispatch).not.toHaveBeenCalled()
    expect(lastFeel!.current).toMatchObject({ strip: 0, mode: 'bog', progress: 0.5 })
  })

  it('a wheel break splash survives the wheel idle timer and ends on its own', () => {
    setup()
    for (let i = 0; i < 6; i++) {
      fireEvent.wheel(deckEl(), { deltaX: 60, deltaY: 0 })
      advance(16)
    }
    expect(lastFeel!.current).toMatchObject({ strip: 2, mode: 'splash' })
    advance(WHEEL_IDLE_MS + 50) // the idle timer has fired, the splash is still playing
    expect(lastFeel!.current).toMatchObject({ strip: 2, mode: 'splash' })
    advance(SPLASH_MS)
    expect(lastFeel!.current).toMatchObject({ strip: null, mode: 'idle' })
  })

  it('a sideways push outside .deck (archive, footer) dispatches nothing', () => {
    const dispatch = setup()
    for (let i = 0; i < 6; i++) {
      fireEvent.wheel(document.body, { deltaX: 60, deltaY: 0 })
      advance(16)
    }
    expect(dispatch).not.toHaveBeenCalled()
    expect(lastFeel!.current).toMatchObject({ strip: null, mode: 'idle' })
  })

  it('a wheel with deltaX inside [data-scroll-owner] dispatches nothing', () => {
    const dispatch = setup()
    const roadmap = screen.getByTestId('roadmap')
    for (let i = 0; i < 6; i++) fireEvent.wheel(roadmap, { deltaX: 100, deltaY: 0 })
    expect(dispatch).not.toHaveBeenCalled()
  })
})
