import { useReducer } from 'react'
import { TopBar } from './frame/TopBar'
import { Footer } from './frame/Footer'
import { Deck } from './deck/Deck'
import { INITIAL, deckReducer } from './deck/deckState'
import { useBoot } from './deck/useBoot'
import { FLAGSHIPS } from './data/projects'
import { Archive } from './archive/Archive'

export default function App() {
  const [state, dispatch] = useReducer(deckReducer, INITIAL)
  useBoot(dispatch, undefined, state.phase)
  return (
    <>
      <TopBar />
      <Deck
        state={state}
        dispatch={dispatch}
        renderPanel={(i) => <span>{FLAGSHIPS[i].name}</span>}
      />
      <Archive />
      <Footer onReplay={() => dispatch({ type: 'REPLAY' })} />
    </>
  )
}
