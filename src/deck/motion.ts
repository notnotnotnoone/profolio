import { CLOSED_WIDTH, openWidth, PANEL_COUNT, PANEL_INDICES, type DeckState, type PanelIndex } from './deckState'
import { atRest, columnSpan, leanFor, openRect, resizeRow, restingRow, stepRow, stripSize, throwRow, type Row } from './columns'
import { aimName, landName, launchName, measureHeader, measureLabel, moveName, type Label, type NameFlight } from './names'
import { landStrip, playContent, type Sweep } from './unfold'
import type { Seam } from '../gl/seams'

/**
 * The deck in motion. One clock moves the columns (columns.ts), and everything else hangs off where
 * they are: the texture that covers an opening panel and closes over a leaving one (PanelCover draws
 * it), the project name in flight, the strips' labels swaying behind. Nothing here is on a timer of
 * its own, so a switch in the middle of another just changes where things are headed.
 *
 * One per deck, kept in this module because the pieces that need it (Deck, PanelCover, the strips'
 * Layer) are siblings that must agree within a frame. Each frame is computed once, by whoever asks first.
 */

/** Seconds for a cover to tear away, and for a leaving panel's texture to close over it again. */
export const TEAR_S = 0.62
export const HEAL_S = 0.26
/** The tear starts once the column is this far open: early enough to carry the sweep's speed on. */
const TEAR_FROM = 0.72
/** How far a leaving panel drifts along with the sweep (fraction of the distance swept). */
const DRIFT = 0.3
/** Longest step taken in one frame: a stall pauses the motion instead of skipping it. */
const MAX_DT = 1 / 20

/** Furthest a seam strays over the panel beside it: its bow, swinging, and its ripple. */
export const CROSS_PX = 120

/** Furthest a strip's lettering swings behind its column, and how quickly it settles. */
const SWAY_MAX = 6
const SWAY_GAIN = 0.008
const SWAY_DAMPING = 34

/** A column's texture, standing in front of its panel. */
export type Sheet = {
  index: PanelIndex
  /** 0 whole .. 1 gone. */
  tear: number
  /** Live box in the deck, px. */
  rect: [number, number, number, number]
  /** Where the tear starts from, along the row, px. */
  origin: number
  /** How far the tear has to go, px. */
  reach: number
  /** Texture shift along the row relative to the column's start, px. */
  slide: number
  vivid: number
  /** 1 = the strip keeps its quiet centre line, 0 = full texture everywhere. */
  calm: number
  /** Sway of the texture, px (same as the label's). */
  sway: number
  /** Where it was struck (px in the texture), how twisted it still is from the pointer's dwell, and how far the shock has run (0..1). */
  struck: [number, number]
  twist: number
  burst: number
  /** It lies under the opening panel's sheet, which drops its overhang as it tears. */
  under: boolean
  /** Only this stretch of the row is drawn (px). */
  only?: [number, number]
}

type Column = {
  el: HTMLElement
  /** 0 = covered, 1 = uncovered; eased into Sheet.tear. */
  p: number
  rate: number
  /** The panel's content is mounted and on view (open, or leaving and not covered yet). */
  content: boolean
  /** The content still has to play its entrance. */
  waiting: boolean
  origin: number
  dir: Sweep
  /** Texture origin along the row, and its speed. */
  tex: number
  texV: number
  calm: number
  drift: number
  sway: number
  swayV: number
  struck: [number, number]
  twist: number
  burst: number
  label: Label | null
  name: NameFlight | null
}

const settle = (dt: number, tau: number) => 1 - Math.exp(-dt / tau)
/** Leaves fast, so the tear carries on the sweep's momentum, and eases out. Reversed, it slams shut. */
export const tearAt = (p: number) => 1 - (1 - p) ** 1.55

export class DeckMotion {
  readonly indices: readonly PanelIndex[]
  constructor(readonly count: number = PANEL_COUNT) {
    this.indices = PANEL_INDICES.slice(0, count)
  }

  private deck: HTMLElement | null = null
  private ghosts: HTMLElement | null = null
  private cols: Column[] = []
  private state: DeckState | null = null
  private onRest: (() => void) | null = null
  private raf = 0
  private last = 0
  private draws = new Set<(now: number) => void>()
  private at: number | null = null
  private held: PanelIndex | null = null
  private dwell: { strip: PanelIndex; k: number } | null = null
  /** The latest dwell, over or not: opening is what ends one. */
  private lastDwell: { strip: PanelIndex | null; k: number } = { strip: null, k: 0 }
  private row: Row | null = null
  private stack = false
  private cross = 0
  private written = false

