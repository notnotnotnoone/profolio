import type { MutableRefObject } from 'react'
import { columnWidths, PANEL_COUNT, type DeckState, type PanelIndex } from './deckState'
import type { PeelCue } from './unfoldCue'

/**
 * Unfold: the deck's one authored moment.
 *
 * Opening a strip plays a small choreography on top of the plain width slide:
 * the strip's live texture peels across the incoming panel (GL overlay, Layer's
 * cue below), the project name swings off the strip into the header while the
 * logo stamps in and the real heading waits for it, and the panel content
 * settles in on a spring. Replay boot folds the header name back down into its
 * strip. Everything is WAAPI transforms/opacity on small elements (no layout,
 * no demo reflow, no 3D transforms on the panel — those stalled first paint in
 * verification) and is skipped entirely under reduced motion, where plain CSS
 * still gives the working slide.
 */

/** Matches `.deck-col` flex-basis transition in deck.css. */
export const UNFOLD_MS = 700
/** When the flying name lands (ghost fades out, real header brand appears). */
export const LAND_MS = 540
export const FOLD_MS = 640
/** Layer's texture peel (slightly longer than the width slide so the wash finishes settling). */
export const PEEL_MS = 780
/** A switch started within this window of the previous one skips the extra choreography. */
export const RAPID_MS = 480
/** Closed columns on a phone are 64px bars (deck.css); the open panel takes the rest. */
const PHONE_BAR_PX = 64

export type Pt = { x: number; y: number }
export type Box = { left: number; top: number; width: number; height: number }

export type TextSkin = {
  fontFamily: string
  fontSize: string
  fontWeight: string
  fontStyle: string
  letterSpacing: string
  lineHeight: string
  color: string
  textTransform: string
  /** `::before` content on the target (e.g. flexrouter's accent "// "), carried by the ghost. */
  before?: string
  beforeColor?: string
}

export type StripSnap = {
  text: string
  /** The glyph run's box, not the stretched flex item (Range bounds). */
  nameRect: Box
  /** The whole strip box, for the GL peel's source footprint. */
  boxRect: Box
  stripFontSize: number
}

export type BrandSnap = { text: string; h2Rect: Box; skin: TextSkin }
export type DeckSnapshot = { strips: Partial<Record<PanelIndex, StripSnap>>; brand: BrandSnap | null }

export type Cleanup = () => void
type Task = () => void
const noop: Cleanup = () => {}

const boxOf = (r: { left: number; top: number; width: number; height: number }): Box => ({
  left: r.left,
  top: r.top,
  width: r.width,
  height: r.height,
})
const centerOf = (b: Box): Pt => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 })

function textBox(el: Element): Box | null {
  try {
    const range = document.createRange()
    range.selectNodeContents(el)
    const r = range.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return boxOf(r)
  } catch {
    /* fall through */
  }
  return null
}

