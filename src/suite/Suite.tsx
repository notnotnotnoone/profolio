import { lazy, Suspense, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { SUITE } from '../data/projects'
import { Deck } from '../deck/Deck'
import { columnWidths, reducerFor, type DeckState, type PanelIndex } from '../deck/deckState'
import { suiteMotion } from '../deck/motion'
import { PanelCover } from '../deck/PanelCover'
import { TokenbuildNotes, TokenshareNotes, TokensolveNotes, TokensolvePitch } from '../demos/PitchNotes'
import { Tokenshare } from '../demos/tokenshare/Tokenshare'
import { usePageHidden } from '../gl/environment'
import { GlStatusContext } from '../gl/GlStatus'
import { Layer } from '../gl/Layer'
import { SUITE_LOOKS } from '../gl/looks'
import { useDeckInput } from '../input/useDeckInput'
import { TOKENBUILD_COPY, TOKENSHARE_COPY, TOKENSOLVE_COPY } from '../panel/copy'
import { FlagshipPanel } from '../panel/FlagshipPanel'
import type { PanelBodyProps } from '../panel/PanelBody'
import { SUITE_THEMES } from '../panel/themes'
import { suiteDoor } from './door'
import './suite.css'

// Both draw with three.js, which the first page load does without.
const loadSolve = () => import('../demos/tokensolve/TokenSolve')
const loadBuild = () => import('../demos/tokenbuild/TokenBuild')
const TokenSolve = lazy(() => loadSolve().then((m) => ({ default: m.TokenSolve })))
const TokenBuild = lazy(() => loadBuild().then((m) => ({ default: m.TokenBuild })))
const later = (stage: ReactNode) => <Suspense fallback={<div />}>{stage}</Suspense>

const BODIES: PanelBodyProps[] = [
  { ...TOKENSHARE_COPY, pitchExtra: <TokenshareNotes />, stage: <Tokenshare /> },
  { ...TOKENSOLVE_COPY, pitch: <TokensolvePitch />, pitchExtra: <TokensolveNotes />, stage: later(<TokenSolve />) },
  { ...TOKENBUILD_COPY, pitchExtra: <TokenbuildNotes />, stage: later(<TokenBuild />) },
]

const reducer = reducerFor(SUITE.length)
/** This deck opens on the middle app, TokenSolve. */
const START: DeckState = { phase: 'boot', open: 1 }
/** Lets the first deck finish its own opening before this one gets ready. */
const SETTLE_MS = 2500
/** How much of the screen it fills before it opens. */
const ARRIVED = 0.6

/**
 * The Token Suite's own deck, one screen below the first: three ribbons that stand evenly until you
 * scroll down to them, and then open by themselves the way the first five did.
 */
export function Suite({ awake }: { awake: boolean }) {
  const [state, dispatch] = useReducer(reducer, START)
  const root = useRef<HTMLElement>(null)
  const [warm, setWarm] = useState(false)
  const [arrived, setArrived] = useState(false)
  const hidden = usePageHidden()
  const feel = useDeckInput(state, dispatch, 'suite', SUITE.length)
  const [glAvailable, setGlAvailable] = useState(false)
  const glStatus = useMemo(() => ({ available: glAvailable }), [glAvailable])

  // Its shaders and demos are fetched in a quiet moment, or at the latest when it comes into view.
  useEffect(() => {
    if (!awake || warm) return
    const id = setTimeout(() => setWarm(true), SETTLE_MS)
    return () => clearTimeout(id)
  }, [awake, warm])
  useEffect(() => {
    if (warm) void Promise.all([loadSolve(), loadBuild()]).catch(() => {})
  }, [warm])

  useEffect(() => {
    if (typeof IntersectionObserver !== 'function') return setArrived(true)
    const seen = new IntersectionObserver(
      (looks) => {
        const now = looks[looks.length - 1]
        if (now.isIntersecting && now.intersectionRatio > 0) setWarm(true)
        setArrived(now.intersectionRatio >= ARRIVED)
      },
      { threshold: [0, 0.02, ARRIVED] },
    )
    seen.observe(root.current!)
    return () => seen.disconnect()
  }, [])

  // Replaying the opening closes this one too, so it opens again on the way down.
  useEffect(() => {
    if (!awake) dispatch({ type: 'REPLAY' })
  }, [awake])
  useEffect(() => {
    if (awake && arrived && state.phase === 'boot') dispatch({ type: 'BOOT_DONE' })
  }, [awake, arrived, state.phase])

  useEffect(() => {
    suiteDoor.open = (id) => {
      const index = SUITE.findIndex((app) => app.id === id)
      if (index < 0) return
      dispatch({ type: 'OPEN', index: index as PanelIndex })
      root.current?.scrollIntoView({ behavior: 'smooth' })
    }
    return () => void (suiteDoor.open = () => {})
  }, [])

  return (
    <GlStatusContext.Provider value={glStatus}>
      <section ref={root} className="deck-stage suite" data-deck="suite" aria-label="The Token Suite">
        {warm && (
          <Layer deck="suite" motion={suiteMotion} looks={SUITE_LOOKS} widths={columnWidths(state, SUITE.length)} feel={feel} paused={hidden} reducedMotion={false} onStatusChange={setGlAvailable} />
        )}
        <Deck
          motion={suiteMotion}
          state={state}
          dispatch={dispatch}
          renderPanel={(i, isOpen) => <FlagshipPanel project={SUITE[i]} theme={SUITE_THEMES[i]} index={i} total={SUITE.length} family="The Token Suite" isOpen={isOpen} {...BODIES[i]} />}
        />
        {warm && <PanelCover motion={suiteMotion} looks={SUITE_LOOKS} state={state} />}
      </section>
    </GlStatusContext.Provider>
  )
}
