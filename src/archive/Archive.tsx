import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'
import { ARCHIVE, type ArchiveProject, type LinkSlot } from '../data/projects'
import { LOGOS } from '../logos'
import { play } from '../sound/sound'
import { lookOf } from '../world/worlds'
import type { Screens } from './screens'
import { Crest, crestSize, Sea } from './crest'
import { caught, clamp, ramp, spring, stopsAt, strain, tide, type Spring } from './roll'
import './archive.css'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatShipped(ym: string): string {
  const [y, m] = ym.split('-')
  return `${MONTHS[Number(m) - 1]} ${y}`
}

function Slot({ slot, kind }: { slot: LinkSlot; kind: 'primary' | 'repo' }) {
  return slot.href ? (
    <a className={`archive-link archive-link--${kind}`} href={slot.href} target="_blank" rel="noreferrer">
      {slot.label}
    </a>
  ) : (
    <span className="archive-link archive-link--off">{slot.label}</span>
  )
}

const Card = memo(function Card({ project, active }: { project: ArchiveProject; active: boolean }) {
  const look = lookOf(project.id)
  const style = { '--flood': look.flood, '--on': look.ink, '--pop': look.accent } as CSSProperties
  return (
    <li className="archive-card" data-active={active} style={style} {...(active ? {} : { inert: '' })}>
      <Crest />
      <div className="archive-clip">
        <div className="archive-face">
          <div className="archive-content">
            <p className="archive-lead">{project.line}</p>
            <p className="archive-details">{project.details}</p>
            <ul className="archive-tags" aria-label={`${project.name} stack`}>
              {project.stack.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
            <div className="archive-links">
              <Slot slot={project.repo} kind="repo" />
              <Slot slot={project.primary} kind="primary" />
              <time dateTime={project.shipped}>{formatShipped(project.shipped)}</time>
            </div>
          </div>
          <figure className="archive-shot">
            <img src={project.screenshot} alt={project.screenshotAlt} loading="lazy" />
          </figure>
          <h3 className="archive-name" data-low={/[gjpqy]/.test(project.name)} aria-label={project.name}>
            <span aria-hidden="true">
              {[...project.name].map((c, i) => (
                <i key={i}>{c}</i>
              ))}
            </span>
          </h3>
        </div>
      </div>
    </li>
  )
})

/** Sizes each name so it spans the page, whatever its length. */
function fitNames(root: HTMLElement): void {
  const names = Array.from(root.querySelectorAll<HTMLElement>('.archive-name'))
  // All the writes, then all the reads, or every name costs a layout of its own.
  names.forEach((h) => (h.style.fontSize = '100px'))
  const widths = names.map((h) => (h.firstElementChild as HTMLElement).offsetWidth)
  // The page inside its gutters: any wider and a phone's edge cuts the last letter.
  const rooms = names.map((h) => Math.min(root.clientWidth * 0.955, h.clientWidth))
  const tall = root.clientHeight * 0.46
  names.forEach((h, i) => {
    if (widths[i] > 0) h.style.fontSize = `${Math.min((rooms[i] / widths[i]) * 100, tall).toFixed(1)}px`
  })
}

/** One moving part of a card: which follower it rides, and how it sits `d` stops from rest. */
type Part = { el: HTMLElement; on: number; pose: (d: number, v: number) => string }

/**
 * Followers chase the drum's stop at their own pace, so the parts of a project leave and arrive one
 * after another and each settles in its own time. Lead, details, links, then the tags and the letters.
 */
const LETTERS = 12
const TAGS = 6
const [LEAD, DETAILS, LINKS, TAG0, LETTER0] = [0, 1, 2, 3, 3 + TAGS]
const FOLLOW: [w: number, z: number][] = [
  [10.8, 0.72],
  [10, 0.76],
  [9.4, 0.74],
  ...Array.from({ length: TAGS }, (_, i): [number, number] => [13 - i * 0.5, 0.72]),
  ...Array.from({ length: LETTERS }, (_, i): [number, number] => [14 - i * 0.55, 0.66]),
]
const px = (n: number) => `${n.toFixed(1)}px`
const deg = (n: number) => `${n.toFixed(2)}deg`

/** The parts of one card and their poses, for a page of w x h. Letters need their places measured. */
function partsOf(card: HTMLElement, w: number, h: number): Part[] {
  const get = (q: string) => card.querySelector(q) as HTMLElement
  const parts: Part[] = [
    {
      el: get('.archive-lead'),
      on: LEAD,
      pose: (d, v) => `translate(${px(-Math.abs(d) * w * 0.05)}, ${px(d * h * 0.66)}) rotate(${deg(d * -7)}) skewY(${deg(v * -5)})`,
    },
    {
      el: get('.archive-details'),
      on: DETAILS,
      pose: (d, v) => `translateY(${px(d * h * 0.85)}) rotate(${deg(d * 5)}) skewY(${deg(v * 3)})`,
    },
    {
      el: get('.archive-links'),
      on: LINKS,
      pose: (d, v) => `translate(${px(-Math.abs(d) * w * 0.03)}, ${px(d * h * 1.05)}) rotate(${deg(d * -9 + v * -2)})`,
    },
  ]
  card.querySelectorAll<HTMLElement>('.archive-tags li').forEach((el, i) => {
    parts.push({
      el,
      on: TAG0 + Math.min(TAGS - 1, i),
      pose: (d, v) => `translateY(${px(d * h * 0.95)}) rotate(${deg(d * (i % 2 ? -26 : 26) + v * 4)})`,
    })
  })
  const name = get('.archive-name')
  const tall = name.offsetHeight
  const letters = Array.from(name.querySelectorAll<HTMLElement>('i'))
  letters.forEach((el, i) => {
    const out = el.offsetLeft + el.offsetWidth / 2 - w / 2
    const turn = i % 2 ? 1 : -1
    parts.push({
      el,
      on: LETTER0 + Math.round((i / Math.max(1, letters.length - 1)) * (LETTERS - 1)),
      // The name is printed on the same drum: it rolls up over the foot of the page, opening out
      // from a tight bunch, and is flung off over the top. Speed stretches it tall.
      pose: (d, v) => {
        const far = Math.min(1, Math.abs(d))
        const y = d > 0 ? d * tall * 1.35 : d * h * 0.92
        const fast = Math.min(1, Math.abs(v))
        return (
          `perspective(1100px) translate(${px(-out * 0.34 * far)}, ${px(y)}) rotateX(${deg(clamp(d, -1, 1) * -64)}) ` +
          `rotate(${deg(d < 0 ? d * 13 * turn : 0)}) scale(${(1 - 0.38 * far - fast * 0.05).toFixed(4)}, ${(1 + fast * 0.2).toFixed(4)})`
        )
      },
    })
  })
  return parts
}

/**
 * The other projects, one full screen each. The section is tall and its stage is pinned; scrolling
 * strains a drum of screenshots until it lets go, whips to the next project and catches there, while
 * that project's colour surges up behind a wavy edge. The finale then rises over the last of them.
 * Without WebGL the plain screenshots show instead and everything else works the same.
 */
export function Archive() {
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const header = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const n = ARCHIVE.length

  const goTo = (i: number) => {
    const el = section.current
    const pin = stage.current
    if (!el || !pin) return
    const travel = el.offsetHeight - pin.offsetHeight * 2
    window.scrollTo({ top: el.offsetTop + (travel * i) / (n - 1), behavior: 'smooth' })
  }

  useEffect(() => {
    const el = section.current
    const pin = stage.current
    const ul = list.current
    const bar = header.current
    if (!el || !pin || !ul || !bar || typeof IntersectionObserver === 'undefined') return
    const cards = Array.from(ul.children) as HTMLElement[]
    const dots = Array.from(bar.querySelectorAll<HTMLElement>('.archive-dot'))
    const shots = cards.map((c) => c.querySelector('.archive-shot') as HTMLElement)
    const crests = cards.map((c) => c.querySelector('.crest') as HTMLElement)
    const clips = cards.map((c) => c.querySelector('.archive-clip') as HTMLElement)
    const faces = clips.map((c) => c.firstElementChild as HTMLElement)
    const shore = el.querySelector(':scope > .crest') as HTMLElement
    const canvas = document.createElement('canvas')
    canvas.className = 'archive-screens'
    canvas.setAttribute('aria-hidden', 'true')
    pin.append(canvas)

    let screens: Screens | null = null
    let loading = false
    let dead = false
    let raf = 0
    let last = 0
    /** Where the drum is caught: -1 before the section arrives, n once the finale has taken over. */
    let on = -1
    let shown = 0
    let ground = -1
    let drive = 0
    let lastX = 0
    // Measured on resize only: reading layout every frame would force it every frame.
    let slots: { x: number; y: number; w: number; h: number }[] = []
    let parts: Part[][] = []
    let box = { w: 1, h: 1, crest: 1 }
    let page = { top: 0, travel: 1 }
    const drum: Spring = { x: -1, v: 0 }
    const wave: Spring = { x: -1, v: 0 }
    const follow = FOLLOW.map((): Spring => ({ x: -1, v: 0 }))
    const sea = new Sea()
    const aim = { x: 0, y: 0 }
    const pointer = { x: 0, y: 0 }
    const placed = new WeakMap<HTMLElement, string>()
    const place = (part: HTMLElement, transform: string) => {
      if (placed.get(part) === transform) return
      placed.set(part, transform)
      part.style.transform = transform
    }

    const load = async () => {
      if (loading) return
      loading = true
      try {
        const m = await import('./screens')
        if (dead) return
        const made = new m.Screens(canvas)
        await made.warm(pin.clientWidth, pin.clientHeight)
        if (dead) return made.dispose()
        screens = made
        shots.forEach((s) => place(s, 'none'))
        pin.dataset.gl = 'on'
      } catch (err) {
        console.warn('[archive] showing plain screenshots:', err)
      }
    }

    const stopOf = (y: number) => stopsAt(y, page.top, page.travel, box.h, n - 1)
    const inView = (y: number) => y > page.top - box.h && y < page.top + page.travel + box.h

    /** Each ground's edge, its crest, and the counter-move that holds the page behind it still. */
    const pour = (dt: number, x: number) => {
      const { w, h, crest } = box
      sea.step(wave.v / 4.2 + (x < 0 ? drive * 0.5 : 0), Math.round(wave.x) % 2 ? -1 : 1, dt)
      const mid = Math.round(wave.x)
      cards.forEach((c, i) => {
        // The neighbours stay up, hidden behind an edge, so they are painted before they are needed.
        const near = Math.abs(i - clamp(mid, 0, n - 1)) <= 1
        c.style.visibility = near ? 'visible' : 'hidden'
        // Said outright, since a visible crest shows even inside a hidden card.
        if (!near) crests[i].style.visibility = 'hidden'
        if (!near) return
        const f = i === 0 ? 1 : clamp(wave.x - i + 1, 0, 1)
        const moving = f > 0 && f < 1
        const y = f === 1 ? 0 : tide(f, h, crest)
        const dip = moving ? sea.pose(crests[i], w, crest) : 0
        if (!moving) crests[i].style.visibility = 'hidden'
        // Held back as the next colour comes over it, so the two read as layers.
        const push = -clamp(wave.x - i, 0, 1) * h * 0.07
        place(c, `translate3d(0, ${y}px, 0)`)
        place(clips[i], `translate3d(0, ${dip}px, 0)`)
        place(faces[i], `translate3d(0, ${Math.round(push - y - dip)}px, 0)`)
      })
      // The section's own leading edge, over the deck's foot as it leaves.
      const come = x + 1
      if (x < 0) sea.pose(shore, w, crest, ramp(0.02, 0.24, come))
      else shore.style.visibility = 'hidden'
      // The header takes its ink from whichever ground has reached it.
      const under = clamp(Math.floor(wave.x + 0.12), 0, n - 1)
      if (under !== ground) {
        ground = under
        const look = lookOf(ARCHIVE[under].id)
        bar.style.setProperty('--on', look.ink)
        el.style.setProperty('--under', look.flood)
        // Coming in, the section's own edge is the first ground's.
        if (under === 0) el.style.setProperty('--flood', look.flood)
      }
    }

    const draw = (dt: number, x: number, now: number) => {
      const aimAt = on + strain(x, on, drive)
      spring(drum, aimAt, 10.5, 0.62, dt)
      // Quicker than the text and with no bounce, so a page's words never outrun their own ground.
      spring(wave, aimAt, 12, 1, dt)
      follow.forEach((s, i) => spring(s, on + (aimAt - on) * 0.5, FOLLOW[i][0], FOLLOW[i][1], dt))
      const rush = drum.v / 4.2
      pour(dt, x)
      parts.forEach((list, i) => {
        if (cards[i].style.visibility === 'hidden') return
        for (const p of list) {
          const s = follow[p.on]
          const d = clamp(i - s.x, -1.15, 1.15)
          place(p.el, d === 0 && s.v === 0 ? 'none' : p.pose(d, clamp(s.v / 5, -1, 1)))
        }
        if (!screens) {
          const d = clamp(i - drum.x, -1.2, 1.2)
          place(shots[i], d === 0 ? 'none' : `translateY(${px(d * box.h * 0.9)}) rotate(${deg(d * 6)}) skewY(${deg(clamp(rush, -1, 1) * 4)})`)
        }
      })
      dots.forEach((dot, i) => {
        const near = ramp(1, 0, Math.abs(i - drum.x))
        place(dot, `translateY(${px(near * 3)}) rotate(${deg(clamp(rush, -1, 1) * near * 24)}) scale(${(0.82 + near * 0.36).toFixed(3)})`)
        dot.style.opacity = (0.55 + near * 0.45).toFixed(2)
      })
      // The pane keeps its size and place between two slots that differ.
      const a = slots[clamp(Math.floor(drum.x), 0, n - 1)]
      const b = slots[clamp(Math.floor(drum.x) + 1, 0, n - 1)]
      const k = clamp(drum.x - Math.floor(drum.x), 0, 1)
      if (!a || !b) return
      const slot = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k }
      screens?.render({ at: drum.x, speed: rush, now, slot, pointer })
    }

    const tick = (t: number) => {
      raf = 0
      const now = t / 1000
      const y = window.scrollY
      const x = stopOf(y)
      const fresh = !last
      const dt = fresh ? 1 / 60 : Math.min(0.05, now - last)
      last = now
      if (fresh) {
        // Woken wherever the page happens to be: start settled there, not halfway through a roll.
        on = clamp(Math.round(x), -1, n)
        for (const s of [drum, wave, ...follow]) Object.assign(s, { x: on, v: 0 })
        lastX = x
        drive = 0
      }
      const push = clamp((x - lastX) / dt / 0.9, -1, 1)
      lastX = x
      // Quick to feel a push, slower to forget it, so the gaps between wheel notches don't show.
      drive += (push - drive) * (1 - Math.exp(-dt / (Math.abs(push) > Math.abs(drive) ? 0.06 : 0.2)))
      on = clamp(caught(x, on), -1, n)
      pointer.x += (aim.x - pointer.x) * (1 - Math.exp(-dt * 5))
      pointer.y += (aim.y - pointer.y) * (1 - Math.exp(-dt * 5))
      const next = clamp(on, 0, n - 1)
      if (next !== shown) {
        shown = next
        setActive(next)
        play('next', next)
      }
      draw(dt, x, now)
      if (inView(y)) raf = requestAnimationFrame(tick)
      else {
        last = 0
        screens?.pause()
      }
    }
    // Asleep whenever none of the section shows, even pinned underneath the finale.
    const wake = () => {
      if (!raf && !dead && inView(window.scrollY)) raf = requestAnimationFrame(tick)
    }

    const soon = new IntersectionObserver(([e]) => e.isIntersecting && void load(), { rootMargin: '120% 0px' })
    soon.observe(el)

    let fitted = ''
    const measure = () => {
      const w = pin.clientWidth
      const h = pin.clientHeight
      page = { top: el.offsetTop, travel: Math.max(1, el.offsetHeight - h * 2) }
      if (`${w}x${h}` !== fitted) {
        fitted = `${w}x${h}`
        fitNames(pin)
        box = { w, h, crest: crestSize(h) }
        el.style.setProperty('--crest', `${box.crest}px`)
        slots = shots.map((s) => ({ x: s.offsetLeft, y: s.offsetTop, w: s.offsetWidth, h: s.offsetHeight }))
        parts = cards.map((c) => partsOf(c, w, h))
        screens?.resize(w, h)
        if (last) draw(0, stopOf(window.scrollY), last)
      }
      wake()
    }
    const refit = () => {
      fitted = ''
      measure()
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      aim.x = (e.clientX / window.innerWidth) * 2 - 1
      aim.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    measure()
    if (!raf) draw(0, stopOf(window.scrollY), 0)
    document.fonts?.load("900 100px 'Anybody'").then(() => !dead && refit(), () => {})
    // The deck above changes height as panels open on a phone, which moves every stop.
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    ro?.observe(document.body)
    ro?.observe(pin)
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('pointermove', onMove)
    return () => {
      dead = true
      cancelAnimationFrame(raf)
      soon.disconnect()
      ro?.disconnect()
      window.removeEventListener('scroll', wake)
      window.removeEventListener('pointermove', onMove)
      screens?.dispose()
      canvas.remove()
      delete pin.dataset.gl
    }
  }, [n])

  return (
    <section
      className="archive"
      id="other"
      ref={section}
      aria-labelledby="other-title"
      style={{ '--stops': n } as CSSProperties}
    >
      {/* Where each project comes to rest, so #name links land on it. */}
      {ARCHIVE.map((p, i) => (
        <span key={p.id} id={p.id} className="archive-stop" style={{ '--i': i / (n - 1) } as CSSProperties} />
      ))}
      <Crest />
      <div className="archive-stage" ref={stage}>
        <ul className="archive-list" ref={list}>
          {ARCHIVE.map((p, i) => (
            <Card key={p.id} project={p} active={i === active} />
          ))}
        </ul>
        <header className="archive-header" ref={header}>
          <h2 id="other-title">Other Projects</h2>
          <nav className="archive-jump" aria-label="Jump to a project">
            {ARCHIVE.map((p, i) => {
              const Logo = LOGOS[p.id]
              return (
                <button key={p.id} type="button" aria-current={i === active} title={p.name} onClick={() => goTo(i)}>
                  <span className="archive-dot">
                    <Logo size={34} />
                  </span>
                </button>
              )
            })}
          </nav>
        </header>
      </div>
    </section>
  )
}
