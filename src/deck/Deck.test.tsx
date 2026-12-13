import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Deck } from './Deck'
import { columnWidths, type DeckState } from './deckState'

const state: DeckState = { phase: 'open', open: 1 }
const renderPanel = (i: number, isOpen: boolean) => <span>{`panel-${i}-${isOpen ? 'open' : 'closed'}`}</span>

describe('Deck', () => {
  it('renders every column with its flex-basis', () => {
    render(<Deck state={state} dispatch={() => {}} renderPanel={renderPanel} />)
    const widths = columnWidths(state)
    ;[0, 1, 2].forEach((i) => {
      const col = screen.getByTestId(`deck-col-${i}`)
      expect(col.style.flexBasis).toBe(`${widths[i]}%`)
    })
    expect(screen.getByText('panel-1-open')).toBeInTheDocument()
    expect(screen.getByText('panel-0-closed')).toBeInTheDocument()
  })

  it('clicking a closed column dispatches OPEN with its index', () => {
    const dispatch = vi.fn()
    render(<Deck state={state} dispatch={dispatch} renderPanel={renderPanel} />)
    fireEvent.click(screen.getByTestId('deck-col-2'))
    expect(dispatch).toHaveBeenCalledWith({ type: 'OPEN', index: 2 })
  })

  it('clicking the open column does not dispatch', () => {
    const dispatch = vi.fn()
    render(<Deck state={state} dispatch={dispatch} renderPanel={renderPanel} />)
    fireEvent.click(screen.getByTestId('deck-col-1'))
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('only closed columns carry data-strip-index (input targets)', () => {
    render(<Deck state={state} dispatch={() => {}} renderPanel={renderPanel} />)
    expect(screen.getByTestId('deck-col-0')).toHaveAttribute('data-strip-index', '0')
    expect(screen.getByTestId('deck-col-1')).not.toHaveAttribute('data-strip-index')
    expect(screen.getByTestId('deck-col-2')).toHaveAttribute('data-strip-index', '2')
  })
})
