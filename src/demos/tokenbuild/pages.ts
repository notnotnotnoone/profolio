import type { Loop } from '../runner'
import { createSky } from './sky'
import { createTown } from './town'
import { clockAt, LEFT, MORNING, type PageId } from './nights'

/** A page the agents hand back. */
export type Page = { el: HTMLElement; stop: () => void }

export function make(cls: string, html = ''): HTMLElement {
  const e = document.createElement('div')
  e.className = cls
  e.innerHTML = html
  return e
}
/** Dragging across these is part of the page, so it never switches the deck's panel. */
function playground(cls: string, html = ''): HTMLElement {
  const e = make(cls, html)
  e.dataset.scrollOwner = ''
  return e
}
const still = () => {}

/** The page you go to bed with. `fixed` is what Tidy up gives back. */
export function dull(fixed: boolean): Page {
  const el = make(
    `tbd-pg tbd-dull${fixed ? ' tidy' : ''}`,
    `<div class="tbd-d-nav" style="--z:18px"><b>TokenBuild</b><span>Home</span><span>About</span></div>
    <h4 class="tbd-d-h" style="--z:58px">Wake up to ${fixed ? 'finished' : 'finised'} work</h4>
    <p class="tbd-d-p" style="--z:34px">Your plan resets every week. We use what’s left over.</p>
    <div class="tbd-d-btn" style="--z:86px">Start tonight</div>
    <div class="tbd-d-box b1" style="--z:30px">You pick the projects</div>
    <div class="tbd-d-box b2" style="--z:52px">Agents work all night</div>
    <div class="tbd-d-box b3" style="--z:36px">You keep the good ones</div>`,
  )
  return { el, stop: still }
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const USED = [14, 9, 16, 11, 5]

/** Level up: one new thing, in the look it already had. */
function level(): Page {
  const page = dull(true)
  page.el.querySelectorAll('.tbd-d-box').forEach((b) => b.remove())
  const bars = DAYS.map((d, i) => {
    const free = USED[i] === undefined
    return `<button type="button" class="tbd-day${free ? ' free' : ''}" aria-label="${d}"><i style="height:${free ? 100 : USED[i] * 5.2}px;animation-delay:${200 + i * 60}ms"></i>${d[0]}</button>`
  })
  const week = make('tbd-week', `<div><strong></strong><p></p></div><div class="tbd-days">${bars.join('')}</div>`)
  const tell = (number: number, words: string) => {
    week.querySelector('strong')!.textContent = `${number}%`
    week.querySelector('p')!.textContent = words
  }
  const rest = () => tell(LEFT, 'left this week. Enough for about 9 changes.')
  rest()
  week.querySelectorAll<HTMLElement>('.tbd-day').forEach((day, i) => {
    day.onpointerenter = day.onfocus = () => (USED[i] === undefined ? rest() : tell(USED[i], `used on ${DAYS[i]}.`))
    day.onpointerleave = day.onblur = rest
  })
  page.el.append(week)
  return page
}

/** Big swing: the same page, as a bed. */
function pillow(): Page {
  const el = make(
    'tbd-pg tbd-pillow',
    `<nav>TokenBuild<span>zzz</span></nav><h4>Sleep in.<br>It’s handled.</h4>
    <p>Your plan resets every week. We use what’s left over, while you’re out cold.</p>
    <div class="tbd-puffs">${['Tuck in', 'Doze off', 'Wake up'].map((t) => `<button type="button" class="tbd-puff">${t}</button>`).join('')}</div>`,
  )
  return { el, stop: still }
}

const HOURS: Array<[number, string]> = [
  [0, 'Good night.'],
  [0.16, 'Copies made. Work starts.'],
  [0.4, 'A broken button goes back.'],
  [0.58, 'Fixed. Checked again.'],
  [0.8, 'Nearly light.'],
  [0.95, 'Good morning. Nine things are better.'],
]

/** Go nuts 1: move across the sky and the night goes by. */
function sky(loop: Loop): Page {
  const el = playground('tbd-pg tbd-sky', '<div class="tbd-t"></div><p class="tbd-w"></p><span class="tbd-n">TokenBuild</span>')
  const picture = createSky()
  if (picture) el.prepend(picture.canvas)
  const [time, words] = [el.querySelector('.tbd-t')!, el.querySelector('.tbd-w')!]
  let now = 0.02
  let to = 0.78
  let touched = false
  el.onpointermove = (e) => {
    const r = el.getBoundingClientRect()
    touched = true
    to = Math.min(1, Math.max(0, ((e.clientX - r.left) / r.width - 0.06) / 0.88))
  }
  const stop = loop((dt, t) => {
    if (!touched) to = 0.5 - 0.5 * Math.cos(t * 0.42)
    now += (to - now) * (1 - Math.exp(-dt * (touched ? 5 : 3)))
    picture?.draw(el.offsetWidth, el.offsetHeight, now, t)
    const [text] = clockAt(Math.round((now * MORNING) / 5) * 5)
    if (time.textContent === text) return
    time.textContent = text
    words.textContent = HOURS.filter(([from]) => from <= now + 0.005).pop()![1]
  })
  return {
    el,
    stop() {
      stop()
      picture?.dispose()
    },
  }
}

const WORDS = ['WE', 'BUILD', 'YOU', 'SLEEP']
const INKS = ['#ff4a1c', '#ffd21f', '#f4e9ff', '#5b2bff', '#160500', '#ff9ad5']
/** Ground and letter, as places in INKS. */
const PAIRS = [[0, 4], [4, 0], [1, 4], [3, 2], [2, 3], [5, 4], [4, 5], [0, 2], [3, 1]]

/** Go nuts 2: the words are the page, and they stretch away from you. */
function loud(loop: Loop): Page {
  const el = playground('tbd-pg tbd-loud')
  el.setAttribute('aria-label', 'We build, you sleep')
  const rows = WORDS.map((word, r) => {
    const row = make('tbd-row')
    const cells = [...word].map((letter, i) => {
      const cell = make('tbd-cell', `<b>${letter}</b>`)
      const b = cell.firstElementChild as HTMLElement
      const k = { cell, b, size: 1, kick: 0, wide: 0, at: (i + 0.5) / word.length, pair: (r * 3 + i * 2) % PAIRS.length }
      const paint = () => {
        const [ground, ink] = PAIRS[k.pair]
        cell.style.background = INKS[ground]
        b.style.color = INKS[ink]
      }
      cell.onpointerdown = () => {
        k.pair = (k.pair + 1) % PAIRS.length
        k.kick = 1
        paint()
      }
      paint()
      row.append(cell)
      return k
    })
    el.append(row)
    return { cells, size: 1, at: (r + 0.5) / WORDS.length }
  })
  let mx = 0.7
  let my = 0.4
  /** Seconds until it goes back to moving by itself. */
  let held = 0
  let measured = false
  el.onpointermove = (e) => {
    const r = el.getBoundingClientRect()
    mx = (e.clientX - r.left) / r.width
    my = (e.clientY - r.top) / r.height
    held = 3
  }
  const measure = () => {
    for (const r of rows) for (const k of r.cells) k.wide = k.b.offsetWidth || 50
    measured = true
  }
  // The letters can only be fitted once their font is here.
  if (document.fonts) document.fonts.load('100px Anton').then(measure, measure)
  else measure()

  const near = (d: number, spread: number) => Math.exp(-(d * d) / spread)
  const stop = loop((dt, t) => {
    if (!measured) return
    held -= dt
    if (held < 0) {
      mx = 0.5 + 0.42 * Math.sin(t * 0.9)
      my = 0.45 + 0.4 * Math.sin(t * 0.61 + 1)
    }
    const ease = 1 - Math.exp(-dt * 7)
    const width = el.offsetWidth
    const height = el.offsetHeight
    for (const r of rows) r.size += (0.5 + 2.1 * near(r.at - my, 0.05) - r.size) * ease
    const tall = rows.reduce((sum, r) => sum + r.size, 0)
    el.style.gridTemplateRows = rows.map((r) => `${(r.size / tall) * height}px`).join(' ')
    for (const r of rows) {
      const h = (r.size / tall) * height
      for (const k of r.cells) {
        k.kick *= Math.exp(-dt * 4)
        k.size += (0.45 + 2 * near(k.at - mx, 0.06) + k.kick - k.size) * ease
      }
      const wide = r.cells.reduce((sum, k) => sum + k.size, 0)
      for (const k of r.cells) {
        const w = (k.size / wide) * width
        k.cell.style.flex = `0 0 ${w}px`
        // Anton's capitals stand 0.86 of the font size, a little above the middle.
        k.b.style.transform = `scale(${(w * 0.84) / k.wide},${(h * 0.84) / 86}) translate(-50%,-50%)`
      }
    }
  })
  return { el, stop }
}

/** Go nuts 3: every house is a project. Pass over one and it gets better. */
function town(loop: Loop): Page {
  const el = playground('tbd-pg tbd-town', '<h4>Every project, better by morning.</h4><p></p>')
  const count = el.querySelector('p')!
  const picture = createTown((done, all) => (count.textContent = done === all ? `All ${all} done. Good morning.` : `${done} of ${all} done`))
  if (picture) el.prepend(picture.canvas)
  else count.textContent = 'All of them done. Good morning.'
  el.onpointermove = (e) => {
    const r = el.getBoundingClientRect()
    picture?.point(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1)
  }
  const stop = loop((dt, t) => picture?.draw(el.offsetWidth, el.offsetHeight, dt, t))
  return {
    el,
    stop() {
      stop()
      picture?.dispose()
    },
  }
}

export const PAGES: Record<PageId, (loop: Loop) => Page> = { tidy: () => dull(true), level, pillow, sky, loud, town }
