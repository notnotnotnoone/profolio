import { useEffect, useRef } from 'react'
import { BOOT_STORAGE_KEY, bootDoneAt, shouldSkipBoot } from './boot'
import { foldDeck } from './Deck'
import { INITIAL, type DeckAction, type DeckState } from './deckState'
import { warmUp } from '../gl/gl'
import { loadThemeFonts } from '../panel/fonts'
import { warmSort } from '../demos/studio0/sortClient'

/** Things the opening waits on (and that a skipped opening still warms up in the background). */
export const PRELOADERS: Array<() => Promise<unknown>> = [
  () => document.fonts.ready,
  () => loadThemeFonts(),
  warmUp,
  () => import('../demos/studio0/Studio0Demo'),
  () => warmSort(),
]

export function preloadAll(): Promise<void> {
  return Promise.all(PRELOADERS.map((p) => p())).then(() => undefined)
}

const POLL_MS = 50

/** The OS reduced-motion setting is deliberately ignored so the opening always plays. */
const prefersReducedMotion = () => false

function readSeen(): boolean {
  try {
    return sessionStorage.getItem(BOOT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(BOOT_STORAGE_KEY, '1')
  } catch {
    /* storage unavailable: ignore */
  }
}

/**
 * Lazy `useReducer` initializer: decides before the first render whether the opening plays.
 * Seen this session or reduced motion means the deck starts open on The Token Suite, with no 33/33/33 frame.
 */
export function initialDeckState(): DeckState {
  return shouldSkipBoot({ seenThisSession: readSeen(), reducedMotion: prefersReducedMotion() })
    ? { phase: 'open', open: INITIAL.open }
    : INITIAL
}

/**
 * Footer "Replay boot": jump to the top instantly, then start the opening. A smooth scroll from the
 * footer takes longer than the 1.2s opening, so the strips used to play off-screen and finish as
 * the page arrived. The deck folds itself into strips before the app hears of it: the opening covers
 * the page the moment it does, and measures the strips to know where to land.
 */
export function replayBoot(dispatch: (a: DeckAction) => void): void {
  window.scrollTo({ top: 0, behavior: 'auto' })
  foldDeck(() => dispatch({ type: 'REPLAY' }))
}

/**
 * Runs the opening whenever `phase` is 'boot'. If the deck started open (the opening was skipped,
 * see `initialDeckState`), it still preloads once in the background. A replay always plays.
 */
export function useBoot(
  dispatch: (a: DeckAction) => void,
  preload: () => Promise<unknown> = preloadAll,
  phase: 'boot' | 'open' = 'boot',
  /** While true the opening keeps preloading but won't finish (the scroll intro is still playing). */
  hold = false,
): void {
  const first = useRef(true)
  const holdRef = useRef(hold)
  holdRef.current = hold

  useEffect(() => {
    const isFirst = first.current
    first.current = false
    if (phase !== 'boot') {
      if (isFirst) {
        markSeen()
        preload().catch(() => {})
      }
      return
    }
    if (prefersReducedMotion()) {
      markSeen()
      dispatch({ type: 'BOOT_DONE' })
      return
    }
    const startedAt = Date.now()
    let readyAt: number | null = null
    let cancelled = false
    const settle = () => {
      readyAt = Date.now()
    }
    preload().then(settle, settle)
    const id = setInterval(() => {
      if (cancelled) return
      if (!holdRef.current && bootDoneAt({ startedAt, readyAt, now: Date.now() })) {
        clearInterval(id)
        markSeen()
        dispatch({ type: 'BOOT_DONE' })
      }
    }, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [phase, dispatch, preload])
}
