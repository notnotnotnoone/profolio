import { useEffect, useMemo, useReducer, useState } from 'react'
import { TopBar } from './frame/TopBar'
import { ProjectBar } from './frame/ProjectBar'
import { Footer } from './frame/Footer'
import { Deck } from './deck/Deck'
import { PanelCover } from './deck/PanelCover'
import { columnWidths, deckReducer } from './deck/deckState'
import { initialDeckState, replayBoot, useBoot } from './deck/useBoot'
import { FLAGSHIPS } from './data/projects'
import { Archive } from './archive/Archive'
import { Suite } from './suite/Suite'
import { FlagshipPanel } from './panel/FlagshipPanel'
import { THEMES } from './panel/themes'
import { COPY } from './panel/copy'
import { STAGES, EXTRAS, PITCH_BACKDROPS, PITCH_EXTRAS } from './demos/stages'
import { useDeckInput } from './input/useDeckInput'
import { Layer } from './gl/Layer'
import { GlStatusContext } from './gl/GlStatus'
import { usePageHidden, useReducedMotion } from './gl/environment'
import { Intro } from './intro/Intro'
import { warmPicture } from './demos/lynxhorizon/warm'
import { warmPlant } from './demos/tokensuite/warm'

export default function App() {
  const [state, dispatch] = useReducer(deckReducer, undefined, initialDeckState)
  const hidden = usePageHidden()
  const reducedMotion = useReducedMotion()
  // The scroll-driven opening plays whenever the deck boots (first visit, Replay boot); OS reduced-motion is ignored.
  const [introDone, setIntroDone] = useState(state.phase !== 'boot')
  const showIntro = state.phase === 'boot' && !introDone && !reducedMotion
  useBoot(dispatch, undefined, state.phase, showIntro)
  useEffect(() => warmPicture(), [])
  useEffect(() => (state.phase === 'open' ? warmPlant() : undefined), [state.phase])
  const feel = useDeckInput(state, dispatch)
  const [glAvailable, setGlAvailable] = useState(false)
  const glStatus = useMemo(() => ({ available: glAvailable }), [glAvailable])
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
        />
        <Deck
          state={state}
          dispatch={dispatch}
          renderPanel={(i, isOpen) => {
            const p = FLAGSHIPS[i]
            const id = p.id as keyof typeof THEMES
            return (
              <FlagshipPanel project={p} theme={THEMES[id]} index={i} isOpen={isOpen}
                {...COPY[id]} pitchBackdrop={PITCH_BACKDROPS[id]} pitchExtra={PITCH_EXTRAS[id]} stage={STAGES[id]} extra={EXTRAS[id]} />
            )
          }}
        />
        <PanelCover state={state} />
      </div>
      {showIntro && <Intro onDone={() => setIntroDone(true)} />}
      <ProjectBar />
      <Suite awake={state.phase === 'open'} />
      <Archive />
      <Footer
        early={!showIntro}
        onReplay={() => {
          setIntroDone(false)
          replayBoot(dispatch)
        }}
      />
    </GlStatusContext.Provider>
  )
}
