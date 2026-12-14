import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { FLAGSHIPS } from '../data/projects'
import type { PanelIndex } from '../deck/deckState'
import type { StripFeel } from '../input/useDeckInput'
import { acquireGl, disposeGl, drawStrips, type GlBundle, type StripDraw } from './gl'
import { SPLASH_MS } from '../input/constants'
import { panelBites, stepSeams, stripEdges, touchDrive, type Column, type Seam } from './seams'
import { feelUniforms, groundFirst, paletteUniform, stripRects, type Rect } from './uniforms'
import './layer.css'

type Props = {
  widths: [number, number, number]
  /** Read once per frame, so bog's per-frame updates never re-render the app. */
  feel: MutableRefObject<StripFeel>
  /** Tab hidden: no frames at all. */
  paused: boolean
  /** Draw a still frame (redrawn on layout changes), never a loop. */
  reducedMotion: boolean
  onStatusChange?: (available: boolean) => void
}

const PALETTES = FLAGSHIPS.map((p) => paletteUniform(groundFirst(p.palette)))
const MAX_DPR = 2

/**
 * Every deck column's rect relative to the canvas, measured from the real DOM
 * (`.deck-col`, closed ones carry `data-strip-index`), so the 64px minimum and
 * the flex-basis transition are matched exactly. The open column paints its own
 * opaque themed surface; Layer draws only the closed ones, but needs the open
 * one for its seams. Falls back to computed widths if no columns exist.
 */
function measure(host: HTMLElement, widths: [number, number, number]): { box: DOMRect; cols: Column[] } {
  const box = host.getBoundingClientRect()
  const parent = host.parentElement
  let els = Array.from(parent?.querySelectorAll<HTMLElement>('.deck-col') ?? [])
  if (els.length === 0) els = Array.from(parent?.querySelectorAll<HTMLElement>('[data-strip-index]') ?? [])
  if (els.length === 0) {
    const rects = stripRects(widths, { w: box.width, h: box.height })
    return { box, cols: rects.map((rect, i) => ({ index: i as PanelIndex, rect, open: false })) }
  }
  const cols = els.map((el, k): Column => {
    const r = el.getBoundingClientRect()
    const idx = el.dataset.stripIndex
    return {
      index: (idx === undefined ? k : Number(idx)) as PanelIndex,
      rect: [r.left - box.left, r.top - box.top, r.width, r.height],
      open: idx === undefined,
    }
  })
  return { box, cols }
}

/** One canvas behind the deck that draws every closed strip's breathing texture (spec §6.4). */
export function Layer({ widths, feel, paused, reducedMotion, onStatusChange }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [bundle, setBundle] = useState<GlBundle | null>(null)
  const live = useRef({ widths, feel })
  live.current = { widths, feel }
  const splash = useRef<{ feel: StripFeel; start: number } | null>(null)
  // The swirly edge: last frame's seams, and the overlay that paints strip bites over the open panel.
  const seams = useRef<{ list: Seam[]; time: number | null }>({ list: [], time: null })
  const overlayRef = useRef<HTMLCanvasElement>(null)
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

  /** Set while the reduced-motion still frame is up: redraws it on demand. */
  const redrawStill = useRef<(() => void) | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!bundle || !host || paused) return

    const overlay = overlayRef.current
    const ctx = overlay?.getContext('2d') ?? null

    /**
     * Copies the strip texture (drawn past the seam, under the panel) over the
     * panel's edge, row by row in whole pixels. Moving a CSS clip-path on the
     * panel instead repainted the whole panel every frame. Hidden when settled.
     */
    const paintBites = (bites: Rect[]) => {
      if (!overlay || !ctx) return
      if (bites.length === 0) {
        if (!overlay.hidden) {
          overlay.hidden = true
          // Release the backing store (a full-deck bitmap) until the next swirl.
          overlay.width = 0
          overlay.height = 0
        }
        return
      }
      const src = bundle.canvas
      if (overlay.width !== src.width || overlay.height !== src.height) {
        overlay.width = src.width
        overlay.height = src.height
      }
      overlay.hidden = false
      ctx.clearRect(0, 0, overlay.width, overlay.height)
      ctx.save()
      ctx.beginPath()
      let x0 = Infinity
      let x1 = -Infinity
      for (const [x, y, w, h] of bites) {
        ctx.rect(x, y, w, h)
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x + w)
      }
      ctx.clip()
      // Same task as the GL draw, so its drawing buffer is still intact.
      ctx.drawImage(src, x0, 0, x1 - x0, src.height, x0, 0, x1 - x0, src.height)
      ctx.restore()
    }

    /** `swirl`: run the seams. Off for the reduced-motion still frame. */
    const draw = (time: number, swirl: boolean) => {
      const { widths, feel: feelRef } = live.current
      const feel = feelRef.current
      const { box, cols } = measure(host, widths)
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      // A splash is one-shot: time it from the first frame that sees it (a new object is a new splash).
      let splashT = 0
      if (feel.mode === 'splash') {
        const s = splash.current?.feel === feel ? splash.current : (splash.current = { feel, start: time })
        splashT = Math.min(1, (time - s.start) / (SPLASH_MS / 1000))
      } else {
        splash.current = null
      }
      let list: Seam[] = []
      if (swirl) {
        const prev = seams.current
        list = stepSeams(prev.list, cols, prev.time === null ? 0 : time - prev.time, (s) => touchDrive(feel, splashT, s))
        seams.current = { list, time }
      }
      const draws = cols
        .filter((c) => !c.open)
        .map((c): StripDraw => ({ kind: c.index, rect: c.rect, palette: PALETTES[c.index], ...stripEdges(c.index, list) }))
      const local = { ...feel, x: feel.x - box.left, y: feel.y - box.top }
      drawStrips(bundle, box.width, box.height, dpr, time, draws, feelUniforms(local, { w: box.width, h: box.height }, splashT))
      const open = cols.find((c) => c.open)
      paintBites(open ? panelBites(open, list, dpr) : [])
    }
    const reset = () => {
      paintBites([])
      seams.current = { list: [], time: null }
    }

    if (reducedMotion) {
      // A still frame, redrawn only when the layout moves.
      const still = () => draw(0, false)
      still()
      redrawStill.current = still
      const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(still)
      ro?.observe(host)
      host.parentElement?.querySelectorAll('[data-strip-index]').forEach((el) => ro?.observe(el))
      return () => {
        redrawStill.current = null
        ro?.disconnect()
        reset()
      }
    }

    let raf = requestAnimationFrame(function tick(now) {
      try {
        draw(now / 1000, true)
      } catch (err) {
        reset() // never leave a half-drawn seam frozen over the panel
        throw err
      } finally {
        raf = requestAnimationFrame(tick)
      }
    })
    return () => {
      cancelAnimationFrame(raf)
      reset()
    }
  }, [bundle, paused, reducedMotion])

  // Reduced motion has no loop, so the still frame must follow panel switches itself.
  const widthsKey = widths.join()
  useEffect(() => {
    redrawStill.current?.()
  }, [widthsKey])

  return (
    <>
      <div ref={hostRef} className="gl-layer" aria-hidden="true" />
      {bundle && <canvas ref={overlayRef} className="gl-seams" aria-hidden="true" hidden />}
    </>
  )
}
