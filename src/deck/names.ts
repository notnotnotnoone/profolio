/**
 * A project's name in flight between its strip and its panel's header. The lettering is a copy above
 * the deck; the real name at either end is hidden while it is out, and shown in the very frame the
 * copy is taken away, so there is only ever one. Position runs on a spring along an arc, and the swing
 * upright has a damped one of its own, so it turns over on the way and lands without rocking.
 */
export type Pt = { x: number; y: number }

/** A strip's lettering, relative to its column. */
export type Label = { text: string; x: number; y: number; fontPx: number; shadow: string }

type Skin = { css: Partial<CSSStyleDeclaration>; before: string; beforeColor: string; fontPx: number }
/** The header name's middle, relative to the panel. */
export type Header = { el: HTMLElement; text: string; x: number; y: number; skin: Skin }

export type NameFlight = {
  outer: HTMLElement
  inner: HTMLElement
  col: HTMLElement
  w: number
  h: number
  label: Label
  head: Header
  flat: boolean
  goal: 0 | 1
  /** Along the arc, 0 strip .. 1 header, and the swing, same range. */
  p: number
  v: number
  turn: number
  turnV: number
  /** Middle of the strip, and start of the open panel, along the row, px. */
  home: number
  at: number
  /** Its column's live [start, end] along the row, px. */
  own: [number, number]
}

const OUT = { omega: 12, zeta: 0.92, turnOmega: 15, turnZeta: 0.88 }
/** The one going home gets out of the way of the one arriving. */
const BACK = { omega: 13, zeta: 0.95, turnOmega: 15, turnZeta: 0.92 }
const BEND = 0.17
/** How much it comes toward the viewer on the way over. */
const SWELL = 0.12
/** How far it leans into its own speed. */
const SKEW_MAX = 3
const SKEW_GAIN = 0.6

/** Control point for a quadratic arc from s to t, bowed toward the top. */
export function arcControl(s: Pt, t: Pt, bend: number): Pt {
  const dx = t.x - s.x
  const dy = t.y - s.y
  const dist = Math.hypot(dx, dy) || 1
  let px = -dy / dist
  let py = dx / dist
  if (py > 0) {
    px = -px
    py = -py
  }
  return { x: (s.x + t.x) / 2 + px * dist * bend, y: (s.y + t.y) / 2 + py * dist * bend }
}

/** Runs on past either end, which is how an overshoot follows the arc. */
export function quadPoint(s: Pt, c: Pt, t: Pt, p: number): Pt {
  const q = 1 - p
  return { x: q * q * s.x + 2 * q * p * c.x + p * p * t.x, y: q * q * s.y + 2 * q * p * c.y + p * p * t.y }
}

export const scaleBetween = (fromPx: number, toPx: number) => (toPx > 0 ? fromPx / toPx : 1)

/** The lettering's own box: the element is stretched down the strip. */
function textBox(el: Element): DOMRect | null {
  const range = document.createRange()
  range.selectNodeContents(el)
  const r = range.getBoundingClientRect?.()
  return r && r.width > 0 && r.height > 0 ? r : null
}

export function measureLabel(col: HTMLElement): Label | null {
  const el = col.querySelector<HTMLElement>('.strip-name')
  const box = el && textBox(el)
  if (!el || !box) return null
  const at = col.getBoundingClientRect()
  const cs = getComputedStyle(el)
  return {
    text: (el.textContent ?? '').trim(),
    x: box.left + box.width / 2 - at.left,
    y: box.top + box.height / 2 - at.top,
    fontPx: parseFloat(cs.fontSize) || 25.6,
    shadow: cs.textShadow,
  }
}