  /** Ink strength per strip, kept here so a strip and its cover always agree. */
  vivid: number[] = PANEL_INDICES.map(() => 0)
  /** Last frame's wavy edges (the strips' Layer works them out). */
  seams: Seam[] = []
  /** Where across the seams the last strip was struck, px: they bow most there. */
  impact = 400
  private pointer: { x: number; y: number } | null = null
  /** 0 while the deck is thrown or booting, easing to 1 at rest: how much idle life the textures show. */
  life = 0
  /** Set when there is a cover to draw. Without one the content plays in at once. */
  hasCover = false

  get active() {
    return this.raf !== 0
  }
  /** Columns are being thrown: heavy extras can wait. */
  get busy() {
    return this.row?.thrown ?? false
  }

  attach(deck: HTMLElement, ghosts: HTMLElement | null, onRest: () => void): () => void {
    this.deck = deck
    this.ghosts = ghosts
    this.onRest = onRest
    return () => {
      if (this.deck !== deck) return
      cancelAnimationFrame(this.raf)
      this.raf = 0
      this.cols.forEach((c) => c.name && landName(c.name))
      this.release()
      this.deck = this.ghosts = this.onRest = this.row = this.state = null
      this.cols = []
      this.draws.forEach((d) => d(performance.now()))
    }
  }

  /** Runs `draw` after every step while anything moves. */
  onFrame(draw: (now: number) => void): () => void {
    this.draws.add(draw)
    return () => void this.draws.delete(draw)
  }

  /** The closed strips' lettering, read before a switch replaces it. */
  readLabels(): Partial<Record<PanelIndex, Label>> {
    const out: Partial<Record<PanelIndex, Label>> = {}
    this.deck?.querySelectorAll<HTMLElement>('[data-strip-index]').forEach((el) => {
      const label = measureLabel(el)
      if (label) out[Number(el.dataset.stripIndex) as PanelIndex] = label
    })
    return out
  }

  /**
   * The deck has just been committed in state `next`. Puts everything back where it was a moment ago
   * and sets it moving. Returns false when there is nothing to animate (no layout yet).
   */
  switchTo(prev: DeckState, next: DeckState, labels: Partial<Record<PanelIndex, Label>>): boolean {
    const deck = this.deck
    if (!deck) return false
    const els = Array.from(deck.querySelectorAll<HTMLElement>('.deck-col'))
    const box = deck.getBoundingClientRect()
    if (els.length !== this.count || !(box.width > 0 && box.height > 0)) return false
    const stack = deck.dataset.layout === 'stack'
    const size = stack ? box.height : box.width
    const strip = stripSize(size, stack)
    if (!this.row || this.stack !== stack) {
      this.row = restingRow(prev, size, strip, this.count)
      this.cols = []
    } else if (this.row.size !== size) resizeRow(this.row, size, strip, prev)
    this.stack = stack
    this.cross = stack ? box.width : box.height
    if (this.cols.length === 0) this.cols = els.map((el, i) => this.column(el, prev.phase === 'open' && prev.open === i))
    const row = this.row
    const before = this.indices.map((i) => columnSpan(row, i))
    throwRow(row, next)
    this.state = next

    this.indices.forEach((i) => {
      const c = this.cols[i]
      c.el = els[i]
      const [start, span] = before[i]
      if (labels[i]) c.label = labels[i]!
      const opens = next.phase === 'open' && next.open === i
      const was = prev.phase === 'open' && prev.open === i
      if (opens) {
        if (!c.content) {
          c.waiting = true
          c.p = 0
          c.rate = 0
          c.tex = start
          c.texV = 0
        }
        c.content = true
        // The blow lands under the pointer, or dead centre from the keyboard.
        const p = this.pointer
        const along = p ? (stack ? p.y : p.x) : -1
        const hit = p !== null && along >= start && along <= start + span
        this.impact = hit ? (stack ? p.x : p.y) : this.cross / 2
        if (c.p < 0.5) {
          const a = (hit ? along : start + span / 2) - c.tex
          c.struck = stack ? [this.impact, a] : [a, this.impact]
          c.burst = 0
          c.twist = this.lastDwell.strip === i ? this.lastDwell.k : 0
        }
        // Uncovers from where the strip stood, the way the column grew.
        const [os, oe] = openRect(i, size, strip, this.count)
        if (c.p < 0.03) {
          c.origin = Math.max(os, Math.min(oe, start + span / 2))
          const mid = (c.origin - os) / (oe - os)
          c.dir = prev.phase === 'boot' ? 0 : mid < 0.5 ? 1 : -1
        }
        this.panelOf(c)?.style.removeProperty('visibility')
        this.fly(i, c, prev, 1)
      } else {
        if (was) {
          // Closes from its own far side in, to meet the sweep.
          if (c.p > 0.97) {
            c.origin = next.phase === 'open' ? (next.open > i ? start + span : start) : start + span / 2
            c.tex = start
          }
          c.waiting = false
        }
        if (c.content || c.name) {
          const label = measureLabel(els[i])
          if (label) c.label = label
          this.fly(i, c, prev, 0)
        }
      }
    })
    this.write()
    this.wake()
    this.draws.forEach((d) => d(performance.now()))
    if (!this.hasCover) this.cols.forEach((c, i) => this.reveal(c, i as PanelIndex))
    return true
  }

