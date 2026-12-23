import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ARCHIVE, type ArchiveProject, type LinkSlot } from '../data/projects'
import { LOGOS } from '../logos'
import { play } from '../sound/sound'
import { lookOf } from '../world/worlds'
import type { Screens } from './screens'
import { settle, wavyClip } from './roll'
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

function Card({ project, active }: { project: ArchiveProject; active: boolean }) {
  const look = lookOf(project.id)
  const style = { '--flood': look.flood, '--on': look.ink, '--pop': look.accent } as CSSProperties
  return (
    <li className="archive-card" data-active={active} style={style} {...(active ? {} : { inert: '' })}>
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
      <h3 className="archive-name" data-low={/[gjpqy]/.test(project.name)}>
        <span>{project.name}</span>
      </h3>
    </li>
  )
}

/** Sizes each name so it spans the page, whatever its length. */
function fitNames(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('.archive-name').forEach((h) => {
    const span = h.firstElementChild as HTMLElement
    // Measured at full stretch, whatever the scroll has it at right now.
    const wide = h.style.getPropertyValue('--wide')
    h.style.setProperty('--wide', '150')
    h.style.fontSize = '100px'
    const w = span.getBoundingClientRect().width
    h.style.setProperty('--wide', wide)
    if (w <= 0) return
    const room = root.clientWidth * 0.955
    h.style.fontSize = `${Math.min((room / w) * 100, window.innerHeight * 0.46).toFixed(1)}px`
  })
}

/**
 * The other projects, one full screen each. The section is tall and its stage is pinned; scrolling
 * rolls a drum of screenshots while each project's colour rises over the last behind a wavy edge.
 * Without WebGL the plain screenshots show instead and everything else works the same.
 */
export function Archive() {
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [active, setActive] = useState(0)
  const n = ARCHIVE.length

  const goTo = (i: number) => {
    const el = section.current
    if (!el) return
    const travel = el.offsetHeight - window.innerHeight
    window.scrollTo({ top: el.offsetTop + (travel * i) / (n - 1), behavior: 'smooth' })
  }

  useEffect(() => {
    const el = section.current
    const pin = stage.current
    const ul = list.current
    if (!el || !pin || !ul || typeof IntersectionObserver === 'undefined') return
    const cards = Array.from(ul.children) as HTMLElement[]
    const canvas = document.createElement('canvas')
    canvas.className = 'archive-screens'
    canvas.setAttribute('aria-hidden', 'true')
    pin.append(canvas)

    let screens: Screens | null = null
    let loading = false
    let dead = false
    let raf = 0
    let seen = false
    let cur = -1
    let speed = 0
    let last = 0
    let shown = 0
    // Measured on resize only: reading layout every frame would force it every frame.
    let slots: { x: number; y: number; w: number; h: number }[] = []
    let box = { w: 1, h: 1 }
    const aim = { x: 0, y: 0 }
    const pointer = { x: 0, y: 0 }

    const load = async () => {
      if (loading) return
      loading = true
      try {
        const m = await import('./screens')
        if (dead) return
        const made = new m.Screens(canvas)
        await made.warm()
        if (dead) return made.dispose()
        screens = made
        screens.resize(pin.clientWidth, pin.clientHeight)
        pin.dataset.gl = 'on'
      } catch (err) {
        console.warn('[archive] showing plain screenshots:', err)
      }
    }

    const tick = (t: number) => {
      const now = t / 1000
      const dt = last ? Math.min(0.05, now - last) : 0.016
      last = now
      const travel = Math.max(1, el.offsetHeight - window.innerHeight)
      const want = Math.max(0, Math.min(1, -el.getBoundingClientRect().top / travel)) * (n - 1)
      if (cur < 0) cur = want
      const before = cur
      cur += (want - cur) * (1 - Math.exp(-dt / 0.13))
      speed += (Math.min(1, Math.abs(cur - before) / dt / 3.5) - speed) * Math.min(1, dt * 8)
      pointer.x += (aim.x - pointer.x) * Math.min(1, dt * 5)
      pointer.y += (aim.y - pointer.y) * Math.min(1, dt * 5)

      const at = settle(cur)
      const base = Math.floor(at)
      const f = at - base
      const { w, h } = box
      cards.forEach((c, i) => {
        const on = i === base || (i === base + 1 && f > 0.001)
        c.style.visibility = on ? 'visible' : 'hidden'
        c.style.clipPath = i === base + 1 && on ? wavyClip(f, w, h, now) : 'none'
        // Names stretch out as they arrive.
        const name = c.lastElementChild as HTMLElement
        const near = Math.max(0, 1 - Math.abs(i - at))
        // Whole steps, so a settled name stops costing a relayout.
        if (on) {
          const wide = (55 + 95 * Math.min(1, near * 1.15) - speed * 25).toFixed(0)
          if (name.style.getPropertyValue('--wide') !== wide) name.style.setProperty('--wide', wide)
        }
      })
      const next = Math.round(at)
      if (next !== shown) {
        shown = next
        setActive(next)
        play('next', next)
      }
      const slot = slots[Math.min(next, n - 1)]
      if (slot) screens?.render({ at, speed, now, slot, pointer })
      if (seen) raf = requestAnimationFrame(tick)
    }

    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      cancelAnimationFrame(raf)
      last = 0
      if (seen) raf = requestAnimationFrame(tick)
      else screens?.pause()
    })
    io.observe(el)
    const soon = new IntersectionObserver(([e]) => e.isIntersecting && void load(), { rootMargin: '120% 0px' })
    soon.observe(el)

    const onResize = () => {
      fitNames(pin)
      box = { w: pin.clientWidth, h: pin.clientHeight }
      slots = cards.map((c) => {
        const fig = c.querySelector('.archive-shot') as HTMLElement
        return { x: fig.offsetLeft, y: fig.offsetTop, w: fig.offsetWidth, h: fig.offsetHeight }
      })
      screens?.resize(pin.clientWidth, pin.clientHeight)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      aim.x = (e.clientX / window.innerWidth) * 2 - 1
      aim.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    onResize()
    document.fonts?.load("900 100px 'Anybody'").then(onResize, () => {})
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onMove)
    return () => {
      dead = true
      seen = false
      cancelAnimationFrame(raf)
      io.disconnect()
      soon.disconnect()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      screens?.dispose()
      canvas.remove()
      delete pin.dataset.gl
    }
  }, [n])

  const look = lookOf(ARCHIVE[active].id)
  return (
    <section
      className="archive"
      id="other"
      ref={section}
      aria-labelledby="other-title"
      style={{ '--stops': n, '--on': look.ink, '--under': look.flood } as CSSProperties}
    >
      {/* Where each project comes to rest, so #name links land on it. */}
      {ARCHIVE.map((p, i) => (
        <span key={p.id} id={p.id} className="archive-stop" style={{ '--i': i / (n - 1) } as CSSProperties} />
      ))}
      <div className="archive-stage" ref={stage}>
        <ul className="archive-list" ref={list}>
          {ARCHIVE.map((p, i) => (
            <Card key={p.id} project={p} active={i === active} />
          ))}
        </ul>
        <header className="archive-header">
          <h2 id="other-title">Other Projects</h2>
          <nav className="archive-jump" aria-label="Jump to a project">
            {ARCHIVE.map((p, i) => {
              const Logo = LOGOS[p.id]
              return (
                <button key={p.id} type="button" aria-current={i === active} title={p.name} onClick={() => goTo(i)}>
                  <Logo size={34} />
                </button>
              )
            })}
          </nav>
        </header>
      </div>
    </section>
  )
}