export function measureHeader(panel: HTMLElement): Header | null {
  const el = panel.querySelector<HTMLElement>('.panel-brand h2')
  if (!el) return null
  // Offsets, not client rects: they ignore whatever transform the panel is wearing.
  let x = el.offsetWidth / 2
  let y = el.offsetHeight / 2
  for (let n: HTMLElement | null = el; n && n !== panel; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft
    y += n.offsetTop
  }
  const cs = getComputedStyle(el)
  const pre = getComputedStyle(el, '::before')
  const raw = pre?.content ?? ''
  const before = /^["'].*["']$/.test(raw) ? raw.slice(1, -1) : ''
  return {
    el,
    text: (el.textContent ?? '').trim(),
    x,
    y,
    skin: {
      css: {
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        letterSpacing: cs.letterSpacing,
        lineHeight: cs.lineHeight,
        color: cs.color,
        textTransform: cs.textTransform,
      },
      before,
      beforeColor: pre?.color ?? '',
      fontPx: parseFloat(cs.fontSize) || 22.4,
    },
  }
}

export function launchName(
  host: HTMLElement,
  col: HTMLElement,
  label: Label,
  head: Header,
  o: { p: 0 | 1; home: number; at: number; own: [number, number]; flat: boolean },
): NameFlight | null {
  const outer = document.createElement('div')
  outer.className = 'unfold-ghost'
  const inner = document.createElement('span')
  if (head.skin.before) {
    const prefix = document.createElement('span')
    prefix.textContent = head.skin.before
    prefix.style.color = head.skin.beforeColor
    inner.append(prefix)
  }
  inner.append(head.text || label.text)
  outer.append(inner)
  Object.assign(outer.style, head.skin.css)
  host.append(outer)
  const r = outer.getBoundingClientRect()
  if (!(r.width > 0 && r.height > 0)) {
    outer.remove()
    return null
  }
  const f: NameFlight = { outer, inner, col, w: r.width, h: r.height, label, head, flat: o.flat, goal: o.p === 1 ? 0 : 1, p: o.p, v: 0, turn: o.p, turnV: 0, home: o.home, at: o.at, own: o.own }
  aimName(f, f.goal)
  pose(f)
  return f
}

const stripName = (f: NameFlight) => f.col.querySelector<HTMLElement>('.strip-name')

/** Head for the header (1) or the strip (0). The real names hide, but stay focusable. */
export function aimName(f: NameFlight, goal: 0 | 1): void {
  f.goal = goal
  f.head.el.style.opacity = '0'
  stripName(f)?.style.setProperty('opacity', '0')
}

/** The copy is taken away and the real name shown, in one go. */
export function landName(f: NameFlight): void {
  f.outer.remove()
  f.head.el.style.opacity = ''
  stripName(f)?.style.removeProperty('opacity')
}

/**
 * One step of the flight; true once it has arrived. `at` is where the panel stands along the row,
 * `own` where its column is right now: a name rides on its own texture, never ahead of it. */
export function moveName(f: NameFlight, dt: number, at: number, own: [number, number]): boolean {
  const s = f.goal === 1 ? OUT : BACK
  f.at = at
  f.own = own
  const n = Math.max(1, Math.ceil(dt / 0.004))
  const h = dt / n
  for (let i = 0; i < n; i++) {
    f.v += (-s.omega * s.omega * (f.p - f.goal) - 2 * s.zeta * s.omega * f.v) * h
    f.p += f.v * h
    // Swings toward where it is on its way, rather than straight to the end.
    const turnTo = f.goal === 1 ? Math.min(1, f.p * 1.15) : Math.max(0, f.p * 1.15 - 0.15)
    f.turnV += (-s.turnOmega * s.turnOmega * (f.turn - turnTo) - 2 * s.turnZeta * s.turnOmega * f.turnV) * h
    f.turn += f.turnV * h
  }
  pose(f)
  const near = Math.abs(f.p - f.goal) < 0.001 && Math.abs(f.v) < 0.03
  return near && (f.flat || (Math.abs(f.turn - f.goal) < 0.005 && Math.abs(f.turnV) < 0.12))
}

function pose(f: NameFlight): void {
  const from: Pt = f.flat ? { x: f.label.x, y: f.home } : { x: f.home, y: f.label.y }
  const to: Pt = f.flat ? { x: f.head.x, y: f.at + f.head.y } : { x: f.at + f.head.x, y: f.head.y }
  // A stack is narrow: there the arc only leans in from the edge.
  const pt = quadPoint(from, f.flat ? { x: Math.max(from.x, to.x) + 26, y: (from.y + to.y) / 2 } : arcControl(from, to, BEND), to, f.p)
  const k = scaleBetween(f.label.fontPx, f.head.skin.fontPx)
  const mid = Math.sin(Math.PI * Math.max(0, Math.min(1, f.p)))
  const scale = k + (1 - k) * f.p + SWELL * mid
  const upright = Math.max(0, Math.min(1, f.turn))
  const half = (f.flat ? f.h : f.h + (f.w - f.h) * upright) / 2 + 6
  const axis = f.flat ? 'y' : 'x'
  const [a, b] = f.own
  pt[axis] = b - a < half * 2 ? (a + b) / 2 : Math.max(a + half, Math.min(b - half, pt[axis]))
  const angle = f.flat ? 0 : -90 * (1 - f.turn)
  // Leans into its own speed.
  const skew = Math.max(-SKEW_MAX, Math.min(SKEW_MAX, f.v * (to.x < from.x ? SKEW_GAIN : -SKEW_GAIN)))
  f.outer.style.transform = `translate3d(${(pt.x - f.w / 2).toFixed(2)}px, ${(pt.y - f.h / 2).toFixed(2)}px, 0)`
  // The strip's halo belongs to the strip: anywhere else it is a smudge.
  const halo = f.p < 0.04 ? f.label.shadow : 'none'
  if (f.outer.style.textShadow !== halo) f.outer.style.textShadow = halo
  f.inner.style.transform = `rotate(${angle.toFixed(2)}deg) skewX(${skew.toFixed(2)}deg) scale(${scale.toFixed(4)})`
}
