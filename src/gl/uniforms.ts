import type { Project } from '../data/projects'

/** [x, y, w, h] in CSS px, origin top-left. */
export type Rect = [x: number, y: number, w: number, h: number]

/** Same as `.deck-col { min-width }` in deck.css. */
export const STRIP_MIN_PX = 64

/**
 * Column rects for the given flex-basis percentages, mirroring the deck's CSS:
 * each column is `max(64px, pct% of width)`, laid out left to right. Used when
 * the real DOM columns can't be measured; Layer prefers measured rects.
 */
export function stripRects(widthsPct: [number, number, number], viewport: { w: number; h: number }): Rect[] {
  let x = 0
  return widthsPct.map((pct) => {
    const w = Math.max(STRIP_MIN_PX, (pct / 100) * viewport.w)
    const r: Rect = [x, 0, w, viewport.h]
    x += w
    return r
  })
}

const channels = (hex: string) => [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16) / 255)

/** sRGB transfer function, decoded. */
function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** Five `#RRGGBB` colors as 15 linear-light floats, ready for `uniform vec3 u_pal[5]`. */
export function paletteUniform(p: Project['palette']): Float32Array {
  return new Float32Array(p.flatMap((hex) => channels(hex).map(toLinear)))
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * The strip's ground is the palette color farthest from mid-grey (near-black,
 * white, asphalt). Moved to the front; the rest keep their order as inks.
 */
export function groundFirst(p: Project['palette']): Project['palette'] {
  const ground = p.reduce((best, c) => (Math.abs(luminance(c) - 0.5) > Math.abs(luminance(best) - 0.5) ? c : best))
  return [ground, ...p.filter((c) => c !== ground)] as Project['palette']
}