  private column(el: HTMLElement, open: boolean): Column {
    return { el, p: open ? 1 : 0, rate: 0, content: open, waiting: false, origin: 0, dir: 0, tex: 0, texV: 0, calm: open ? 0 : 1, drift: 0, sway: 0, swayV: 0, struck: [0, 0], twist: 0, burst: 1, label: null, name: null }
  }

  private conceal(c: Column) {
    const panel = this.panelOf(c)
    if (panel && panel.style.visibility !== 'hidden') panel.style.visibility = 'hidden'
  }

  private panelOf(c: Column) {
    return c.el.querySelector<HTMLElement>('.deck-panel > .panel')
  }

  /** Send a project's name to the header (1) or back to its strip (0), from wherever it is. */
  private fly(i: PanelIndex, c: Column, prev: DeckState, goal: 0 | 1) {
    const row = this.row!
    if (!c.name && this.ghosts && c.label) {
      const panel = this.panelOf(c)
      const head = panel && measureHeader(panel)
      if (!head) return
      const was = restingRow(prev, row.size, row.strip, this.count)
      const [s, w] = columnSpan(was, i)
      const home = goal === 1 ? s + w / 2 : this.slot(i)
      const [at] = openRect(i, row.size, row.strip, this.count)
      c.name = launchName(this.ghosts, c.el, c.label, head, { p: goal === 1 ? 0 : 1, home, at, own: [s, s + w], flat: this.stack })
    }
    if (c.name) aimName(c.name, goal)
  }

  /** Middle of the place a closed column is headed for. */
  private slot(i: PanelIndex): number {
    const g = this.row!.goal
    const a = i === 0 ? 0 : g[i - 1]
    const b = i === this.count - 1 ? this.row!.size : g[i]
    return (a + b) / 2
  }

  /** Let the content land, timed to the edge of the texture as it passes. */
  private reveal(c: Column, i: PanelIndex) {
    if (!c.waiting) return
    c.waiting = false
    const panel = this.panelOf(c)
    if (!panel || !this.row) return
    const [os, oe] = openRect(i, this.row.size, this.row.strip, this.count)
    playContent(panel, { axis: this.stack ? 'y' : 'x', from: (c.origin - os) / (oe - os), dir: c.dir, tear: TEAR_S * 1000 })
  }

