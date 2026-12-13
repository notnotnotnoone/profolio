import { useReducer } from 'react'
import { TopBar } from './frame/TopBar'
import { Footer } from './frame/Footer'
import { Deck } from './deck/Deck'
import { INITIAL, deckReducer } from './deck/deckState'
import { useBoot } from './deck/useBoot'
import { FLAGSHIPS } from './data/projects'
import { Archive } from './archive/Archive'
import { FlagshipPanel } from './panel/FlagshipPanel'
import { THEMES } from './panel/themes'
import { COPY } from './panel/copy'
import { STAGES, EXTRAS } from './demos/stages'

export default function App() {
  const [state, dispatch] = useReducer(deckReducer, INITIAL)
  useBoot(dispatch, undefined, state.phase)
  return (
    <>
      <TopBar />
      <Deck
        state={state}
        dispatch={dispatch}
        renderPanel={(i, isOpen) => {
          const p = FLAGSHIPS[i]
          const id = p.id as keyof typeof THEMES
          return (
            <FlagshipPanel project={p} theme={THEMES[id]} index={i} isOpen={isOpen}
              {...COPY[id]} stage={STAGES[id]} extra={EXTRAS[id]} />
          )
        }}
      />
      <Archive />
      <Footer onReplay={() => dispatch({ type: 'REPLAY' })} />
    </>
  )
}
