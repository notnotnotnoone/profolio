import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { columnWidths, type DeckAction, type DeckState, type PanelIndex } from './deckState'
import { usePhone } from './usePhone'
import './deck.css'

type Props = {
  state: DeckState
  dispatch: (a: DeckAction) => void
  renderPanel: (i: PanelIndex, isOpen: boolean) => ReactNode
}

const INDICES: PanelIndex[] = [0, 1, 2]

export function Deck({ state, dispatch, renderPanel }: Props) {
  const widths = columnWidths(state)
  const phone = usePhone()
  const cols = useRef<Array<HTMLDivElement | null>>([])
  // a strip opened from the keyboard hands focus to the opened panel's heading (tabIndex=-1)
  const focusOnOpen = useRef<PanelIndex | null>(null)
  useEffect(() => {
    if (state.phase !== 'open' || focusOnOpen.current !== state.open) return
    focusOnOpen.current = null
    cols.current[state.open]?.querySelector<HTMLElement>('h2[tabindex="-1"]')?.focus()
  }, [state.phase, state.open])
  return (
    <div className="deck" data-phase={state.phase} data-layout={phone ? 'stack' : 'row'}>
      {INDICES.map((i) => {
        const isOpen = state.phase === 'open' && state.open === i
        const open = () => dispatch({ type: 'OPEN', index: i })
        const onKeyDown = (e: KeyboardEvent) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            focusOnOpen.current = i
            open()
          }
        }
        return (
          <div
            key={i}
            ref={(el) => {
              cols.current[i] = el
            }}
            data-testid={`deck-col-${i}`}
            className="deck-col"
            data-open={isOpen}
            style={phone ? undefined : { flexBasis: `${widths[i]}%` }}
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
