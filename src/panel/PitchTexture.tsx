import { useEffect, useRef } from 'react'
import type { PanelIndex } from '../deck/deckState'
import { deckMotion } from '../deck/motion'
import { borrowBackdrop, returnBackdrop } from '../gl/cover'

/**
 * The project's texture, alive behind its pitch: barely there under the words, full strength in
 * whatever space the words leave free, and dented by the pointer.
 */
export function PitchTexture({ kind }: { kind: PanelIndex }) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = host.current
    const pitch = el?.parentElement
    if (!el || !pitch) return
    const cover = borrowBackdrop()
    if (!cover) return
    el.append(cover.canvas)
    let gap: [number, number] = [0, 0]
    let size = { w: 0, h: 0 }
    const measure = () => {
      const box = pitch.getBoundingClientRect()
      size = { w: box.width, h: box.height }
      const spec = pitch.querySelector<HTMLElement>('.panel-spec')
      const above = spec?.previousElementSibling
      if (!spec || !above) return
      gap = [above.getBoundingClientRect().bottom - box.top, Math.min(box.height, spec.getBoundingClientRect().top - box.top)]
    }
    const mouse: [number, number, number] = [0, 0, 0]
    let over = 0
    const onMove = (e: PointerEvent) => {
      const r = pitch.getBoundingClientRect()
      mouse[0] = e.clientX - r.left
      mouse[1] = e.clientY - r.top
      over = 1
    }
    const onLeave = () => {
      over = 0
    }
    pitch.addEventListener('pointermove', onMove)
    pitch.addEventListener('pointerleave', onLeave)
    const ro = new ResizeObserver(measure)
    ro.observe(pitch)
    pitch.querySelectorAll('.panel-pitch-inner > *').forEach((n) => ro.observe(n))
    measure()

    let raf = 0
    let visible = true
    let drawn = false
    const tick = (now: number) => {
      mouse[2] += (over - mouse[2]) * 0.12
      // While the deck is being thrown this is under a cover, or leaving: one picture is enough.
      if (size.w > 0 && !document.hidden && !(drawn && deckMotion.busy)) {
        cover.backdrop(kind, size.w, size.h, now / 1000, gap, mouse)
        drawn = true
      }
      if (visible) raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      cancelAnimationFrame(raf)
      if (visible) raf = requestAnimationFrame(tick)
    })
    io.observe(pitch)
    return () => {
      visible = false
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      pitch.removeEventListener('pointermove', onMove)
      pitch.removeEventListener('pointerleave', onLeave)
      returnBackdrop(cover)
    }
  }, [kind])

  return <div ref={host} className="pitch-texture" aria-hidden="true" />
}
