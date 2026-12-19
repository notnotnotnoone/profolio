import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { useReducer } from 'react'
import { Deck } from './Deck'
import { columnWidths, deckReducer, type DeckState } from './deckState'
import { useDeckInput } from '../input/useDeckInput'

/** Deck columns in order (the open one has no role, so they are found by class). */
const col = (i: number) => document.querySelectorAll<HTMLElement>('.deck-col')[i]

const state: DeckState = { phase: 'open', open: 1 }
const renderPanel = (i: number, isOpen: boolean) => <span>{`panel-${i}-${isOpen ? 'open' : 'closed'}`}</span>

describe('Deck', () => {
  it('renders every column with its flex-basis', () => {
    render(<Deck state={state} dispatch={() => {}} renderPanel={renderPanel} />)
    const widths = columnWidths(state)
    ;[0, 1, 2, 3].forEach((i) => {
      expect(col(i).style.flexBasis).toBe(`${widths[i]}%`)
    })
    expect(screen.getByText('panel-1-open')).toBeInTheDocument()
    expect(screen.getByText('panel-0-closed')).toBeInTheDocument()
  })

  it('clicking a closed column dispatches OPEN with its index', () => {
    const dispatch = vi.fn()
    render(<Deck state={state} dispatch={dispatch} renderPanel={renderPanel} />)
    fireEvent.click(screen.getByRole('button', { name: 'panel-3-closed' }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'OPEN', index: 3 })
  })

  it('clicking the open column does not dispatch', () => {
    const dispatch = vi.fn()
    render(<Deck state={state} dispatch={dispatch} renderPanel={renderPanel} />)
    fireEvent.click(col(1))
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('only closed columns carry data-strip-index (input targets)', () => {
    render(<Deck state={state} dispatch={() => {}} renderPanel={renderPanel} />)
    expect(col(0)).toHaveAttribute('data-strip-index', '0')
    expect(col(1)).not.toHaveAttribute('data-strip-index')
    expect(col(2)).toHaveAttribute('data-strip-index', '2')
    expect(col(3)).toHaveAttribute('data-strip-index', '3')
  })

  it('opening a strip with Enter or Space moves focus to the opened panel heading', () => {
    function Live() {
      const [s, dispatch] = useReducer(deckReducer, state)
      return (
        <Deck
          state={s}
          dispatch={dispatch}
          renderPanel={(i, isOpen) => (isOpen ? <h2 tabIndex={-1}>{`heading-${i}`}</h2> : <span>{`strip-${i}`}</span>)}
        />
      )
    }
    render(<Live />)
    fireEvent.keyDown(screen.getByRole('button', { name: 'strip-2' }), { key: 'Enter' })
    expect(screen.getByRole('heading', { name: 'heading-2' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('button', { name: 'strip-0' }), { key: ' ' })
    expect(screen.getByRole('heading', { name: 'heading-0' })).toHaveFocus()
  })

  it('opening a strip with a click leaves focus alone', () => {
    function Live() {
      const [s, dispatch] = useReducer(deckReducer, state)
      return (
        <Deck
          state={s}
          dispatch={dispatch}
          renderPanel={(i, isOpen) => (isOpen ? <h2 tabIndex={-1}>{`heading-${i}`}</h2> : <span>{`strip-${i}`}</span>)}
        />
      )
    }
    render(<Live />)
    fireEvent.click(screen.getByRole('button', { name: 'strip-2' }))
    expect(screen.getByRole('heading', { name: 'heading-2' })).not.toHaveFocus()
  })

  it('switching panels with the arrow keys hands focus from the old panel to the new heading', async () => {
    function Live() {
      const [s, dispatch] = useReducer(deckReducer, state)
      useDeckInput(s, dispatch)
      return (
        <Deck
          state={s}
          dispatch={dispatch}
          renderPanel={(i, isOpen) =>
            isOpen ? (
              <>
                <h2 tabIndex={-1}>{`heading-${i}`}</h2>
                <button type="button">{`action-${i}`}</button>
              </>
            ) : (
              <span>{`strip-${i}`}</span>
            )
          }
        />
      )
    }
    render(<Live />)
    screen.getByRole('button', { name: 'action-1' }).focus()
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    await waitFor(() => expect(screen.getByRole('heading', { name: 'heading-2' })).toHaveFocus())
  })
})
