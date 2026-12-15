import { useMemo, useReducer, useRef, useState } from 'react'
import { TopBar } from './frame/TopBar'
import { Footer } from './frame/Footer'
import { Deck } from './deck/Deck'
import { columnWidths, deckReducer } from './deck/deckState'
import { initialDeckState, replayBoot, useBoot } from './deck/useBoot'
import { FLAGSHIPS } from './data/projects'
import { Archive } from './archive/Archive'
import { FlagshipPanel } from './panel/FlagshipPanel'
import { THEMES } from './panel/themes'
import { COPY } from './panel/copy'
import { STAGES, EXTRAS, PITCH_BACKDROPS, PITCH_EXTRAS } from './demos/stages'
import { useDeckInput } from './input/useDeckInput'
import { Layer } from './gl/Layer'
import { GlStatusContext } from './gl/GlStatus'
import { usePageHidden, useReducedMotion } from './gl/environment'
import type { PeelCue } from './deck/unfoldCue'

export default function App() {
  const [state, dispatch] = useReducer(deckReducer, undefined, initialDeckState)
  useBoot(dispatch, undefined, state.phase)
  const feel = useDeckInput(state, dispatch)
  const hidden = usePageHidden()
  const reducedMotion = useReducedMotion()
  const [glAvailable, setGlAvailable] = useState(false)
  const glStatus = useMemo(() => ({ available: glAvailable }), [glAvailable])
  // One-shot peel cue set by the Deck when a strip opens; read per frame by the GL layer.
  const peelRef = useRef<PeelCue | null>(null)
  return (
    <GlStatusContext.Provider value={glStatus}>
      <TopBar />
      <div className="deck-stage">
        <Layer
          widths={columnWidths(state)}
          feel={feel}
          paused={hidden}
          reducedMotion={reducedMotion}
          onStatusChange={setGlAvailable}
          peel={peelRef}
        />
        <Deck
          state={state}
          dispatch={dispatch}
          peelRef={peelRef}
          renderPanel={(i, isOpen) => {
            const p = FLAGSHIPS[i]
            const id = p.id as keyof typeof THEMES
            return (
              <FlagshipPanel project={p} theme={THEMES[id]} index={i} isOpen={isOpen}
                {...COPY[id]} pitchBackdrop={PITCH_BACKDROPS[id]} pitchExtra={PITCH_EXTRAS[id]} stage={STAGES[id]} extra={EXTRAS[id]} />
            )
          }}
        />
      </div>
      <Archive />
      <Footer onReplay={() => replayBoot(dispatch, reducedMotion)} />
    </GlStatusContext.Provider>
  )
}
