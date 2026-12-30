import { useEffect, useRef, type MutableRefObject } from 'react'
import { PANEL_COUNT, type DeckAction, type DeckState, type PanelIndex } from '../deck/deckState'
import { classifyEntry, contains, wheelPush, type Sample } from './classify'
import { isPhone } from '../deck/usePhone'
import { DWELL_MS, SAMPLE_WINDOW_MS, SPLASH_MS, SWIPE_MIN_PX, WHEEL_BREAK, WHEEL_IDLE_MS } from './constants'

export type StripFeel = {
  strip: PanelIndex | null
  mode: 'idle' | 'bog' | 'splash'
  progress: number // 0..1
  x: number
  y: number
}

const IDLE: StripFeel = { strip: null, mode: 'idle', progress: 0, x: 0, y: 0 }

const inScrollOwner = (t: EventTarget | null) => t instanceof Element && t.closest('[data-scroll-owner]') !== null
/** Which deck something is part of: the page has more than one, and all but the first say their name. */
const deckOf = (el: Element) => el.closest<HTMLElement>('[data-deck]')?.dataset.deck ?? 'main'
/** Sideways wheel and swipe only switch panels when they happen over the deck itself. */
const inDeck = (t: EventTarget | null, deck: string) => t instanceof Element && t.closest('.deck') !== null && deckOf(t) === deck
/** The arrow keys belong to the deck across the middle of the window, or else to the first. */
function deckInView(): string {
  const mid = window.innerHeight / 2
  for (const el of document.querySelectorAll<HTMLElement>('[data-deck]')) {
    const r = el.getBoundingClientRect()
    if (r.top <= mid && r.bottom > mid) return el.dataset.deck!
  }
  return 'main'
}

function isEditable(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  return t.isContentEditable || t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') !== null
}

const sameFeel = (a: StripFeel, b: StripFeel) =>
  a.strip === b.strip && a.mode === b.mode && a.progress === b.progress && a.x === b.x && a.y === b.y

/** Closed strip under the point, found via Deck's `data-strip-index` columns. */
function stripAt(x: number, y: number, open: PanelIndex, deck: string): { index: PanelIndex; el: Element } | null {
  for (const el of document.querySelectorAll('[data-strip-index]')) {
    const index = Number(el.getAttribute('data-strip-index')) as PanelIndex
    if (index !== open && deckOf(el) === deck && contains(el.getBoundingClientRect(), x, y)) return { index, el }
  }
  return null
}

/**
 * Panel-switching inputs (spec §6.3): arrow keys, cursor fling/drift into a
 * closed strip, and trackpad sideways push. Returns the strip "feel" for the
 * WebGL layer as a ref, read once per frame: bog republishes every frame and
 * must not re-render the app. Wheel and swipe count only inside `.deck`, and events
 * inside `[data-scroll-owner]` never switch panels.
 */