  // ---- pointer ----
  /** Pointer position in the deck (px), or null when it is away from it. */
  point(p: { x: number; y: number } | null) {
    this.pointer = p
    const at = p && !this.stack ? p.x : null
    const near = (v: number | null) => {
      if (v === null || !this.row || this.state?.phase !== 'open') return null
      const open = this.state.open
      const edge = openRect(open, this.row.size, this.row.strip, this.count)
      return v > edge[0] + this.row.strip * 1.6 && v < edge[1] - this.row.strip * 1.6 ? null : v
    }
    if (at !== null && !this.row) this.adopt()
    const next = near(at)
    if (next === this.at) return
    this.at = next
    this.wake()
  }
  press(strip: PanelIndex | null) {
    if (this.held === strip) return
    this.held = strip
    if (!this.row) this.adopt()
    this.wake()
  }
  /** How long a hover has dwelt on a strip (0..1), from the input layer. */
  linger(strip: PanelIndex | null, k: number) {
    if (strip === null && !this.dwell) return
    if (strip !== null) this.lastDwell = { strip, k }
    this.dwell = strip === null ? null : { strip, k }
    if (!this.row) this.adopt()
    if (!this.active) this.wake()
  }
  /** Note the settled state, so there is a row to lean before the first switch. */
  rest(state: DeckState) {
    if (!this.row) this.state = state
  }
  private adopt() {
    const deck = this.deck
    if (!deck || !this.state) return
    const box = deck.getBoundingClientRect()
    const els = Array.from(deck.querySelectorAll<HTMLElement>('.deck-col'))
    if (els.length !== this.count || !(box.width > 0)) return
    this.stack = deck.dataset.layout === 'stack'
    const size = this.stack ? box.height : box.width
    this.cross = this.stack ? box.width : box.height
    this.row = restingRow(this.state, size, stripSize(size, this.stack), this.count)
    this.cols = els.map((el, i) => this.column(el, this.state!.phase === 'open' && this.state!.open === i))
  }
  resize() {
    const deck = this.deck
    if (!deck || !this.row || !this.state) return
    const box = deck.getBoundingClientRect()
    const stack = deck.dataset.layout === 'stack'
    const size = stack ? box.height : box.width
    if (!(size > 0)) return
    this.cross = stack ? box.width : box.height
    if (stack !== this.stack) {
      // Turned from a row into a stack (or back): nothing carries over.
      this.stack = stack
      this.cols.forEach((c) => c.name && landName(c.name))
      this.cols.forEach((c) => (c.name = null))
      this.row = restingRow(this.state, size, stripSize(size, stack), this.count)
      this.row.thrown = true
      this.wake()
      return
    }
    if (Math.abs(size - this.row.size) > 0.01) resizeRow(this.row, size, stripSize(size, stack), this.state)
  }

  // ---- the clock ----
  private wake() {
    if (this.raf || !this.row || typeof requestAnimationFrame !== 'function') return
    this.last = 0
    const loop = (now: number) => {
      this.tick(now)
      this.draws.forEach((d) => d(now))
      this.raf = this.row && !this.quiet() ? requestAnimationFrame(loop) : 0
      if (!this.raf) this.finish()
    }
    this.raf = requestAnimationFrame(loop)
  }

  private quiet() {
    const r = this.row!
    return !r.thrown && !this.dwell && atRest(r) && this.cols.every((c) => !c.name && Math.abs(c.sway) < 0.05 && Math.abs(c.swayV) < 1 && (c.content ? c.p >= 1 : true))
  }

