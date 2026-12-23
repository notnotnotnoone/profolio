import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { FLAGSHIPS } from '../data/projects'
import type { PanelIndex } from '../deck/deckState'
import type { PeelCue } from '../deck/unfoldCue'
import type { StripFeel } from '../input/useDeckInput'
import { acquireGl, disposeGl, drawStrips, type GlBundle, type StripDraw } from './gl'
import { covered } from './covered'
import { SPLASH_MS } from '../input/constants'
import { panelBites, stepSeams, stripEdges, touchDrive, type Column, type Seam } from './seams'
import { feelUniforms, groundFirst, paletteUniform, stripRects, type Rect } from './uniforms'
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
  /** Set by the Deck on a switch: peel that strip's live texture across the opening panel. */
  peel?: MutableRefObject<PeelCue | null>
}

const PALETTES = FLAGSHIPS.map((p) => paletteUniform(groundFirst(p.palette)))
const MAX_DPR = 2
/** How much ink the closed strips carry beside an open panel. */
const REST_VIVID = 0.35
/** Peel wash width in CSS px at the sweeping edge (narrows slightly as it fades). */
const PEEL_BAND_PX = 170

/**
 * Draws the opened strip's live texture (still rendered under the panel in the
 * GL canvas) as a feathered wash riding the moving column edge, fading inward.
 * Runs right after drawStrips, so the GL drawing buffer is still readable.
 */
function paintPeel(
  ctx: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  cue: PeelCue,
  t: number,
  col: Column,
  box: { w: number; h: number },
): void {
  const kx = box.w > 0 ? src.width / box.w : 1
  const ky = box.h > 0 ? src.height / box.h : 1
  const [cx, , cw] = col.rect
  const [sxCss, syCss, swCss, shCss] = cue.stripRect
  if (swCss <= 0 || shCss <= 0) return
  // Source slice (device px), kept inside the GL canvas.
  const sx0 = Math.max(0, Math.round(sxCss * kx))
  const sx1 = Math.min(src.width, Math.round((sxCss + swCss) * kx))
  const sy0 = Math.max(0, Math.round(syCss * ky))
  const sy1 = Math.min(src.height, Math.round((syCss + shCss) * ky))
  const sw = sx1 - sx0
  const sh = sy1 - sy0
  if (sw <= 0 || sh <= 0) return

  const env = Math.pow(1 - t, 0.8)
  if (env <= 0.01) return
  const bandCss = PEEL_BAND_PX * (0.62 + 0.38 * (1 - t))

  // side +1: wash extends right from edgeCss (moving left edge); -1: extends left.
  const band = (edgeCss: number, side: 1 | -1) => {
    const rawA = side > 0 ? edgeCss : edgeCss - bandCss
    const rawB = side > 0 ? edgeCss + bandCss : edgeCss
    const a = Math.max(0, cx, rawA)
    const b = Math.min(box.w, cx + cw, rawB)
    const dx0 = Math.round(a * kx)
    const dx1 = Math.round(b * kx)
    if (dx1 - dx0 <= 0) return

    ctx.save()
    ctx.beginPath()
    ctx.rect(dx0, sy0, dx1 - dx0, sh)
    ctx.clip()
    // Tile the strip's texture across the band, sliding a little with progress so it reads as unrolling.
    const phase = (t * 200 * kx) % sw
    ctx.globalAlpha = Math.min(1, 0.94 * env)
    for (let x = dx0 - phase; x < dx1; x += sw) {
      ctx.drawImage(src, sx0, sy0, sw, sh, x, sy0, sw, sh)
    }
    // Feather inward: keep the wash crisp near the moving edge, dissolve it toward the panel.
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'destination-out'
    const g = ctx.createLinearGradient(side > 0 ? dx0 : dx1, 0, side > 0 ? dx1 : dx0, 0)
    g.addColorStop(0, 'rgba(0, 0, 0, 0)')
    g.addColorStop(0.5, 'rgba(0, 0, 0, 0.45)')
    g.addColorStop(1, 'rgba(0, 0, 0, 0.98)')
    ctx.fillStyle = g
    ctx.fillRect(dx0, sy0, dx1 - dx0, sh)
    ctx.restore()
  }

  if (cue.dir === 'left' || cue.dir === 'both') band(cx, 1)
  if (cue.dir === 'right' || cue.dir === 'both') band(cx + cw, -1)
}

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
      hot: idx !== undefined && el.matches(':hover, :focus-visible'),
    }
  })
  return { box, cols }
}

