/**
 * What lands on a panel once its texture tears away, and on a strip once it has closed. The tear
 * passes over the panel from where the strip stood, and each thing arrives as its edge goes by, still
 * travelling the way the sweep was. They move like what they are: the copy slips in, the logo slides
 * over, the buttons drop, the stage comes forward, the spine is drawn. Springs are tightly damped so
 * every piece settles in one motion. WAAPI transforms only; every animation lets go when it is done.
 */

/** Which way the panel is uncovered along the row: -1 toward the start, 1 toward the end, 0 both. */
export type Sweep = -1 | 0 | 1

export type Reveal = {
  axis: 'x' | 'y'
  /** Where across the panel the tear starts, 0..1. */
  from: number
  dir: Sweep
  /** How long the tear takes, ms. */
  tear: number
}

/** Where a damped spring let go at 0 is at time t (s), heading for 1. */
export function springAt(t: number, omega: number, zeta: number): number {
  if (zeta >= 1) return 1 - Math.exp(-omega * t) * (1 + omega * t)
  const wd = omega * Math.sqrt(1 - zeta * zeta)
  return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t))
}

type Spring = { easing: string; duration: number }

/** The spring as a CSS easing, run until it is within half a percent. */
export function spring(omega: number, zeta: number): Spring {
  const s = 5.3 / (omega * Math.min(1, zeta))
  const N = 40
  const at = Array.from({ length: N + 1 }, (_, i) => (i === N ? 1 : springAt((s * i) / N, omega, zeta)))
  return { easing: `linear(${at.map((v) => v.toFixed(4)).join(', ')})`, duration: Math.round(s * 1000) }
}

/** Tightly damped: each piece settles in one motion with only a hair of give. */
const SPRINGS = {
  skid: spring(12, 0.92),
  trail: spring(12, 0.95),
  roll: spring(12, 0.9),
  drop: spring(16, 0.9),
  heavy: spring(11, 0.95),
  draw: spring(10, 0.88),
  sway: spring(12, 0.92),
}

/** How far each thing travels, and how much it squashes, skews or spins on the way. */
const TRAVEL = {
  spineY: 14,
  spineSquash: 1.05,
  logoX: 24,
  logoTurn: 16,
  btnRowY: 14,
  btnStackY: 10,
  btnSquashX: 0.98,
  btnSquashY: 1.03,
  hookX: 44,
  hookLean: 0,
  textX: 36,
  textLean: 0,
  extraX: 24,
  specBase: 24,
  specStep: 8,
  stageX: 24,
  stageStackY: 10,
  stageScale: 0.98,
  footerY: 8,
  indexY: 10,
}

export function canAnimate(): boolean {
  return typeof Element !== 'undefined' && typeof (Element.prototype as Element & { animate?: unknown }).animate === 'function'
}

function run(el: Element | null | undefined, frames: Keyframe[], timing: KeyframeAnimationOptions): void {
  if (!el || !canAnimate()) return
  let a: Animation
  try {
    a = el.animate(frames, { fill: 'both', ...timing })
  } catch {
    // An older browser without linear() easings.
    a = el.animate(frames, { fill: 'both', ...timing, easing: 'cubic-bezier(0.22, 1.2, 0.36, 1)' })
  }
  a.addEventListener('finish', () => a.cancel(), { once: true })
}

/** Out of sight only until it is due, then solid almost at once: the movement is the entrance. */
const appear = (el: Element, delay: number, ms = 110) => run(el, [{ opacity: 0 }, { opacity: 1 }], { delay, duration: ms, easing: 'linear' })