  /** Advances to the frame at `now` (a rAF timestamp). Safe to call from several loops. */
  tick(now: number): void {
    const row = this.row
    const state = this.state
    if (!row || !state || !this.raf || now <= this.last) return
    const dt = this.last ? Math.min(MAX_DT, (now - this.last) / 1000) : 1 / 120
    this.last = now
    row.lean = leanFor(state, row, this.at, this.held, this.dwell)
    const mid = this.indices.map((i) => columnSpan(row, i)).map(([s, w]) => s + w / 2)
    stepRow(row, dt)

    this.indices.forEach((i) => {
      const c = this.cols[i]
      const [start, span] = columnSpan(row, i)
      const open = state.phase === 'open' && state.open === i
      const [os, oe] = openRect(i, row.size, row.strip, this.count)
      const opened = (span - row.strip) / (oe - os - row.strip)

      // The cover: holds while the column is thrown open, then tears; on a leaving panel it closes.
      const want = open ? (opened > TEAR_FROM || c.rate > 0.1 || (c.p > 0.03 && opened > 0.3) ? 1 / TEAR_S : 0) : row.wind > 0 ? 0 : -1 / HEAL_S
      c.rate += (want - c.rate) * settle(dt, 0.04)
      if (c.content) {
        const p0 = c.p
        c.p = Math.max(0, Math.min(1, c.p + c.rate * dt))
        if (open && p0 === 0 && c.p > 0) this.reveal(c, i)
        if (c.p === 0 || c.p === 1) c.rate = 0
        // Out of sight under its whole texture. Its demo still runs, and repainting that was the
        // dearest thing in a switch.
        if (!open && c.p === 0) this.conceal(c)
      }
      // The quiet centre line is for a strip's lettering: across a wide column it is just a stripe.
      const quiet = open ? 0 : 1 - Math.max(0, Math.min(1, span / row.size / 0.25 - 1.05))
      c.calm += (quiet - c.calm) * settle(dt, open ? 0.1 : 0.05)

      // The texture is carried by the column's leading edge and slides on when that stops.
      const v = i > 0 ? row.v[i - 1] : 0
      const w = i < this.count - 1 ? row.v[i] : 0
      if (open) {
        const lead = c.dir < 0 ? v : c.dir > 0 ? w : 0
        if (lead * c.texV <= 0 || Math.abs(lead) > Math.abs(c.texV)) c.texV += (lead - c.texV) * settle(dt, 0.02)
        else c.texV += (lead - c.texV) * settle(dt, 0.2)
        c.tex += c.texV * dt
      } else {
        const off = c.tex - start
        c.tex = start + off * (1 - settle(dt, 0.05))
        c.texV = 0
      }
      c.burst = Math.min(1, c.burst + dt / 0.75)
      c.twist = c.twist < 0.01 ? 0 : c.twist * (1 - settle(dt, 0.12))
      c.drift += ((c.content && !open ? DRIFT : 0) - c.drift) * settle(dt, 0.09)

      // Covered: the panel underneath can go, and its strip's label swings in.
      if (c.content && !open && c.p === 0 && c.calm > 0.93 && Math.abs(c.tex - start) < 1.5) {
        c.content = false
        landStrip(c.el, c.name !== null)
      }

      // Labels hang behind their column like something on a string: a short, well-damped lean.
      const mv = (start + span / 2 - mid[i]) / dt
      const to = open ? 0 : Math.max(-SWAY_MAX, Math.min(SWAY_MAX, -mv * SWAY_GAIN))
      c.swayV += ((to - c.sway) * 420 - c.swayV * SWAY_DAMPING) * dt
      c.sway += c.swayV * dt

      if (c.name) {
        // Its strip end is wherever the strip is or will be, but always on its own column.
        const inset = Math.min(row.strip, span) / 2
        const home = open ? c.name.home : c.name.home + (this.slot(i) - c.name.home) * settle(dt, 0.05)
        c.name.home = Math.max(start + inset, Math.min(start + span - inset, home))
        if (moveName(c.name, row.wind > 0 ? 0 : dt, os, [start, start + span])) {
          landName(c.name)
          c.name = null
        }
      }
    })

    const straight = this.seams.every((s) => Math.abs(s.bend ?? 0) < 1.5)
    if (row.thrown && straight && atRest(row) && this.cols.every((c, i) => !c.name && (c.content ? c.p >= 1 : true) && (!c.content || (state.phase === 'open' && state.open === i)))) {
      row.thrown = false
      row.x = [...row.goal]
      row.v = row.v.map(() => 0)
      this.onRest?.()
    }
    this.write()
  }

  /** Puts the row on the page. Only the columns' sizes change; the panels inside keep theirs. */
  private write() {
    const row = this.row!
    this.written = true
    this.indices.forEach((i) => {
      const c = this.cols[i]
      const [start, span] = columnSpan(row, i)
      const s = c.el.style
      if (this.stack) s.flex = `0 0 ${span.toFixed(2)}px`
      else {
        s.minWidth = '0'
        s.flexBasis = `${span.toFixed(2)}px`
      }
      const panel = this.panelOf(c)
      if (panel && c.content) {
        const [os, oe] = openRect(i, row.size, row.strip, this.count)
        const size = oe - os
        // Stands at its own place in the deck while the column's edges pass over it, drifting with
        // the sweep if it is on its way out, and stretched if the column is thrown wider than it.
        const at = os + (start - os + (start + span - oe)) * c.drift
        const under = Math.max(0, at - start)
        const over = Math.max(0, start + span - (at + size))
        const move = at - under - start
        const scale = (size + under + over) / size
        panel.style.transform =
          Math.abs(move) < 0.01 && Math.abs(scale - 1) < 1e-5
            ? ''
            : this.stack
              ? `translate3d(0, ${move.toFixed(2)}px, 0) scaleY(${scale.toFixed(5)})`
              : `translate3d(${move.toFixed(2)}px, 0, 0) scaleX(${scale.toFixed(5)})`
      }
      const label = c.el.querySelector<HTMLElement>('.strip')
      const off = c.sway + this.bowed(i)
      if (label) label.style.translate = Math.abs(off) < 0.05 ? '' : this.stack ? `0 ${off.toFixed(2)}px` : `${off.toFixed(2)}px 0`
    })
  }

  /** How far a strip's lettering is carried by its two bowed edges (it stands low, off the deepest point). */
  private bowed(i: PanelIndex): number {
    if (this.stack) return 0
    return this.seams.reduce((sum, s) => sum + (s.left === i || s.right === i ? (s.bend ?? 0) * 0.28 : 0), 0)
  }

