import type { PanelIndex } from './deckState'

/**
 * One-shot cue from the Deck to the GL layer: the strip that just opened, whose
 * live shader texture is still drawn at its old box so the overlay can peel it
 * across the incoming panel along the moving column edge.
 */
export type PeelCue = {
  /** The project strip that was opened. */
  strip: PanelIndex
  /** Which edge of the open column moves: left edge, right edge, or both (boot -> open). */
  dir: 'left' | 'right' | 'both'
  /** `performance.now()` when the switch started. */
  start: number
  /** Total peel time in ms. */
  duration: number
  /** The opened strip's old box, relative to `.deck-stage`, in CSS px: [x, y, w, h]. */
  stripRect: [number, number, number, number]
}
