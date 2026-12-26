import { useEffect, useRef, useState } from 'react'
import { PANEL_COUNT, PANEL_INDICES } from '../deck/deckState'
import { covered } from '../gl/covered'
import { loadThemeFonts } from '../panel/fonts'
import { barTone, drop, FALL_FROM, falling, follow, skipProgress, skipTime, type Box, type Stage } from '../world/flight'
import type { Opening } from '../world/opening'
import { play, whoosh } from '../sound/sound'
import './intro.css'

/** Wheel px for the whole opening. */
const TRAVEL_PX = 6000
const KEY_STEP = 0.05
/** Spring between the scroll position and what is drawn: enough lag to feel heavy, and it keeps its speed. */
const STIFFNESS = 12
/** Seconds a skip takes to reach full speed. */
const SKIP_RAMP = 0.35
const REVEAL_MS = 320
/** Fonts are printed onto the sheets, so wait for them, but never for long. */
const FONT_WAIT_MS = 1800
/** From here on the deck is drawn too, ready to be uncovered. */
const UNCOVER_AT = 0.95

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** The viewport plus the deck's real boot columns, so the sheets land exactly on them. */
function measureStage(): Stage {
  const w = document.documentElement.clientWidth || window.innerWidth
  const h = window.innerHeight
  const bar = document.querySelector('.topbar')?.getBoundingClientRect()
  const cols: Box[] = Array.from(document.querySelectorAll('.deck-col')).map((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
  })
  const columns = cols.length === PANEL_COUNT && cols[0].h > 0 ? cols : PANEL_INDICES.map((i) => ({ x: (w / PANEL_COUNT) * i, y: 0, w: w / PANEL_COUNT, h }))
  return { w, h, top: bar?.height ?? 46, bottom: 58, columns }
}

/**
 * The scroll-driven opening (choreography in world/flight.ts, drawing in world/opening.ts). The page
 * itself is held still; wheel, touch and keys move a progress value that is eased toward. When it
 * lands, the canvas fades off the real deck, which is already showing the same picture.
 */
