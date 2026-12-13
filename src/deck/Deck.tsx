import type { KeyboardEvent, ReactNode } from 'react'
import { columnWidths, type DeckAction, type DeckState, type PanelIndex } from './deckState'
import './deck.css'

type Props = {
  state: DeckState
  dispatch: (a: DeckAction) => void
  renderPanel: (i: PanelIndex, isOpen: boolean) => ReactNode
}

const INDICES: PanelIndex[] = [0, 1, 2]

export function Deck({ state, dispatch, renderPanel }: Props) {
  const widths = columnWidths(state)
  return (
    <div className="deck" data-phase={state.phase}>
      {INDICES.map((i) => {
        const isOpen = state.phase === 'open' && state.open === i
        const open = () => dispatch({ type: 'OPEN', index: i })
        const onKeyDown = (e: KeyboardEvent) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            open()
          }
        }
        return (
          <div
            key={i}
            data-testid={`deck-col-${i}`}
            className="deck-col"
            data-open={isOpen}
            style={{ flexBasis: `${widths[i]}%` }}
            {...(isOpen
              ? {}
              : { onClick: open, onKeyDown, role: 'button', tabIndex: 0, 'data-strip-index': i })}
          >
            {renderPanel(i, isOpen)}
          </div>
        )
      })}
    </div>
  )
}
