import { FLAGSHIPS } from '../data/projects'
import { PANEL_INDICES, type PanelIndex } from '../deck/deckState'
import { acquireGl, drawStrips } from '../gl/gl'
import { feelUniforms, groundFirst, paletteUniform, stripRects } from '../gl/uniforms'

const MAX_DPR = 2
/** The deck's opening layout: four equal columns. */
const BOOT_WIDTHS: number[] = PANEL_INDICES.map(() => 25)
const IDLE = { strip: null, mode: 'idle', progress: 0, x: 0, y: 0 } as const

/**
 * The deck's own column textures, one image per flagship, as the GL layer draws them behind the deck
 * at boot (same shader, same palettes, same column rects). The intro paints its cards with these so
 * the cards already look like the strips they grow into. Null when WebGL is unavailable.
 *
 * Draws on the shared canvas and copies out in the same task, so the drawing buffer is still intact;
 * the layer redraws its own frame on the next tick.
 */
export function captureStripTextures(w: number, h: number): string[] | null {
  if (w <= 0 || h <= 0) return null
  const b = acquireGl()
  if (!b) return null
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
  const rects = stripRects(BOOT_WIDTHS, { w, h })
  const draws = rects.map((rect, i) => ({
    kind: i as PanelIndex,
    rect,
    palette: paletteUniform(groundFirst(FLAGSHIPS[i].palette)),
  }))
  try {
    drawStrips(b, w, h, dpr, performance.now() / 1000, draws, feelUniforms(IDLE, { w, h }))
    const out: string[] = []
    for (const [x, y, rw, rh] of rects) {
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(rw * dpr))
      c.height = Math.max(1, Math.round(rh * dpr))
      const ctx = c.getContext('2d')
      if (!ctx) return null
      ctx.drawImage(b.canvas, Math.round(x * dpr), Math.round(y * dpr), c.width, c.height, 0, 0, c.width, c.height)
      out.push(c.toDataURL('image/jpeg', 0.92))
    }
    return out
  } catch {
    return null
  }
}
