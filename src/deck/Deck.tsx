import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type MutableRefObject, type ReactNode } from 'react'
import { columnWidths, PANEL_INDICES, type DeckAction, type DeckState, type PanelIndex } from './deckState'
import { usePhone } from './usePhone'
import {
  captureSnapshot,
  playTransition,
  RAPID_MS,
  type Cleanup,
  type DeckSnapshot,
} from './unfold'
import type { PeelCue } from './unfoldCue'
import './deck.css'

type Props = {
  state: DeckState
  dispatch: (a: DeckAction) => void
  renderPanel: (i: PanelIndex, isOpen: boolean) => ReactNode
  /** Shared with the GL layer so an opening strip's live texture can peel across the panel. */
  peelRef?: MutableRefObject<PeelCue | null>
}

const INDICES: readonly PanelIndex[] = PANEL_INDICES
/** The column slide is 700ms; snapshot the settled layout a little after it. */
const SETTLE_SNAPSHOT_MS = 840

export function Deck({ state, dispatch, renderPanel, peelRef }: Props) {
  const widths = columnWidths(state)
  const phone = usePhone()
  const cols = useRef<Array<HTMLDivElement | null>>([])
  const deckRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const prevState = useRef<DeckState | null>(null)
  const snapshot = useRef<DeckSnapshot | null>(null)
  const busyUntil = useRef(0)
  const cleanupRef = useRef<Cleanup | null>(null)
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // a strip opened from the keyboard hands focus to the opened panel's heading (tabIndex=-1)
  const focusOnOpen = useRef<PanelIndex | null>(null)

  const refreshSnapshot = () => {
    if (deckRef.current) snapshot.current = captureSnapshot(deckRef.current)
  }

  useEffect(() => {
    if (state.phase !== 'open' || focusOnOpen.current !== state.open) return
    focusOnOpen.current = null
    cols.current[state.open]?.querySelector<HTMLElement>('h2[tabindex="-1"]')?.focus()
  }, [state.phase, state.open])

  // Unfold: choreography and snapshot bookkeeping run after every committed deck state.
  useLayoutEffect(() => {
    const deck = deckRef.current
    const prev = prevState.current
    prevState.current = state
    if (!deck) return
    if (prev && (prev.phase !== state.phase || prev.open !== state.open)) {
      cleanupRef.current?.()
      cleanupRef.current = null
      const now = performance.now()
      // Rapid re-switches mid-flight let the CSS slide retarget and skip the extra layers.
      const rapid = prev.phase === 'open' && state.phase === 'open' && now < busyUntil.current
      if (!rapid) {
        // OS reduced-motion is deliberately ignored: always play the full unfold.
        const reducedMotion = false
        cleanupRef.current = playTransition({
          deck,
          ghostHost: ghostRef.current,
          prev,
          next: state,
          prevSnap: snapshot.current,
          peelRef,
          reducedMotion,
        })
        busyUntil.current = now + RAPID_MS
      } else if (peelRef) {
        peelRef.current = null
      }
      if (refreshTimer.current) clearTimeout(refreshTimer.current)
      refreshTimer.current = setTimeout(() => {
        refreshTimer.current = null
        refreshSnapshot()
      }, SETTLE_SNAPSHOT_MS)
    }
    // Capture this commit's DOM; it becomes the "before" snapshot once the layout settles.
    refreshSnapshot()
  }, [state, peelRef])

  // Keep the settled snapshot fresh across resizes and after columns finish sliding;
  // release any running choreography on unmount.
  useEffect(() => {
    const deck = deckRef.current
    if (!deck) return
    const onResize = () => refreshSnapshot()
    window.addEventListener('resize', onResize)
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => refreshSnapshot())
      ro.observe(deck)
      deck.querySelectorAll('.deck-col').forEach((col) => ro!.observe(col))
    }
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
    fonts?.ready.then(() => refreshSnapshot()).catch(() => {})
    return () => {
      window.removeEventListener('resize', onResize)
      ro?.disconnect()
      if (refreshTimer.current) {
        clearTimeout(refreshTimer.current)
        refreshTimer.current = null
      }
      cleanupRef.current?.()
      cleanupRef.current = null
    }
  }, [])

  return (
    <>
      <div className="deck" ref={deckRef} data-phase={state.phase} data-layout={phone ? 'stack' : 'row'}>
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
      <div ref={ghostRef} className="unfold-ghost-layer" aria-hidden="true" />
    </>
  )
}
