import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Deck } from './Deck'
import type { DeckAction, DeckState } from './deckState'
import { useDeckInput } from '../input/useDeckInput'

/** Deck columns in order (the open one has no role, so they are found by class). */
const col = (i: number) => document.querySelectorAll<HTMLElement>('.deck-col')[i]

const OPEN_1: DeckState = { phase: 'open', open: 1 }

function mockPhone(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: q === '(max-width: 767px)' ? matches : false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

function Harness({ state, dispatch }: { state: DeckState; dispatch: (a: DeckAction) => void }) {
  useDeckInput(state, dispatch)
  return <Deck state={state} dispatch={dispatch} renderPanel={(i) => <span>{`p${i}`}</span>} />
}

const touch = (x: number, y: number) => ({ changedTouches: [{ clientX: x, clientY: y }], touches: [{ clientX: x, clientY: y }] })
function swipe(el: Element, from: [number, number], to: [number, number]) {
  fireEvent.touchStart(el, touch(...from))
  fireEvent.touchEnd(el, touch(...to))
}

beforeEach(() => mockPhone(true))
afterEach(() => {
  // @ts-expect-error restore jsdom default (no matchMedia)
  delete window.matchMedia
})

describe('Deck on a phone', () => {
  it('stacks the panels and drops the inline widths', () => {
    render(<Deck state={OPEN_1} dispatch={() => {}} renderPanel={(i) => <span>{`p${i}`}</span>} />)
    expect(col(0).closest('.deck')).toHaveAttribute('data-layout', 'stack')
    expect(col(0).style.flexBasis).toBe('')
  })

  it('tapping a closed panel dispatches OPEN', () => {
    const dispatch = vi.fn()
    render(<Deck state={OPEN_1} dispatch={dispatch} renderPanel={(i) => <span>{`p${i}`}</span>} />)
    fireEvent.click(screen.getByRole('button', { name: 'p3' }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'OPEN', index: 3 })
  })

  it('swiping left more than 60px dispatches NEXT, right dispatches PREV', () => {
    const dispatch = vi.fn()
    render(<Harness state={OPEN_1} dispatch={dispatch} />)
    const el = col(1)
    swipe(el, [300, 400], [200, 410])
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'NEXT' })
    swipe(el, [100, 400], [200, 395])
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'PREV' })
  })

  it('ignores short, vertical and scroll-owner swipes', () => {
    const dispatch = vi.fn()
    render(
      <>
        <div data-scroll-owner="" data-testid="roadmap" />
        <Harness state={OPEN_1} dispatch={dispatch} />
      </>,
    )
    const el = col(1)
    swipe(el, [300, 400], [250, 400])
    swipe(el, [300, 100], [200, 400])
    swipe(screen.getByTestId('roadmap'), [300, 400], [100, 400])
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('ignores swipes that start outside .deck', () => {
    const dispatch = vi.fn()
    render(
      <>
        <section aria-label="archive" />
        <Harness state={OPEN_1} dispatch={dispatch} />
      </>,
    )
    swipe(screen.getByRole('region', { name: 'archive' }), [300, 400], [100, 400])
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('has no fling or bog: mouse movement into a strip does nothing', () => {
    const dispatch = vi.fn()
    render(<Harness state={OPEN_1} dispatch={dispatch} />)
    const strip = col(2)
    strip.getBoundingClientRect = () => ({ left: 0, right: 375, top: 700, bottom: 780, width: 375, height: 80 }) as DOMRect
    fireEvent.mouseMove(document.body, { clientX: 100, clientY: 600 })
    fireEvent.mouseMove(document.body, { clientX: 100, clientY: 750 })
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('does not swipe on desktop', () => {
    mockPhone(false)
    const dispatch = vi.fn()
    render(<Harness state={OPEN_1} dispatch={dispatch} />)
    swipe(col(1), [300, 400], [100, 400])
    expect(dispatch).not.toHaveBeenCalled()
  })
})
