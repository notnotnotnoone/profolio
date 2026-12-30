import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { CLOSED_WIDTH, columnWidths, INITIAL, type DeckAction, type DeckState, type PanelIndex } from './deckState'
import { deckMotion, type DeckMotion } from './motion'
import type { Label } from './names'
import { canAnimate } from './unfold'
import { usePhone } from './usePhone'
import './deck.css'

type Props = {
  state: DeckState
  dispatch: (a: DeckAction) => void
  renderPanel: (i: PanelIndex, isOpen: boolean) => ReactNode
  /** The clock this deck runs on, which also says how many columns it has. */
  motion?: DeckMotion
}

/** What deck.css needs to size a panel: how many strips stand beside it, and how wide each is. */
const deckVars = (count: number) => ({ '--strips': count - 1, '--strip-share': `${CLOSED_WIDTH}cqw` }) as CSSProperties

/** A mounted deck's way of folding itself up before a replay takes the page over. */
let foldMounted: ((then: () => void) => void) | null = null

/** Folds the open panel back into its strips, then calls `then` (at once if there is no deck to fold). */
export function foldDeck(then: () => void): void {
  if (foldMounted) foldMounted(then)
  else then()
}

const same = (a: DeckState, b: DeckState) => a.phase === b.phase && (a.phase === 'boot' || a.open === b.open)

export function Deck({ state: given, dispatch, renderPanel, motion = deckMotion }: Props) {
  // A fold plays on the deck's own account: the rest of the app hears of it when it is over.
  const [fold, setFold] = useState<{ on: DeckState; then: () => void } | null>(null)
  const folding = fold !== null && fold.on === given
  const state = folding ? INITIAL : given
  const widths = columnWidths(state, motion.count)
  const phone = usePhone()
  const cols = useRef<Array<HTMLDivElement | null>>([])
  const deckRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const givenRef = useRef(given)
  givenRef.current = given
  const foldRef = useRef(fold)
  foldRef.current = folding ? fold : null
  // a strip opened from the keyboard hands focus to the opened panel's heading (tabIndex=-1)
  const focusOnOpen = useRef<PanelIndex | null>(null)

  // Panels on their way out stay mounted under their own texture until the deck has settled.
  const [seen, setSeen] = useState(state)
  const [leaving, setLeaving] = useState<PanelIndex[]>([])
  const labels = useRef<Partial<Record<PanelIndex, Label>>>({})
  if (!same(seen, state)) {
    // The page still shows the old state here, which is the only time its strips can be measured.
    labels.current = motion.readLabels()
    setSeen(state)
    const gone = seen.phase === 'open' && canAnimate() ? [...leaving, seen.open] : leaving
    setLeaving(gone.filter((i, k) => gone.indexOf(i) === k && !(state.phase === 'open' && i === state.open)))
  }

  useEffect(() => {
    if (state.phase !== 'open' || focusOnOpen.current !== state.open) return
    focusOnOpen.current = null
    cols.current[state.open]?.querySelector<HTMLElement>('h2[tabindex="-1"]')?.focus({ preventScroll: true })
  }, [state.phase, state.open])

  useLayoutEffect(() => {
    const deck = deckRef.current
    if (!deck) return
    const rested = () => {
      setLeaving([])
      const f = foldRef.current
      if (!f) return
      f.then()
      setFold(null)
    }
    const detach = motion.attach(deck, ghostRef.current, rested)
    const fold = (then: () => void) => (givenRef.current.phase === 'boot' ? then() : setFold({ on: givenRef.current, then }))
    // Only the first deck is folded for a replay.
    if (motion === deckMotion) foldMounted = fold
    const onResize = () => motion.resize()
    window.addEventListener('resize', onResize)
    return () => {
      detach()
      if (foldMounted === fold) foldMounted = null
      window.removeEventListener('resize', onResize)
    }
  }, [motion])

  const prevState = useRef<DeckState | null>(null)
  useLayoutEffect(() => {
    const prev = prevState.current
    prevState.current = state
    if (!prev || same(prev, state)) return motion.rest(state)
    if (canAnimate() && motion.switchTo(prev, state, labels.current)) return
    setLeaving([])
    foldRef.current?.then()
  }, [state, motion])

  // The strips lean toward the pointer and give under a press.
  useEffect(() => {
    const deck = deckRef.current
    if (!deck || phone) return
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const r = deck.getBoundingClientRect()
      const over = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
      motion.point(over ? { x: e.clientX - r.left, y: e.clientY - r.top } : null)
    }
    const away = () => motion.point(null)
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('mouseleave', away)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('mouseleave', away)
      away()
    }
  }, [phone, motion])
  useEffect(() => {
    const up = () => motion.press(null)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [motion])

  return (
    <>
      <div className="deck" ref={deckRef} data-phase={state.phase} data-layout={phone ? 'stack' : 'row'} style={deckVars(motion.count)}>
        {motion.indices.map((i) => {
          const isOpen = state.phase === 'open' && state.open === i
          const going = !isOpen && leaving.includes(i)
          const open = () => dispatch({ type: 'OPEN', index: i })
          const onPointerDown = (e: { clientX: number; clientY: number }) => {
            const r = deckRef.current?.getBoundingClientRect()
            if (r) motion.point({ x: e.clientX - r.left, y: e.clientY - r.top })
            motion.press(i)
          }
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
              data-leaving={going || undefined}
              style={phone ? undefined : { flexBasis: `${widths[i]}%` }}
              {...(isOpen
                ? {}
                : { onClick: open, onKeyDown, onPointerDown, role: 'button', tabIndex: 0, 'data-strip-index': i })}
            >
              {(isOpen || going) && (
                <div key="panel" className="deck-panel" aria-hidden={going || undefined} ref={(el) => el && (el.inert = going)}>
                  {renderPanel(i, true)}
                </div>
              )}
              {!isOpen && (
                <div key="strip" className="deck-strip">
                  {renderPanel(i, false)}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div ref={ghostRef} className="unfold-ghost-layer" aria-hidden="true" />
    </>
  )
}
