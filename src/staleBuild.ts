const KEY = 'reloaded-from'

/**
 * A tab opened before a deploy asks for chunks that no longer exist. Reloading picks up the current
 * build. Once per build: if that same build fails again the trouble is elsewhere (offline, say),
 * and each feature's own fallback takes over.
 */
export function recoverFromStaleBuild(build: string, reload: () => void = () => window.location.reload()): () => void {
  const onError = () => {
    try {
      if (sessionStorage.getItem(KEY) === build) return
      sessionStorage.setItem(KEY, build)
    } catch {
      return // Nothing to remember the attempt with, so it could loop.
    }
    reload()
  }
  window.addEventListener('vite:preloadError', onError)
  return () => window.removeEventListener('vite:preloadError', onError)
}
