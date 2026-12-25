import { useEffect, useLayoutEffect, useRef } from 'react'
import type { CSSProperties, MouseEvent } from 'react'
import { ARCHIVE } from '../data/projects'
import { LOGOS } from '../logos'
import { lookOf } from '../world/worlds'

/** Glides to a project's stop; the plain anchor still works when this can't. */
function glide(e: MouseEvent<HTMLAnchorElement>) {
  const to = document.querySelector(e.currentTarget.hash)
  if (!to || e.metaKey || e.ctrlKey || e.shiftKey) return
  e.preventDefault()
  to.scrollIntoView({ behavior: 'smooth' })
}

const itemOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('.projects__item') : null)

/**
 * The bar's entrance follows the opening: it waits while the opening covers it, then plays as the
 * deck lands (the opening's reveal), and again on a replay. With no opening it is simply there.
 */
function useWave(nav: React.RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const el = nav.current
    const root = el?.parentElement
    if (!el || !root) return
    let watched: Element | null = null
    const sync = () => {
      const intro = root.querySelector<HTMLElement>(':scope > .intro')
      if (intro && intro !== watched) {
        watched = intro
        state.observe(intro, { attributes: true, attributeFilter: ['data-state'] })
      }
      const next = !intro || intro.dataset.state === 'reveal' ? 'in' : 'wait'
      if (next === 'in' && el.dataset.wave !== 'wait') return
      el.dataset.wave = next
    }
    const state = new MutationObserver(sync)
    const children = new MutationObserver(sync)
    el.dataset.wave = root.querySelector(':scope > .intro') ? 'wait' : 'idle'
    sync()
    children.observe(root, { childList: true })
    return () => {
      state.disconnect()
      children.disconnect()
    }
  }, [nav])
}

/**
 * One highlight slides between items (instead of each cell blinking), the hot item's neighbours lean
 * away, and a press darkens it. Pointer, keyboard focus and touch press all drive the same thing.
 */
function useHighlight(nav: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const el = nav.current
    const hl = el?.querySelector<HTMLElement>('.projects__hl')
    if (!el || !hl) return
    let hover: HTMLElement | null = null
    let focus: HTMLElement | null = null
    let press: HTMLElement | null = null
    let hot: HTMLElement | null = null

    const place = (item: HTMLElement) => {
      hl.style.setProperty('--hx', `${item.offsetLeft}px`)
      hl.style.setProperty('--hw', `${item.offsetWidth / 100}`)
      hl.style.setProperty('--hc', item.style.getPropertyValue('--flood'))
    }
    const apply = () => {
      const next = press ?? hover ?? focus
      if (next === hot) return
      hot?.removeAttribute('data-hot')
      if (next) {
        // Coming in from nothing, jump sideways first so only the rise is seen.
        if (!hot) {
          el.dataset.hl = 'snap'
          place(next)
          void hl.offsetWidth
        } else place(next)
        next.dataset.hot = ''
        el.dataset.hl = 'on'
      } else el.dataset.hl = 'off'
      hot = next
    }

    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      hover = itemOf(e.target)
      apply()
    }
    const leave = () => {
      hover = null
      apply()
    }
    const down = (e: PointerEvent) => {
      press = itemOf(e.target)
      if (press) el.dataset.press = ''
      apply()
    }
    const up = () => {
      press = null
      delete el.dataset.press
      apply()
    }
    const focusIn = (e: FocusEvent) => {
      const item = itemOf(e.target)
      focus = item?.matches(':focus-visible') ? item : null
      apply()
    }
    const focusOut = () => {
      focus = null
      apply()
    }
    el.addEventListener('pointerover', over)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    el.addEventListener('focusin', focusIn)
    el.addEventListener('focusout', focusOut)
    return () => {
      el.removeEventListener('pointerover', over)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      el.removeEventListener('focusin', focusIn)
      el.removeEventListener('focusout', focusOut)
    }
  }, [nav])
}

/** The bar under the deck: every other project, one click away. */
export function ProjectBar() {
  const nav = useRef<HTMLElement>(null)
  useWave(nav)
  useHighlight(nav)
  return (
    <nav className="projects" aria-label="Other Projects" ref={nav}>
      <span className="projects__hl" aria-hidden="true" />
      {ARCHIVE.map((p, i) => {
        const Logo = LOGOS[p.id]
        const look = lookOf(p.id)
        return (
          <a
            key={p.id}
            className="projects__item"
            href={`#${p.id}`}
            aria-label={p.name}
            onClick={glide}
            style={{ '--flood': look.flood, '--on': look.ink, '--i': i } as CSSProperties}
          >
            <span className="projects__in">
              <Logo size={24} />
              <span className="projects__name">{p.name}</span>
            </span>
          </a>
        )
      })}
    </nav>
  )
}
