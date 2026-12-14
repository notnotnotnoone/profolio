import { useEffect, useRef } from 'react'
import { BOOT_STORAGE_KEY, bootDoneAt, shouldSkipBoot } from './boot'
import type { DeckAction } from './deckState'
import { warmUp } from '../gl/gl'

/** Things the opening waits on. Tasks 8 and 11 push their own entries here. */
export const PRELOADERS: Array<() => Promise<unknown>> = [
  () => document.fonts.ready,
  warmUp,
  () => import('../demos/studio0/Studio0Demo'),
]

export function preloadAll(): Promise<void> {
  return Promise.all(PRELOADERS.map((p) => p())).then(() => undefined)
}

const POLL_MS = 50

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
 * Runs the opening whenever `phase` is 'boot'. The session-seen skip applies
 * only to the first run; a replay always plays (unless reduced motion).
 */
export function useBoot(
  dispatch: (a: DeckAction) => void,
  preload: () => Promise<unknown> = preloadAll,
  phase: 'boot' | 'open' = 'boot',
): void {
  const first = useRef(true)

  useEffect(() => {
    if (phase !== 'boot') return
    const isFirst = first.current
    first.current = false
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (shouldSkipBoot({ seenThisSession: isFirst && readSeen(), reducedMotion })) {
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