export function useDeckInput(state: DeckState, dispatch: (a: DeckAction) => void, deck = 'main', count = PANEL_COUNT): MutableRefObject<StripFeel> {
  const feel = useRef<StripFeel>(IDLE)
  const stateRef = useRef(state)
  const dispatchRef = useRef(dispatch)
  stateRef.current = state
  dispatchRef.current = dispatch

  useEffect(() => {
    const now = () => performance.now()
    let splashing = false // a splash is still playing out; only its own timer may end it
    const publish = (f: StripFeel) => {
      if (f.mode === 'idle' && splashing) return // wheel/cursor idling must not cut a splash short
      if (f.mode === 'bog') splashing = false // a new bog takes over from a finished-looking splash
      if (!sameFeel(feel.current, f)) feel.current = f
    }

    // ---- cursor ----
    let samples: Sample[] = [] // ring buffer: last SAMPLE_WINDOW_MS of pointer positions
    let pos = { x: 0, y: 0 }
    let engaged: { index: PanelIndex; el: Element; bogStart: number | null } | null = null
    let raf = 0
    let splashTimer: ReturnType<typeof setTimeout> | undefined

    const splash = (index: PanelIndex, x: number, y: number) => {
      clearTimeout(splashTimer)
      splashing = false
      publish({ strip: index, mode: 'splash', progress: 1, x, y })
      splashing = true
      splashTimer = setTimeout(() => {
        splashing = false
        if (feel.current.mode === 'splash') publish(IDLE)
      }, SPLASH_MS)
    }

    const disengage = () => {
      engaged = null
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      publish(IDLE)
    }

    const evaluate = () => {
      const s = stateRef.current
      if (!engaged || s.phase !== 'open' || engaged.index === s.open) return disengage()
      const t = now()
      samples = samples.filter((p) => p.t >= t - SAMPLE_WINDOW_MS)
      const entry = classifyEntry([...samples, { ...pos, t }], engaged.el.getBoundingClientRect(), true)
      const { index } = engaged
      if (entry === 'fling') {
        disengage()
        dispatchRef.current({ type: 'OPEN', index })
        splash(index, pos.x, pos.y)
      } else if (entry === 'drift') {
        engaged.bogStart ??= t
        const progress = Math.min(1, (t - engaged.bogStart) / DWELL_MS)
        if (progress >= 1) {
          disengage()
          dispatchRef.current({ type: 'OPEN', index })
        } else {
          publish({ strip: index, mode: 'bog', progress, x: pos.x, y: pos.y })
        }
      } else if (!contains(engaged.el.getBoundingClientRect(), pos.x, pos.y)) {
        disengage() // the strip moved out from under the cursor
      } else {
        engaged.bogStart = null // fast and still moving: undecided
        publish(IDLE)
      }
    }

    const tick = () => {
      raf = 0
      evaluate()
      if (engaged) raf = requestAnimationFrame(tick)
    }

    const onMouseMove = (e: MouseEvent) => {
      if (isPhone()) return // no fling or bog on phones
      // The page scrolled under a mouse that is lying still: nobody is asking for a strip.
      if (!engaged && e.clientX === pos.x && e.clientY === pos.y) return
      const t = now()
      pos = { x: e.clientX, y: e.clientY }
      samples.push({ ...pos, t })
      samples = samples.filter((p) => p.t >= t - SAMPLE_WINDOW_MS)
      const s = stateRef.current
      const hit = s.phase === 'open' && !inScrollOwner(e.target) ? stripAt(pos.x, pos.y, s.open, deck) : null
      if (!hit) {
        if (engaged) disengage()
        return
      }
      if (!engaged || engaged.index !== hit.index) engaged = { ...hit, bogStart: null }
      evaluate()
      if (engaged && !raf) raf = requestAnimationFrame(tick)
    }

    const onLeaveWindow = () => {
      samples = []
      disengage()
    }

    // ---- keys ----
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (isEditable(e.target) || inScrollOwner(e.target) || deckInView() !== deck) return
      e.preventDefault()
      const from = document.activeElement
      // Switching with the arrow keys unmounts whatever was focused inside the old panel (or
      // leaves focus on a closed strip). Hand keyboard/AT focus to the newly opened heading.
      const handoff = !from || from === document.body || (from instanceof Element && from.closest('.deck') !== null)
      const before = stateRef.current.open
      dispatchRef.current({ type: e.key === 'ArrowRight' ? 'NEXT' : 'PREV' })
      if (!handoff) return
      requestAnimationFrame(() => {
        if (stateRef.current.phase !== 'open' || stateRef.current.open === before) return
        const heads = document.querySelectorAll<HTMLElement>('.deck-col[data-open="true"] h2[tabindex="-1"]')
        Array.from(heads).find((h) => deckOf(h) === deck)?.focus()
      })
    }

    // ---- trackpad ----
    let wheelAcc = 0
    let wheelLocked = false // after a break, ignore the rest of the gesture (inertia)
    let wheelTimer: ReturnType<typeof setTimeout> | undefined

    const onWheel = (e: WheelEvent) => {
      const s = stateRef.current
      if (s.phase !== 'open' || !inDeck(e.target, deck) || inScrollOwner(e.target)) return
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault() // keep sideways swipes from triggering browser back/forward
      clearTimeout(wheelTimer)
      wheelTimer = setTimeout(() => {
        wheelAcc = 0
        wheelLocked = false
        if (!engaged) publish(IDLE) // a no-op while a splash is pending
      }, WHEEL_IDLE_MS)
      if (wheelLocked) return
      const target = s.open + Math.sign(e.deltaX)
      if (target < 0 || target >= count) {
        wheelAcc = 0
        return
      }
      const index = target as PanelIndex
      const r = wheelPush(Math.sign(wheelAcc) === -Math.sign(e.deltaX) ? 0 : wheelAcc, e.deltaX)
      wheelAcc = r.acc
      if (r.broke) {
        wheelAcc = 0
        wheelLocked = true
        dispatchRef.current({ type: e.deltaX > 0 ? 'NEXT' : 'PREV' })
        splash(index, e.clientX, e.clientY)
      } else {
        publish({ strip: index, mode: 'bog', progress: Math.abs(wheelAcc) / WHEEL_BREAK, x: e.clientX, y: e.clientY })
      }
    }

    // ---- phone swipe ----
    let touchStart: { x: number; y: number; ok: boolean } | null = null
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0] ?? e.changedTouches[0]
      touchStart =
        t && e.touches.length <= 1 && isPhone()
          ? { x: t.clientX, y: t.clientY, ok: inDeck(e.target, deck) && !inScrollOwner(e.target) && !isEditable(e.target) }
          : null
    }
    const onTouchEnd = (e: TouchEvent) => {
      const start = touchStart
      touchStart = null
      const t = e.changedTouches[0]
      if (!start || !start.ok || !t || stateRef.current.phase !== 'open') return
      const dx = t.clientX - start.x
      const dy = t.clientY - start.y
      if (Math.abs(dx) <= SWIPE_MIN_PX || Math.abs(dx) <= Math.abs(dy)) return
      dispatchRef.current({ type: dx < 0 ? 'NEXT' : 'PREV' })
    }

    const onVisibility = () => {
      if (document.hidden) onLeaveWindow()
    }

    const root = document.documentElement
    window.addEventListener('mousemove', onMouseMove)
    root.addEventListener('mouseleave', onLeaveWindow)
    window.addEventListener('blur', onLeaveWindow)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      root.removeEventListener('mouseleave', onLeaveWindow)
      window.removeEventListener('blur', onLeaveWindow)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      document.removeEventListener('visibilitychange', onVisibility)
      if (raf) cancelAnimationFrame(raf)
      clearTimeout(splashTimer)
      clearTimeout(wheelTimer)
    }
  }, [deck, count])

  return feel
}