export function Intro({ onDone }: { onDone: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const loadBar = useRef<HTMLSpanElement>(null)
  const skip = useRef<() => void>(() => {})
  const [state, setState] = useState<'load' | 'play' | 'reveal'>('load')
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  useEffect(() => {
    const el = host.current
    if (!el) return
    const html = document.documentElement
    const prevOverflow = html.style.overflow
    html.style.overflow = 'hidden'
    covered.now = true
    window.scrollTo({ top: 0, behavior: 'auto' })

    // A fresh canvas per mount: a disposed one keeps its dead context.
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    el.prepend(canvas)

    let world: Opening | null = null
    let stage = measureStage()
    let dead = false
    let finished = false
    let target = 0
    const spring = { at: 0, v: 0 }
    let raf = 0
    let last = 0
    let started = 0
    /** A skip in progress: seconds along the fast-forward, and seconds since it was asked for. */
    let auto: { t: number; age: number } | null = null
    let pointer: { x: number; y: number } | null = null
    let doneTimer: ReturnType<typeof setTimeout> | undefined
    let tone = ''

    const setTone = (next: string) => {
      if (next === tone) return
      tone = next
      if (next) html.dataset.tone = next
      else delete html.dataset.tone
    }

    const finish = () => {
      if (finished) return
      finished = true
      covered.now = false
      setState('reveal')
      setTone('')
      doneTimer = setTimeout(() => doneRef.current(), REVEAL_MS)
    }

    const tick = (t: number) => {
      if (!world) return
      const now = t / 1000
      const dt = last ? Math.min(0.05, now - last) : 0
      last = now
      if (auto) {
        auto.age += dt
        auto.t += dt * Math.min(1, auto.age / SKIP_RAMP)
        target = skipProgress(auto.t)
      }
      const from = spring.at
      follow(spring, target, dt, STIFFNESS)
      // The first card has let go: the rest follow to a beat, however the wheel is turned, unless it is turned back.
      if (!auto && falling(spring.at) && target >= from) {
        target = 1
        drop(spring, Math.max(from, FALL_FROM), dt)
      }
      if (Math.abs(target - spring.at) < 0.0002 && Math.abs(spring.v) < 0.002) {
        spring.at = target
        spring.v = 0
      }
      const cur = spring.at
      covered.now = cur < UNCOVER_AT
      whoosh(Math.abs(spring.v))
      world.render({ p: cur, now, dt, since: now - started, pointer })

      el.dataset.hint = cur < 0.02 ? 'on' : 'off'
      setTone(barTone(cur, stage))

      const over = pointer ? world.tokenAt(pointer) : null
      if (label.current) {
        label.current.textContent = over?.id ?? ''
        label.current.style.opacity = over ? '1' : '0'
        if (over) label.current.style.transform = `translate(${over.x}px, ${over.y}px)`
      }
      if (cur >= 0.9995 && target >= 1) return finish()
      raf = requestAnimationFrame(tick)
    }

    const nudge = (d: number) => {
      if (finished || auto || !world) return
      const base = d < 0 && falling(spring.at) ? spring.at : target
      target = Math.max(0, Math.min(1, base + d))
    }
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return // pinch zoom
      e.preventDefault()
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
      nudge(px / TRAVEL_PX)
    }
    let lastY: number | null = null
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0]
      lastY = t?.clientY ?? null
      pointer = t ? { x: t.clientX, y: t.clientY } : null
    }
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0]
      if (!t || lastY === null) return
      e.preventDefault()
      pointer = { x: t.clientX, y: t.clientY }
      nudge((lastY - t.clientY) / (window.innerHeight * 6.5))
      lastY = t.clientY
    }
    const onTouchEnd = () => {
      lastY = null
      pointer = null
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') pointer = { x: e.clientX, y: e.clientY }
    }
    const onLeave = () => {
      pointer = null
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      const onControl = e.target instanceof Element && e.target.closest('button, a, input, textarea') !== null
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !onControl)) nudge(KEY_STEP)
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') nudge(-KEY_STEP)
      else if (e.key === 'End' || e.key === 'Escape') skip.current()
      else if (e.key === 'Home') target = 0
      else return
      e.preventDefault()
    }
    skip.current = () => {
      if (!world || finished) return
      auto ??= { t: skipTime(target), age: 0 }
    }
    const onResize = () => {
      stage = measureStage()
      world?.resize(stage)
    }
    const onLost = (e: Event) => {
      e.preventDefault()
      if (!dead) finish()
    }

    /** Moves the loading line on as each real step arrives; the CSS transition smooths the gaps. */
    let loaded = 0.12
    const advance = (by: number) => {
      loaded += by
      if (!dead && loadBar.current) loadBar.current.style.transform = `scaleX(${loaded})`
    }
    const arrived = <T,>(step: Promise<T>, by: number) =>
      step.then((value) => {
        advance(by)
        return value
      })

    const start = async () => {
      try {
        const [{ Opening }] = await Promise.all([
          arrived(import('../world/opening'), 0.38),
          arrived(Promise.race([loadThemeFonts(), wait(FONT_WAIT_MS)]), 0.3),
        ])
        if (dead) return
        stage = measureStage()
        const w = new Opening(canvas, stage)
        world = w
        canvas.addEventListener('webglcontextlost', onLost)
        await w.prepare()
        if (dead) return
        w.onLand = (i) => play('land', i)
        started = performance.now() / 1000 + 0.05
        setState('play')
        raf = requestAnimationFrame(tick)
      } catch (err) {
        // No WebGL: go straight to the deck, which has its own fallback.
        console.warn('[intro] skipped:', err)
        if (!dead) finish()
      }
    }
    void start()

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('pointermove', onMove)
    html.addEventListener('mouseleave', onLeave)
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => {
      dead = true
      covered.now = false
      cancelAnimationFrame(raf)
      clearTimeout(doneTimer)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('pointermove', onMove)
      html.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
      html.style.overflow = prevOverflow
      setTone('')
      whoosh(0)
      world?.dispose()
      canvas.remove()
    }
  }, [])

  return (
    <div className="intro" ref={host} data-state={state} data-hint="on">
      <h1 className="sr-only">notnotnotnoone</h1>
      <span className="intro__load" aria-hidden="true">
        <span ref={loadBar} />
      </span>
      <span className="intro__token" ref={label} aria-hidden="true" />
      <p className="intro__hint" aria-hidden="true">
        Scroll
        <svg width="12" height="16" viewBox="0 0 12 16" fill="none">
          <path d="M6 1v13M1.5 9.5 6 14l4.5-4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </p>
      <button type="button" className="intro__skip" onClick={() => skip.current()}>
        Skip intro
      </button>
    </div>
  )
}
