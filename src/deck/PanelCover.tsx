import { useEffect, useRef } from 'react'
import { createCover, type Cover } from '../gl/cover'
import { play } from '../sound/sound'
import type { DeckState } from './deckState'

/** The cover stands while the column slides open, then comes apart. */
const HOLD_MS = 330
const LEAVE_MS = 980

/**
 * When a panel opens, its strip's texture grows with it at full strength and then dissolves the way
 * that texture would (digits fall, pixels dither, contours drain, dots shrink), uncovering the panel.
 * It never takes the pointer, so the panel is usable from the first frame.
 */
export function PanelCover({ state }: { state: DeckState }) {
  const host = useRef<HTMLDivElement>(null)
  const cover = useRef<Cover | null>(null)
  const prev = useRef(state)

  // Built and drawn once up front, while the opening is still loading: compiling it on the first
  // switch froze the page and let the bare panel flash by before its cover.
  useEffect(() => {
    const c = (cover.current = createCover())
    const { clientWidth: w, clientHeight: h } = host.current!
    // At full size, so the drawing buffer exists as well.
    for (const kind of [0, 1, 2, 3] as const) c?.draw(kind, w, h, 0, { mode: 'cover', t: 0.5, side: 1 })
    return () => {
      cover.current = null
      c?.dispose()
    }
  }, [])

  useEffect(() => {
    const before = prev.current
    prev.current = state
    const el = host.current
    if (!el || state.phase !== 'open') return
    if (before.phase === 'open' && before.open === state.open) return
    play('open', state.open)
    const c = cover.current
    if (!c) return
    // One size for the whole move: resizing the canvas with the column stalled every frame.
    const frame = (el.firstElementChild ?? el.appendChild(document.createElement('div'))) as HTMLElement
    if (!c.canvas.isConnected) frame.append(c.canvas)
    const kind = state.open
    // Leave from the side the panel came from.
    const side = before.phase === 'open' && before.open > state.open ? 1 : -1
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const col = el.parentElement?.querySelector<HTMLElement>('.deck-col[data-open="true"]')
      const t = (now - start - HOLD_MS) / LEAVE_MS
      if (!col || t >= 1) {
        el.style.visibility = 'hidden'
        return
      }
      const box = el.getBoundingClientRect()
      const r = col.getBoundingClientRect()
      el.style.visibility = 'visible'
      const w = Math.max(r.width, col.querySelector<HTMLElement>('.panel')?.offsetWidth ?? 0)
      const h = box.height
      c.canvas.style.width = `${w}px`
      c.canvas.style.height = `${h}px`
      frame.style.width = `${r.width}px`
      frame.style.height = `${r.height}px`
      frame.style.transform = `translate(${r.left - box.left}px, ${r.top - box.top}px)`
      const k = Math.max(0, t)
      c.draw(kind, w, h, now / 1000, { mode: 'cover', t: k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, side }, { w: r.width, h: r.height })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      el.style.visibility = 'hidden'
    }
  }, [state])

  return <div ref={host} className="panel-cover" aria-hidden="true" />
}
