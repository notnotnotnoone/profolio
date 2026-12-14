import { useEffect, useRef, useState } from 'react'
import { FLAGSHIPS } from '../data/projects'
import type { PanelIndex } from '../deck/deckState'
import type { StripFeel } from '../input/useDeckInput'
import { acquireGl, disposeGl, drawStrips, type GlBundle, type StripDraw } from './gl'
import { groundFirst, paletteUniform, stripRects, type Rect } from './uniforms'
import './layer.css'

type Props = {
  widths: [number, number, number]
  feel: StripFeel
  /** Tab hidden: no frames at all. */
  paused: boolean
  /** Draw a still frame (redrawn on layout changes), never a loop. */
  reducedMotion: boolean
  onStatusChange?: (available: boolean) => void
}

const PALETTES = FLAGSHIPS.map((p) => paletteUniform(groundFirst(p.palette)))
const MODE = { idle: 0, bog: 1, splash: 2 } as const
const MAX_DPR = 2

/**
 * The closed strips' rects relative to the canvas, measured from the real DOM
 * columns (`data-strip-index`), so the 64px minimum and the flex-basis
 * transition are matched exactly. The open panel is skipped: it paints its own
 * opaque themed surface. Falls back to computed widths if no columns exist.
 */
function measure(host: HTMLElement, widths: [number, number, number]): { box: DOMRect; strips: Array<[PanelIndex, Rect]> } {
  const box = host.getBoundingClientRect()
  const cols = host.parentElement?.querySelectorAll<HTMLElement>('[data-strip-index]') ?? []
  if (cols.length === 0) {
    const rects = stripRects(widths, { w: box.width, h: box.height })
    return { box, strips: rects.map((r, i) => [i as PanelIndex, r]) }
  }
  const strips = Array.from(cols, (el): [PanelIndex, Rect] => {
    const r = el.getBoundingClientRect()
    return [Number(el.dataset.stripIndex) as PanelIndex, [r.left - box.left, r.top - box.top, r.width, r.height]]
  })
  return { box, strips }
}

/** One canvas behind the deck that draws every closed strip's breathing texture (spec §6.4). */
export function Layer({ widths, feel, paused, reducedMotion, onStatusChange }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [bundle, setBundle] = useState<GlBundle | null>(null)
  const live = useRef({ widths, feel })
  live.current = { widths, feel }
  const statusRef = useRef(onStatusChange)
  statusRef.current = onStatusChange

  // Adopt the shared context (warmUp may already have compiled it) and watch for loss.
  useEffect(() => {
    const host = hostRef.current!
    const b = acquireGl()
    if (!b) {
      statusRef.current?.(false)
      return
    }
    // No restore handling: once lost, the strips stay on their CSS gradients.
    const onLost = () => {
      b.canvas.remove()
      disposeGl()
      setBundle(null)
      statusRef.current?.(false)
    }
    b.canvas.addEventListener('webglcontextlost', onLost)
    host.appendChild(b.canvas)
    setBundle(b)
    statusRef.current?.(true)
    return () => {
      b.canvas.removeEventListener('webglcontextlost', onLost)
      b.canvas.remove()
      setBundle(null)
    }
  }, [])

  const widthsKey = widths.join()
  useEffect(() => {
    const host = hostRef.current
    if (!bundle || !host || paused) return

    const draw = (time: number) => {
      const { widths, feel } = live.current
      const { box, strips } = measure(host, widths)
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      const draws = strips.map(([i, rect]): StripDraw => {
        const touched = feel.strip === i && feel.mode !== 'idle'
        return {
          kind: i,
          rect,
          palette: PALETTES[i],
          feel: touched ? [feel.x - box.left - rect[0], feel.y - box.top - rect[1], feel.progress, MODE[feel.mode]] : [0, 0, 0, 0],
        }
      })
      drawStrips(bundle, box.width, box.height, dpr, time, draws)
    }

    if (reducedMotion) {
      // A still frame, redrawn only when the layout moves.
      const still = () => draw(0)
      still()
      const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(still)
      ro?.observe(host)
      host.parentElement?.querySelectorAll('[data-strip-index]').forEach((el) => ro?.observe(el))
      return () => ro?.disconnect()
    }

    let raf = requestAnimationFrame(function tick(now) {
      draw(now / 1000)
      raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
    // widthsKey: in reduced motion the still frame must follow panel switches.
  }, [bundle, paused, reducedMotion, reducedMotion ? widthsKey : ''])

  return <div ref={hostRef} className="gl-layer" aria-hidden="true" />
}