function pseudoBefore(el: Element): { content: string; color: string } | null {
  try {
    const ps = window.getComputedStyle(el, '::before')
    const raw = ps?.content
    if (!raw || raw === 'none' || raw === 'normal' || raw === '""' || raw === "''") return null
    const content = raw.replace(/^["']|["']$/g, '')
    return content ? { content, color: ps.color } : null
  } catch {
    return null
  }
}

function skinOf(el: Element, withBefore = false): TextSkin | null {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return null
  const cs = window.getComputedStyle(el)
  const skin: TextSkin = {
    fontFamily: cs.fontFamily,
    fontSize: cs.fontSize,
    fontWeight: cs.fontWeight,
    fontStyle: cs.fontStyle,
    letterSpacing: cs.letterSpacing,
    lineHeight: cs.lineHeight,
    color: cs.color,
    textTransform: cs.textTransform,
  }
  if (withBefore) {
    const before = pseudoBefore(el)
    if (before) {
      skin.before = before.content
      skin.beforeColor = before.color
    }
  }
  return skin
}

/** Snapshot the settled deck (closed strip label boxes, open header name) before a switch. */
export function captureSnapshot(deck: HTMLElement): DeckSnapshot {
  const strips: DeckSnapshot['strips'] = {}
  deck.querySelectorAll<HTMLElement>('[data-strip-index]').forEach((col) => {
    const idx = Number(col.dataset.stripIndex)
    if (!Number.isInteger(idx) || idx < 0 || idx >= PANEL_COUNT) return
    const nameEl = col.querySelector<HTMLElement>('.strip-name')
    if (!nameEl) return
    const nameRect = textBox(nameEl)
    const boxEl = col.querySelector<HTMLElement>('.strip') ?? col
    const boxRect = boxOf(boxEl.getBoundingClientRect())
    if (!nameRect || boxRect.width <= 0 || boxRect.height <= 0) return
    const fontPx = parseFloat(window.getComputedStyle(nameEl).fontSize) || 25.6
    strips[idx as PanelIndex] = {
      text: (nameEl.textContent ?? '').trim(),
      nameRect,
      boxRect,
      stripFontSize: fontPx,
    }
  })
  let brand: BrandSnap | null = null
  const h2 = deck.querySelector<HTMLElement>('.deck-col[data-open="true"] .panel-brand h2')
  if (h2) {
    const r = h2.getBoundingClientRect()
    const skin = skinOf(h2, true)
    if (r.width > 0 && r.height > 0 && skin) {
      brand = { text: (h2.textContent ?? '').trim(), h2Rect: boxOf(r), skin }
    }
  }
  return { strips, brand }
}

/** Control point for a quadratic arc from s to t. 'up' bows toward the top; 'out' toward t's side. */
export function arcControl(s: Pt, t: Pt, bend: number, side: 'up' | 'out'): Pt {
  const dx = t.x - s.x
  const dy = t.y - s.y
  const dist = Math.hypot(dx, dy) || 1
  let px = -dy / dist
  let py = dx / dist
  if (side === 'up' ? py > 0 : px * dx < 0) {
    px = -px
    py = -py
  }
  return { x: (s.x + t.x) / 2 + px * dist * bend, y: (s.y + t.y) / 2 + py * dist * bend }
}

export function quadPoint(s: Pt, c: Pt, t: Pt, p: number): Pt {
  const q = 1 - p
  return {
    x: q * q * s.x + 2 * q * p * c.x + p * p * t.x,
    y: q * q * s.y + 2 * q * p * c.y + p * p * t.y,
  }
}

/** Which edge of the opening column sweeps across the old panel. */
export function peelDir(prev: DeckState, next: DeckState): PeelCue['dir'] {
  if (prev.phase !== 'open') return 'both'
  return next.open > prev.open ? 'left' : 'right'
}

export const scaleBetween = (fromPx: number, toPx: number) => (toPx > 0 ? fromPx / toPx : 1)

export function canAnimate(): boolean {
  return (
    typeof Element !== 'undefined' &&
    typeof (Element.prototype as Element & { animate?: unknown }).animate === 'function'
  )
}

/** Run one fill-both animation before paint and cancel it (restoring natural styles) when done. */
function addAnim(
  tasks: Task[],
  el: Element,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
  extra?: () => void,
): void {
  const animate = (el as HTMLElement).animate
  if (typeof animate !== 'function') return
  let anim: Animation
  try {
    anim = animate.call(el, keyframes, { fill: 'both', ...options })
  } catch {
    return
  }
  let released = false
  const release = () => {
    if (released) return
    released = true
    anim.cancel()
    extra?.()
  }
  anim.addEventListener('finish', release, { once: true })
  tasks.push(release)
}

type Ghost = { outer: HTMLElement; inner: HTMLElement; w: number; h: number }

function makeGhost(host: HTMLElement, text: string, skin: TextSkin): Ghost | null {
  const outer = document.createElement('div')
  outer.className = 'unfold-ghost'
  const inner = document.createElement('span')
  if (skin.before) {
    const prefix = document.createElement('span')
    prefix.textContent = skin.before
    if (skin.beforeColor) prefix.style.color = skin.beforeColor
    inner.appendChild(prefix)
  }
  inner.appendChild(document.createTextNode(text))
  outer.appendChild(inner)
  outer.style.fontFamily = skin.fontFamily
  outer.style.fontSize = skin.fontSize
  outer.style.fontWeight = skin.fontWeight
  outer.style.fontStyle = skin.fontStyle
  outer.style.letterSpacing = skin.letterSpacing
  outer.style.lineHeight = skin.lineHeight
  outer.style.color = skin.color
  outer.style.textTransform = skin.textTransform
  host.appendChild(outer)
  const r = outer.getBoundingClientRect()
  if (!(r.width > 0 && r.height > 0)) {
    outer.remove()
    return null
  }
  return { outer, inner, w: r.width, h: r.height }
}

type Flight = {
  text: string
  skin: TextSkin
  from: Pt
  to: Pt
  rotateFrom: number
  rotateTo: number
  scaleFrom: number
  scaleTo: number
  duration: number
  bend: number
  side: 'up' | 'out'
  ease: string
  spinEase: string
  /** Progress (0..1) at which the ghost starts fading out... */
  fadeStart: number
  /** ...and where it is fully gone (defaults to the end of the flight). */
  fadeEnd?: number
}

/**
 * Fly a ghost of the project name from `from` to `to`: position follows a
 * quadratic arc on `ease`; the inner span carries rotation and scale on its own
 * spring so it swings past and settles while the path is still decelerating.
 */
function launchGhost(tasks: Task[], host: HTMLElement, f: Flight): boolean {
  const ghost = makeGhost(host, f.text, f.skin)
  if (!ghost) return false
  const { outer, inner, w, h } = ghost
  const c = arcControl(f.from, f.to, f.bend, f.side)
  const STEPS = 12
  const frames: Keyframe[] = []
  for (let i = 0; i <= STEPS; i++) {
    const p = i / STEPS
    const pt = quadPoint(f.from, c, f.to, p)
    frames.push({
      transform: `translate3d(${(pt.x - w / 2).toFixed(2)}px, ${(pt.y - h / 2).toFixed(2)}px, 0)`,
      offset: p,
    })
  }
  const anims: Animation[] = []
  const play = (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation | null => {
    const animate = (el as HTMLElement).animate
    if (typeof animate !== 'function') return null
    try {
      const a = animate.call(el, keyframes, { fill: 'both', ...options })
      anims.push(a)
      return a
    } catch {
      return null
    }
  }
  const flight = play(outer, frames, { duration: f.duration, easing: f.ease })
  const spin = play(
    inner,
    [
      { transform: `rotate(${f.rotateFrom}deg) scale(${f.scaleFrom})` },
      { transform: `rotate(${f.rotateTo}deg) scale(${f.scaleTo})` },
    ],
    { duration: f.duration, easing: f.spinEase },
  )
  // Hold the ghost's final pose until all three finish, then cancel + remove together
  // (cancelling one at a time would briefly snap the name back to the layer's origin).
  const fadeEnd = f.fadeEnd ?? 1
  const fade = play(
    outer,
    [
      { opacity: 1, offset: 0 },
      { opacity: 1, offset: Math.min(0.998, f.fadeStart) },
      { opacity: 0, offset: Math.min(0.999, Math.max(f.fadeStart + 0.01, fadeEnd)) },
      { opacity: 0, offset: 1 },
    ],
    { duration: f.duration, easing: 'linear' },
  )
  if (!flight || !spin || !fade) {
    for (const a of anims) a.cancel()
    outer.remove()
    return false
  }
  let removed = false
  const remove = () => {
    if (removed) return
    removed = true
    for (const a of anims) a.cancel()
    outer.remove()
  }
  fade.addEventListener('finish', remove, { once: true })
  tasks.push(remove)
  return true
}

export type TransitionInput = {
  deck: HTMLElement
  ghostHost: HTMLElement | null
  prev: DeckState
  next: DeckState
  /** Snapshot of the deck as it was settled before this switch. */
  prevSnap: DeckSnapshot | null
  /** Shared with the GL layer for the texture peel. */
  peelRef?: MutableRefObject<PeelCue | null>
  reducedMotion: boolean
}

/** Start the choreography for a state change; returns a cleanup that cancels it. */
export function playTransition(input: TransitionInput): Cleanup {
  const { deck, ghostHost, prev, next, prevSnap, peelRef, reducedMotion } = input
  if (reducedMotion || !canAnimate()) return noop
  if (next.phase === 'open' && (prev.phase !== 'open' || prev.open !== next.open)) {
    return unfoldOpen({ deck, ghostHost, prev, next, prevSnap, peelRef })
  }
  if (next.phase === 'boot' && prev.phase === 'open') {
    return foldBoot({ deck, ghostHost, prev, prevSnap })
  }
  return noop
}

function unfoldOpen(args: Omit<TransitionInput, 'reducedMotion'>): Cleanup {
  const { deck, ghostHost, prev, next, prevSnap, peelRef } = args
  const incoming = next.open
  const col = deck.querySelector<HTMLElement>('.deck-col[data-open="true"]')
  const panel = col?.querySelector<HTMLElement>('.panel')
  const deckRect = deck.getBoundingClientRect()
  if (!panel || deckRect.width <= 0 || deckRect.height <= 0) return noop
  const panelRect = panel.getBoundingClientRect()
  const brand = panel.querySelector<HTMLElement>('.panel-brand')
  const h2 = brand?.querySelector<HTMLElement>('h2')
  const h2Rect = h2?.getBoundingClientRect()
  const targetSkin = h2 ? skinOf(h2, true) : null
  const src = prevSnap?.strips[incoming]
  if (!brand || !h2 || !h2Rect || !targetSkin || h2Rect.width <= 0 || panelRect.width <= 0 || !src) {
    return noop
  }

  const tasks: Task[] = []
  const cleanup: Cleanup = () => {
    for (const t of tasks.splice(0)) {
      try {
        t()
      } catch {
        /* keep releasing the rest */
      }
    }
  }
  const layoutStack = deck.dataset.layout === 'stack'

  // Where the header name will settle. Columns are fixed-width final layout;
  // local offset inside the panel is stable even while the column is clipping.
  const localX = h2Rect.left + h2Rect.width / 2 - panelRect.left
  const localY = h2Rect.top + h2Rect.height / 2 - panelRect.top
  let to: Pt
  if (layoutStack) {
    to = { x: deckRect.left + localX, y: deckRect.top + incoming * PHONE_BAR_PX + localY }
  } else {
    const widths = columnWidths(next)
    let before = 0
    for (let i = 0; i < incoming; i++) before += widths[i]
    to = { x: deckRect.left + (before / 100) * deckRect.width + localX, y: deckRect.top + localY }
  }
  const from = centerOf(src.nameRect)
  const targetPx = parseFloat(targetSkin.fontSize) || 22.4

  // Texture peel cue: the opened strip's live shader texture streams across the
  // panel along the sweeping edge while the column opens (row layout only).
  if (!layoutStack && peelRef) {
    const stageRect = deck.parentElement?.getBoundingClientRect()
    if (stageRect && stageRect.width > 0 && src.boxRect.width > 0) {
      const cue: PeelCue = {
        strip: incoming,
        dir: peelDir(prev, next),
        start: performance.now(),
        duration: PEEL_MS,
        stripRect: [
          src.boxRect.left - stageRect.left,
          src.boxRect.top - stageRect.top,
          src.boxRect.width,
          src.boxRect.height,
        ],
      }
      peelRef.current = cue
      tasks.push(() => {
        if (peelRef.current === cue) peelRef.current = null
      })
    }
  }

  // Name flight: the vertical strip label swings upright and arcs into the header.
  const ghostOk = ghostHost
    ? launchGhost(tasks, ghostHost, {
        text: src.text || (h2.textContent ?? '').trim(),
        skin: targetSkin,
        from,
        to,
        rotateFrom: layoutStack ? 0 : -90,
        rotateTo: 0,
        scaleFrom: scaleBetween(src.stripFontSize, targetPx),
        scaleTo: 1,
        duration: UNFOLD_MS,
        bend: 0.16,
        side: 'up',
        ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
        spinEase: 'cubic-bezier(0.34, 1.32, 0.56, 1)',
        fadeStart: LAND_MS / UNFOLD_MS,
        fadeEnd: 0.95,
      })
    : false

  if (ghostOk) {
    // Real header brand waits for the ghost, then stamps/fades in underneath it.
    const logo = brand.querySelector<SVGElement>('svg')
    if (logo) {
      addAnim(
        tasks,
        logo,
        [
          { opacity: 0, transform: 'scale(0.45) rotate(-30deg)', transformOrigin: '50% 50%' },
          { opacity: 1, transform: 'scale(1) rotate(0deg)', transformOrigin: '50% 50%' },
        ],
        { duration: 520, delay: 340, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
      )
    }
    addAnim(
      tasks,
      h2,
      [
        { opacity: 0, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 160, delay: 580, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
    const timeEl = brand.querySelector<HTMLElement>('time')
    if (timeEl) {
      addAnim(tasks, timeEl, [{ opacity: 0 }, { opacity: 1 }], {
        duration: 200,
        delay: 640,
        easing: 'ease-out',
      })
    }
  }

  // Header controls arrive with a small spring after the name.
  panel.querySelectorAll<HTMLElement>('.link-btn').forEach((el, i) => {
    addAnim(
      tasks,
      el,
      [
        { opacity: 0, transform: 'translateY(-10px) scale(0.96)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ],
      { duration: 460, delay: 470 + i * 60, easing: 'cubic-bezier(0.22, 1.2, 0.36, 1)' },
    )
  })

  // Pitch copy: settle downward from just above (no scrollable overflow is created).
  panel.querySelectorAll<HTMLElement>('.panel-pitch-inner > *').forEach((el, i) => {
    addAnim(
      tasks,
      el,
      [
        { opacity: 0, transform: 'translateY(-10px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 520, delay: 200 + i * 55, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
  })

  // Stage (demo + any extra) lands with a soft spring.
  panel.querySelectorAll<HTMLElement>('.panel-stage > *').forEach((el, i) => {
    addAnim(
      tasks,
      el,
      [
        { opacity: 0, transform: 'translateY(18px) scale(0.98)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ],
      { duration: 640, delay: 160 + i * 70, easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)' },
    )
  })

  const footer = panel.querySelector<HTMLElement>('.panel-footer')
  if (footer) {
    addAnim(tasks, footer, [{ opacity: 0 }, { opacity: 1 }], {
      duration: 260,
      delay: 460,
      easing: 'ease-out',
    })
  }
  const spine = panel.querySelector<HTMLElement>('.panel-spine')
  if (spine) {
    const num = spine.querySelector<HTMLElement>('span')
    const line = spine.querySelector<HTMLElement>('i')
    if (num) {
      addAnim(tasks, num, [{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 120, easing: 'ease-out' })
    }
    if (line) {
      addAnim(
        tasks,
        line,
        [
          { transform: 'scaleY(0.25)', transformOrigin: '50% 0%' },
          { transform: 'scaleY(1)', transformOrigin: '50% 0%' },
        ],
        { duration: 620, delay: 140, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      )
    }
  }

  return cleanup
}

function foldBoot(args: {
  deck: HTMLElement
  ghostHost: HTMLElement | null
  prev: DeckState
  prevSnap: DeckSnapshot | null
}): Cleanup {
  const { deck, ghostHost, prev, prevSnap } = args
  if (deck.dataset.layout === 'stack' || !ghostHost) return noop
  const snap = prevSnap?.brand
  if (!snap) return noop
  const index = prev.open
  const nameEl = deck.querySelector<HTMLElement>(`.deck-col[data-strip-index="${index}"] .strip-name`)
  if (!nameEl) return noop
  const deckRect = deck.getBoundingClientRect()
  const runRect = textBox(nameEl)
  if (!runRect || deckRect.width <= 0) return noop
  const cs = skinOf(nameEl)
  const stripPx = cs ? parseFloat(cs.fontSize) || 25.6 : 25.6
  const brandPx = parseFloat(snap.skin.fontSize) || 22.4
  const from = centerOf(snap.h2Rect)
  const to: Pt = {
    x: deckRect.left + (deckRect.width * (index + 0.5)) / PANEL_COUNT,
    y: runRect.top + runRect.height / 2,
  }

  const tasks: Task[] = []
  const cleanup: Cleanup = () => {
    for (const t of tasks.splice(0)) {
      try {
        t()
      } catch {
        /* keep releasing the rest */
      }
    }
  }

  const ok = launchGhost(tasks, ghostHost, {
    text: snap.text,
    skin: snap.skin,
    from,
    to,
    rotateFrom: 0,
    rotateTo: -90,
    scaleFrom: 1,
    scaleTo: scaleBetween(brandPx, stripPx),
    duration: FOLD_MS,
    bend: 0.14,
    side: 'out',
    ease: 'cubic-bezier(0.5, 0, 0.2, 1)',
    spinEase: 'cubic-bezier(0.5, 0, 0.25, 1)',
    fadeStart: 0.82,
    fadeEnd: 0.97,
  })
  if (!ok) return cleanup
  // Hold the real strip name back until the ghost reaches it.
  addAnim(
    tasks,
    nameEl,
    [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: 0.78 },
      { opacity: 1, offset: 1 },
    ],
    { duration: FOLD_MS, easing: 'linear' },
  )
  return cleanup
}
