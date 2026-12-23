import { useEffect, useRef } from 'react'
import type { Wall } from '../finale/wall'
import { play } from '../sound/sound'
import { ALL_PROJECTS } from '../world/worlds'
import './footer.css'

/** Long enough for the deck's first panel to open and uncover undisturbed. */
const QUIET_MS = 4500

/**
 * The last screen: the handle stacked as a wall of blocks, with every project as a keycap to throw
 * at it. Clicking a keycap opens its repo. The links work whether or not the wall does.
 */
export function Footer({ onReplay, early = false }: { onReplay: () => void; early?: boolean }) {
  const loadRef = useRef<(() => void) | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const wallRef = useRef<Wall | null>(null)

  useEffect(() => {
    const el = host.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    el.append(canvas)
    let wall: Wall | null = null
    let loading = false
    let dead = false
    let seen = false
    let share = 0
    let raf = 0
    let last = 0

    const spot = (e: { clientX: number; clientY: number }): [number, number] => {
      const r = canvas.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    const load = async () => {
      if (loading) return
      loading = true
      try {
        const m = await import('../finale/wall')
        const made = await m.Wall.create(canvas, el.clientWidth, el.clientHeight, {
          onKnock: (f) => play('knock', f),
          onHover: (id, x, y) => {
            if (canvas.style.cursor !== 'grabbing') canvas.style.cursor = id ? 'grab' : ''
            const p = id && id !== 'letter' ? ALL_PROJECTS.find((q) => q.id === id) : undefined
            if (!label.current) return
            label.current.textContent = p?.name ?? ''
            label.current.style.opacity = p ? '1' : '0'
            label.current.style.transform = `translate(${x}px, ${y}px)`
          },
          onPick: (id) => {
            const href = ALL_PROJECTS.find((q) => q.id === id)?.repo.href
            if (href) window.open(href, '_blank', 'noopener')
          },
        })
        if (dead) return made.dispose()
        wall = made
        wallRef.current = made
        if (share > 0.45) made.start()
      } catch (err) {
        console.warn('[finale] off:', err)
        el.dataset.off = 'true'
      }
    }
    loadRef.current = () => void load()
    const tick = (t: number) => {
      const now = t / 1000
      const dt = last ? Math.min(0.05, now - last) : 0
      last = now
      wall?.render(dt, now)
      if (seen) raf = requestAnimationFrame(tick)
    }
    const soon = new IntersectionObserver(([e]) => e.isIntersecting && void load(), { rootMargin: '200% 0px' })
    soon.observe(el)
    const io = new IntersectionObserver(
      ([e]) => {
        share = e.intersectionRatio
        if (share > 0.45) wall?.start()
        if (e.isIntersecting === seen) return
        seen = e.isIntersecting
        cancelAnimationFrame(raf)
        last = 0
        if (seen) raf = requestAnimationFrame(tick)
      },
      { threshold: [0, 0.25, 0.46, 0.75] },
    )
    io.observe(el)

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !wall?.grab(...spot(e))) return
      canvas.setPointerCapture(e.pointerId)
      canvas.style.cursor = 'grabbing'
      play('pick')
    }
    const move = (e: PointerEvent) => wall?.move(...spot(e))
    const up = () => {
      wall?.release()
      canvas.style.cursor = ''
    }
    // A finger on a block throws it; a finger anywhere else scrolls the page.
    const touch = (e: TouchEvent) => {
      const t = e.touches[0]
      if (t && wall?.hits(...spot(t))) e.preventDefault()
    }
    const ro = new ResizeObserver(() => wall?.resize(el.clientWidth, el.clientHeight))
    ro.observe(el)
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('touchstart', touch, { passive: false })
    return () => {
      dead = true
      seen = false
      cancelAnimationFrame(raf)
      soon.disconnect()
      io.disconnect()
      ro.disconnect()
      wallRef.current = null
      loadRef.current = null
      wall?.dispose()
      canvas.remove()
    }
  }, [])

  // Building the wall costs a stall no slicing hides, so it is spent while nobody is moving:
  // the first quiet moment after the opening. Scrolling straight down loads it on approach instead.
  useEffect(() => {
    if (!early) return
    const moves = ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart'] as const
    let timer = 0
    const stop = () => {
      clearTimeout(timer)
      moves.forEach((m) => window.removeEventListener(m, wait))
    }
    const wait = () => {
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        stop()
        loadRef.current?.()
      }, QUIET_MS)
    }
    moves.forEach((m) => window.addEventListener(m, wait, { passive: true }))
    wait()
    return stop
  }, [early])

  return (
    <footer className="footer" id="contact">
      <div className="footer__wall" ref={host}>
        <p className="footer__plain" aria-hidden="true">
          <span>not</span>
          <span>not</span>
          <span>not</span>
          <span>noone</span>
        </p>
        <span className="footer__label" ref={label} aria-hidden="true" />
      </div>
      <div className="footer__bar">
        <nav className="footer__links" aria-label="Contact">
          <a href="https://github.com/notnotnotnoone">GitHub</a>
        </nav>
        <button type="button" onClick={() => wallRef.current?.reset()}>
          Stack it again
        </button>
        <button type="button" onClick={onReplay}>
          Replay boot
        </button>
      </div>
    </footer>
  )
}