  /** Hands the settled layout back to the stylesheet. */
  private release() {
    if (!this.written) return
    this.written = false
    this.cols.forEach((c) => {
      c.el.style.minWidth = ''
      if (this.stack) c.el.style.flex = ''
      const panel = this.panelOf(c)
      if (panel) panel.style.transform = ''
      const label = c.el.querySelector<HTMLElement>('.strip')
      if (label) label.style.translate = ''
    })
    if (!this.stack && this.state) {
      const s = this.state
      this.cols.forEach((c, i) => {
        c.el.style.flexBasis = `${s.phase === 'boot' ? 100 / this.count : i === s.open ? openWidth(this.count) : CLOSED_WIDTH}%`
      })
    }
  }

  private finish() {
    // Leaning on the pointer is a resting pose too, but one the stylesheet doesn't know.
    if (this.row && this.row.lean.every((l) => l === 0)) this.release()
  }

  // ---- what the textures need ----
  /** The cover is up, and draws whatever crosses the panels, seams included. */
  get covering() {
    return this.busy && this.hasCover && !this.stack
  }
  /** A sheet stands where this strip would be, so there is no strip to see. */
  sheeted(i: PanelIndex): boolean {
    return this.hasCover && (this.cols[i]?.content ?? false)
  }

  sway(i: PanelIndex): number {
    return this.cols[i]?.sway ?? 0
  }

  /** From where a tear starts to the farther side of the panel. */
  private reach(i: PanelIndex, c: Column): number {
    const [os, oe] = openRect(i, this.row!.size, this.row!.strip, this.count)
    return Math.max(1, c.origin - os, oe - c.origin)
  }

  sheets(): Sheet[] {
    const row = this.row
    const state = this.state
    if (!row || !state) return []
    const out: Sheet[] = this.crossings()
    this.indices.forEach((i) => {
      const c = this.cols[i]
      if (!c.content || c.p >= 1) return
      const [start, span] = columnSpan(row, i)
      const rect: Sheet['rect'] = this.stack ? [0, start, this.cross, span] : [start, 0, span, this.cross]
      out.push({ index: i, tear: tearAt(c.p), rect, origin: c.origin, reach: this.reach(i, c), slide: c.tex - start, vivid: this.vivid[i], calm: c.calm, sway: c.sway, struck: c.struck, twist: c.twist, burst: c.burst, under: !(state.phase === 'open' && state.open === i) })
    })
    // The opening panel's texture goes over the ones closing.
    return out.sort((a, b) => Number(a.index === state.open) - Number(b.index === state.open))
  }

  /** The parts of plain strips that bow out over a panel on view. */
  private crossings(): Sheet[] {
    const row = this.row!
    if (!this.covering) return []
    const out: Sheet[] = []
    for (const s of this.seams) {
      if (s.amp === 0 && !s.bend) continue
      for (const [over, i] of [[s.left, s.right], [s.right, s.left]] as const) {
        const c = this.cols[over]
        if (!c.content || this.cols[i].content) continue
        const [start, span] = columnSpan(row, i)
        const only: Sheet['only'] = over < i ? [start - CROSS_PX, start] : [start + span, start + span + CROSS_PX]
        out.push({ index: i, tear: 0, rect: [start, 0, span, this.cross], origin: 0, reach: 1, slide: 0, vivid: this.vivid[i], calm: 1, sway: this.cols[i].sway, struck: [0, 0], twist: 0, burst: 1, under: false, only })
      }
    }
    return out
  }

  get axis(): 'x' | 'y' {
    return this.stack ? 'y' : 'x'
  }

  /** Vivid and idle life, stepped once a frame by the strips' Layer. */
  breathe(dt: number, hot: boolean[]) {
    const awake = this.state?.phase === 'open'
    this.indices.forEach((i) => {
      const covering = this.cols[i]?.content ?? false
      const opening = awake && this.state!.open === i
      const goal = opening || hot[i] ? 1 : awake ? 0.35 : 0
      // A cover on its way to being a strip is already as quiet as one when it gets there.
      this.vivid[i] += (goal - this.vivid[i]) * settle(dt, covering && !opening ? 0.09 : 0.13)
    })
    this.life += ((awake && !this.busy ? 1 : 0) - this.life) * settle(dt, this.busy || !awake ? 0.1 : 1.2)
    // The drift costs three noises a pixel: none of them for a hundredth of a pixel.
    if (this.busy && this.life < 0.02) this.life = 0
  }
}

export const deckMotion = new DeckMotion()
/** The Token Suite's own deck of three, further down the page. */
export const suiteMotion = new DeckMotion(3)
