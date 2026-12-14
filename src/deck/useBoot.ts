import { useEffect, useRef } from 'react'
import { BOOT_STORAGE_KEY, bootDoneAt, shouldSkipBoot } from './boot'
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

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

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
 * Seen this session or reduced motion means the deck starts open on STUDIO/0, with no 33/33/33 frame.
 */
export function initialDeckState(): DeckState {
  return shouldSkipBoot({ seenThisSession: readSeen(), reducedMotion: prefersReducedMotion() })
    ? { phase: 'open', open: INITIAL.open }
    : INITIAL
}

/** Footer "Replay boot": back to the top first (no smoothing under reduced motion), then the opening. */
export function replayBoot(dispatch: (a: DeckAction) => void, reducedMotion: boolean): void {
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
  dispatch({ type: 'REPLAY' })
}

/**
 * Runs the opening whenever `phase` is 'boot'. If the deck started open (the opening was skipped,
 * see `initialDeckState`), it still preloads once in the background. A replay always plays,
 * unless reduced motion.
 */
export function useBoot(
  dispatch: (a: DeckAction) => void,
  preload: () => Promise<unknown> = preloadAll,
  phase: 'boot' | 'open' = 'boot',
): void {
  const first = useRef(true)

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
      if (bootDoneAt({ startedAt, readyAt, now: Date.now() })) {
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
