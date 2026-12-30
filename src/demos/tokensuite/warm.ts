/**
 * The power plant is one picture for the whole page: it takes a second or two to build and compile, so it
 * is made once, lent to the panel while that is open, and kept for the next time.
 */
import { spared } from '../lynxhorizon/warm'
import type { Picture } from './picture'

let ready: Promise<Picture> | null = null

async function make(): Promise<Picture> {
  const { createPicture } = await import('./picture')
  const picture = createPicture()
  // A lost context can't be drawn with again: whoever asks next gets a new picture.
  picture.canvas.addEventListener('webglcontextlost', () => (ready = null), { once: true })
  await picture.compiled
  return picture
}

/** The picture, ready to draw. Rejects without WebGL2. */
export function borrowPlant(): Promise<Picture> {
  if (!ready) {
    const making = make()
    ready = making
    making.catch(() => {
      if (ready === making) ready = null
    })
  }
  return ready
}

/** Lets the opening settle first: building the scene holds the page for a moment. */
const SETTLE_MS = 1500

/** Builds the picture in a quiet moment, so the panel opens with it there. Returns a cancel. */
export function warmPlant(): () => void {
  if (typeof WebGL2RenderingContext === 'undefined' || spared()) return () => {}
  const id = setTimeout(() => {
    const go = () => void borrowPlant().catch((err) => console.warn('[tokensuite] warm-up off:', err))
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 })
    else go()
  }, SETTLE_MS)
  return () => clearTimeout(id)
}