export function playContent(panel: HTMLElement, r: Reveal): void {
  const box = panel.getBoundingClientRect()
  const W = panel.offsetWidth || box.width || 1
  const H = panel.offsetHeight || box.height || 1
  const row = r.axis === 'x'
  // Which way things are carried at a given place, and when the tear gets there.
  const reach = Math.max(r.from, 1 - r.from)
  const place = (el: Element) => {
    const b = el.getBoundingClientRect()
    const at = row ? (b.left + b.width / 2 - box.left) / W : (b.top + b.height / 2 - box.top) / H
    const d = Math.max(0, Math.min(1, at)) - r.from
    return { dir: r.dir || Math.sign(d) || 1, delay: Math.min(1, Math.abs(d) / reach) * r.tear * 0.5 }
  }
  const S = SPRINGS
  const T = TRAVEL
  const move = (px: number) => (row ? `translate3d(${px.toFixed(1)}px, 0, 0)` : `translate3d(0, ${px.toFixed(1)}px, 0)`)
  // A phone's column is short: less travel, and nothing starts below its place (it would scroll).
  const far = row ? 1 : 0.3
  const q = (s: string) => Array.from(panel.querySelectorAll<HTMLElement>(s))
  const lean = (dir: number, deg: number) => (row && deg ? ` skewX(${(dir * deg).toFixed(1)}deg)` : '')

  // Read everything first, then start everything: one layout, not one per element.
  const plan: Array<() => void> = []
  const add = (el: HTMLElement, f: (p: { dir: number; delay: number }) => void) => {
    const p = place(el)
    plan.push(() => f(p))
  }

  q('.panel-spine span').forEach((el) =>
    add(el, ({ delay }) => {
      appear(el, delay)
      run(el, [{ transform: `translateY(-${T.spineY}px) scaleY(${T.spineSquash})` }, { transform: 'none' }], { ...S.drop, delay })
    }),
  )
  q('.panel-spine i').forEach((el) =>
    add(el, ({ delay }) =>
      run(el, [{ transform: 'scaleY(0)', transformOrigin: '50% 0' }, { transform: 'scaleY(1)', transformOrigin: '50% 0' }], { ...S.draw, delay: delay + 40 }),
    ),
  )

  q('.panel-brand > svg').forEach((el) =>
    add(el, ({ dir, delay }) => {
      appear(el, delay)
      // Rolls in along the header rail and rocks to a stop.
      run(el, [{ transform: `translateX(${-dir * T.logoX}px) rotate(${-dir * T.logoTurn}deg)` }, { transform: 'none' }], { ...S.roll, delay })
    }),
  )
  q('.panel-brand time').forEach((el) =>
    add(el, ({ delay }) => {
      // Pulled out from behind the name once that is down.
      run(el, [{ clipPath: 'inset(0 100% 0 0)', transform: 'translateX(-34px)' }, { clipPath: 'inset(0 0% 0 0)', transform: 'none' }], { ...S.trail, delay: delay + 230 })
    }),
  )
  q('.link-btn').forEach((el, i) =>
    add(el, ({ dir, delay }) => {
      const wait = delay + 90 + (dir < 0 ? 1 - i : i) * 75
      appear(el, wait, 70)
      run(el, [{ transform: `translateY(${row ? -T.btnRowY : -T.btnStackY}px) scale(${T.btnSquashX}, ${T.btnSquashY})` }, { transform: 'none' }], { ...S.drop, delay: wait })
    }),
  )

  const hook = panel.querySelector<HTMLElement>('.panel-hook')
  if (hook)
    add(hook, ({ dir, delay }) => {
      appear(hook, delay)
      run(hook, [{ transform: move(-dir * T.hookX * far) + lean(dir, T.hookLean) }, { transform: 'none' }], { ...S.skid, delay })
    })
  const text = panel.querySelector<HTMLElement>('.panel-text')
  if (text)
    add(text, ({ dir, delay }) => {
      appear(text, delay + 60, 180)
      run(text, [{ transform: move(-dir * T.textX * far) + lean(dir, T.textLean) }, { transform: 'none' }], { ...S.trail, delay: delay + 60 })
    })
  // Whatever else the pitch carries hangs a beat behind the copy.
  q('.panel-pitch-inner > :not(.panel-hook, .panel-text, .panel-spec, .s0-pitch-copy)').forEach((el, i) =>
    add(el, ({ dir, delay }) => {
      const wait = delay + 110 + i * 50
      appear(el, wait, 160)
      run(el, [{ transform: move(-dir * T.extraX * far) }, { transform: 'none' }], { ...S.trail, delay: wait })
    }),
  )
  q('.panel-spec > div').forEach((el, i) =>
    add(el, ({ dir, delay }) => {
      const wait = delay + 100 + i * 48
      appear(el, wait)
      run(el, [{ transform: move(-dir * (T.specBase + i * T.specStep) * far) }, { transform: 'none' }], { ...S.skid, delay: wait })
    }),
  )

  q('.panel-stage > *').forEach((el, i) =>
    add(el, ({ dir, delay }) => {
      const wait = delay * 0.75 + i * 90
      const origin = row ? `${dir > 0 ? 0 : 100}% 60%` : `50% ${dir > 0 ? 0 : 100}%`
      const away = row ? move(-dir * T.stageX) : `translate3d(0, -${T.stageStackY}px, 0)`
      run(el, [{ transform: `${away} scale(${T.stageScale})`, transformOrigin: origin }, { transform: 'none', transformOrigin: origin }], { ...S.heavy, delay: wait })
    }),
  )
  q('.panel-footer > span').forEach((el, i) =>
    add(el, ({ delay }) => {
      run(el, [{ clipPath: 'inset(0 0 100% 0)', transform: `translateY(${T.footerY}px)` }, { clipPath: 'inset(0 0 0% 0)', transform: 'none' }], { ...S.skid, delay: delay + 200 + i * 60 })
    }),
  )
  plan.forEach((go) => go())
}

/** A column has closed into its strip: the number drops in, the colours snap open, the name swings home. */
export function landStrip(col: HTMLElement, nameInFlight: boolean): void {
  const S = SPRINGS
  const T = TRAVEL
  const index = col.querySelector('.strip-index')
  if (index) {
    appear(index, 0)
    run(index, [{ transform: `translateY(-${T.indexY}px)` }, { transform: 'none' }], S.drop)
  }
  run(col.querySelector('.strip-rail'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { ...S.sway, delay: 60 })
  const name = col.querySelector('.strip-name')
  if (name && !nameInFlight) appear(name, 0, 160)
}
