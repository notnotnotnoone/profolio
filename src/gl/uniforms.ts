import type { Project } from '../data/projects'
import type { StripFeel } from '../input/useDeckInput'

/** [x, y, w, h] in CSS px, origin top-left. */
export type Rect = [x: number, y: number, w: number, h: number]

/** Same as `.deck-col { min-width }` in deck.css. */
export const STRIP_MIN_PX = 64

/**
 * Column rects for the given flex-basis percentages, mirroring the deck's CSS:
 * each column is `max(64px, pct% of width)`, laid out left to right. Used when
 * the real DOM columns can't be measured; Layer prefers measured rects.
 */
export function stripRects(widthsPct: readonly number[], viewport: { w: number; h: number }): Rect[] {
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
 * An explicitly light first color is treated as the paper ground, so a dark
 * ink that is more "extreme" than cream cannot steal the ground role.
 */
export function groundFirst(p: Project['palette']): Project['palette'] {
  if (luminance(p[0]) > 0.6) return [...p] as Project['palette']
  const ground = p.reduce((best, c) => (Math.abs(luminance(c) - 0.5) > Math.abs(luminance(best) - 0.5) ? c : best))
  return [ground, ...p.filter((c) => c !== ground)] as Project['palette']
}

/** Matches `u_feelMode` in the fragment shader. */
const FEEL_MODE = { idle: 0, bog: 1, splash: 2 } as const

export type FeelUniforms = {
  /** Touched strip index, or -1 for none. */
  strip: number
  /** 0 idle, 1 bog, 2 splash. */
  mode: 0 | 1 | 2
  progress: number
  /** Cursor as a 0..1 fraction of the canvas, y down. */
  pos: [number, number]
  /** Elapsed fraction of a splash, 0..1. */
  splashT: number
}

/** The shader's `u_feel*` values for the current input feel. `splashT` is time-driven, so Layer supplies it. */
export function feelUniforms(feel: StripFeel, viewport: { w: number; h: number }, splashT = 0): FeelUniforms {
  const active = feel.strip !== null && feel.mode !== 'idle'
  return {
    strip: active ? feel.strip! : -1,
    mode: active ? FEEL_MODE[feel.mode] : 0,
    progress: active ? feel.progress : 0,
    pos: [viewport.w > 0 ? feel.x / viewport.w : 0, viewport.h > 0 ? feel.y / viewport.h : 0],
    splashT: active && feel.mode === 'splash' ? splashT : 0,
  }
}
