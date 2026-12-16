import { useEffect, useState } from 'react'

/** True while the tab is hidden (`visibilitychange`). */
export function usePageHidden(): boolean {
  const [hidden, setHidden] = useState(() => document.hidden)
  useEffect(() => {
    const update = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return hidden
}

/**
 * Deliberately ignores the OS `prefers-reduced-motion: reduce` setting: the site always plays its
 * full motion (spiral intro, GL layer, deck unfolds, demos). Kept as a hook so callers don't change.
 */
export function useReducedMotion(): boolean {
  return false
}
