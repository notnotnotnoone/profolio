import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { PANEL_INDICES, type PanelIndex } from '../deck/deckState'
import { deckMotion, type DeckMotion } from '../deck/motion'
import type { StripFeel } from '../input/useDeckInput'
import { acquireGl, disposeGl, drawStrips, type GlBundle, type StripDraw } from './gl'
import { covered } from './covered'
import { FLAGSHIP_LOOKS, type StripLook } from './looks'
import { SPLASH_MS } from '../input/constants'
import { panelBites, stepSeams, stripEdges, touchDrive, type Column, type Hit, type Seam } from './seams'
import { feelUniforms, stripRects, type Rect } from './uniforms'
import './layer.css'

type Props = {
  widths: readonly number[]
  /** Read once per frame, so bog's per-frame updates never re-render the app. */
  feel: MutableRefObject<StripFeel>
  /** Tab hidden: no frames at all. */
  paused: boolean
  /** Draw a still frame (redrawn on layout changes), never a loop. */
  reducedMotion: boolean
  onStatusChange?: (available: boolean) => void
  /** Which deck it draws: its name, its clock and what its strips wear. */
  deck?: string
  motion?: DeckMotion
  looks?: StripLook[]
}

const MAX_DPR = 2

/**
 * Every deck column's rect relative to the canvas, measured from the real DOM
 * (`.deck-col`, closed ones carry `data-strip-index`), so the 64px minimum and
 * the flex-basis transition are matched exactly. The open column paints its own
 * opaque themed surface; Layer draws only the closed ones, but needs the open
 * one for its seams. Falls back to computed widths if no columns exist.
 */
function measure(host: HTMLElement, widths: readonly number[]): { box: DOMRect; cols: Column[] } {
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
      leaving: el.dataset.leaving !== undefined,
      hot: idx !== undefined && el.matches(':hover, :focus-visible'),
    }
  })
  return { box, cols }
}

const hotStrips = (cols: Column[]) => {
  const hot = PANEL_INDICES.map(() => false)
  for (const c of cols) if (c.hot) hot[c.index] = true
  return hot
}

/** One canvas behind the deck that draws every closed strip's breathing texture (spec §6.4). */
export function Layer({ widths, feel, paused, reducedMotion, onStatusChange, deck = 'main', motion = deckMotion, looks = FLAGSHIP_LOOKS }: Props) {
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
    const b = acquireGl(deck)
    if (!b) {
      statusRef.current?.(false)
      return
    }
    // No restore handling: once lost, the strips stay on their CSS gradients.
    const onLost = () => {
      b.canvas.remove()
      disposeGl(deck)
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
  }, [deck])

  /** Set while the reduced-motion still frame is up: redraws it on demand. */
  const redrawStill = useRef<(() => void) | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!bundle || !host || paused) return

    const overlay = overlayRef.current
    const ctx = overlay?.getContext('2d') ?? null

    /**
     * The overlay carries the neighbor strip's bite along a swirling seam over the panel, copied row
     * by row from the GL canvas. Hidden and released back to zero bytes whenever nothing is moving.
     */
    const paintOverlay = (bites: Rect[]) => {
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
      if (swirl) {
        // The columns first, so the textures are drawn where they are this frame.
        motion.linger(feel.mode === 'bog' ? feel.strip : null, feel.progress)
        motion.tick(time * 1000)
      }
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
      const prev = seams.current
      const dt = prev.time === null ? 0 : Math.max(0, time - prev.time)
      const axis = motion.axis
      let list: Seam[] = []
      if (swirl) {
        list = stepSeams(prev.list, cols, dt, (s) => touchDrive(feel, splashT, s), axis)
        seams.current = { list, time }
        motion.seams = list
        motion.breathe(Math.min(dt, 0.1), hotStrips(cols))
      }
      // Stacked strips keep straight edges of their own: only the covers over them swell.
      if (axis === 'y') list = []
      const hit: Hit = { at: motion.impact, length: box.height }
      const draws = cols
        .filter((c) => !c.open && !(swirl && motion.sheeted(c.index)))
        .map((c): StripDraw => ({
          kind: looks[c.index].kind,
          rect: c.rect,
          palette: looks[c.index].palette,
          vivid: motion.vivid[c.index],
          sway: axis === 'x' ? motion.sway(c.index) : 0,
          ...stripEdges(c.index, list),
        }))
      const local = { ...feel, x: feel.x - box.left, y: feel.y - box.top }
      const touch = feelUniforms(local, { w: box.width, h: box.height }, splashT)
      if (touch.strip >= 0) touch.strip = looks[touch.strip].kind // the shader knows a strip by its texture
      drawStrips(bundle, box.width, box.height, dpr, time, draws, touch, {
        hit: hit.at,
        life: swirl ? motion.life : 0,
      })
      // In a switch the cover is up in front anyway and draws these itself.
      const bitten = swirl && motion.covering ? [] : cols.filter((c) => c.open || c.leaving)
      paintOverlay(bitten.flatMap((c) => panelBites(c, list, dpr, hit)))
    }
    const reset = () => {
      paintOverlay([])
      motion.seams = []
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

    // Below the deck there is nothing of this to see, and the sections there need the GPU.
    let away = false
    let warm = 2
    let rehearsed = false
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([e]) => (away = !e.isIntersecting))
    io?.observe(host)
    let raf = requestAnimationFrame(function tick(now) {
      try {
        // The first frames are drawn even when hidden: they are what makes the GPU build the shader.
        if (!away && (!covered.now || warm-- > 0)) draw(now / 1000, true)
        if (!rehearsed) {
          // The first bite copied off the GL canvas is a long stall: have it now, not in the first switch.
          rehearsed = true
          paintOverlay([[0, 0, 1, 1]])
          paintOverlay([])
        }
      } catch (err) {
        reset() // never leave a half-drawn seam frozen over the panel
        throw err
      } finally {
        raf = requestAnimationFrame(tick)
      }
    })
    return () => {
      cancelAnimationFrame(raf)
      io?.disconnect()
      reset()
    }
  }, [bundle, paused, reducedMotion, motion, looks])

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