/** One canvas behind the deck that draws every closed strip's breathing texture (spec §6.4). */
export function Layer({ widths, feel, paused, reducedMotion, onStatusChange, peel }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [bundle, setBundle] = useState<GlBundle | null>(null)
  const live = useRef({ widths, feel, peel })
  live.current = { widths, feel, peel }
  /** Ink strength per strip: quiet at rest, full under the pointer. Starts at 0, where the opening lands. */
  const vivid = useRef([0, 0, 0, 0])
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
     * The overlay carries two transient things over the panel: the neighbor
     * strip's bite along a swirling seam (copied row by row from the GL canvas),
     * and the peel wash of an opening strip's texture. Hidden and released back
     * to zero bytes whenever nothing is moving.
     */
    const paintOverlay = (
      bites: Rect[],
      peelNow: { cue: PeelCue; t: number; col: Column } | null,
      box: { w: number; h: number },
    ) => {
      if (!overlay || !ctx) return
      if (bites.length === 0 && !peelNow) {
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
      if (peelNow) paintPeel(ctx, src, peelNow.cue, peelNow.t, peelNow.col, box)
      if (bites.length > 0) {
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
    }

    /** `swirl`: run the seams. Off for the reduced-motion still frame. */
    const draw = (time: number, swirl: boolean) => {
      const { widths, feel: feelRef, peel: peelRef } = live.current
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
      // Peel cue: active only while swirling and inside its window. An expired cue is dropped.
      const nowMs = time * 1000
      let cue = peelRef?.current ?? null
      let peelT = -1
      if (cue) {
        const elapsed = nowMs - cue.start
        if (!swirl) {
          cue = null
        } else if (elapsed > cue.duration) {
          if (peelRef) peelRef.current = null
          cue = null
        } else if (elapsed >= 0) {
          peelT = elapsed / cue.duration
        }
      }
      const awake = cols.some((c) => c.open)
      cols.forEach((c) => {
        const goal = c.hot ? 1 : awake ? REST_VIVID : 0
        vivid.current[c.index] += (goal - vivid.current[c.index]) * 0.12
      })
      const draws = cols
        .filter((c) => !c.open)
        .map((c): StripDraw => ({ kind: c.index, rect: c.rect, palette: PALETTES[c.index], vivid: vivid.current[c.index], ...stripEdges(c.index, list) }))
      // The opening strip's live texture stays rendered at its old box (hidden under
      // the panel) so the overlay can sample it for the peel wash.
      if (cue && peelT >= 0) {
        draws.push({ kind: cue.strip, rect: cue.stripRect, palette: PALETTES[cue.strip] })
      }
      const local = { ...feel, x: feel.x - box.left, y: feel.y - box.top }
      drawStrips(bundle, box.width, box.height, dpr, time, draws, feelUniforms(local, { w: box.width, h: box.height }, splashT))
      const open = cols.find((c) => c.open)
      const bites = open ? panelBites(open, list, dpr) : []
      const peelNow = cue && peelT >= 0 && open && open.index === cue.strip ? { cue, t: peelT, col: open } : null
      paintOverlay(bites, peelNow, { w: box.width, h: box.height })
    }
    const reset = () => {
      paintOverlay([], null, { w: 0, h: 0 })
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
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([e]) => (away = !e.isIntersecting))
    io?.observe(host)
    let raf = requestAnimationFrame(function tick(now) {
      try {
        // The first frames are drawn even when hidden: they are what makes the GPU build the shader.
        if (!away && (!covered.now || warm-- > 0)) draw(now / 1000, true)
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
