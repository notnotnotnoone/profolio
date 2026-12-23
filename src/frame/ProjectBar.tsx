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

/** The bar under the deck: every other project, one click away. */
export function ProjectBar() {
  return (
    <nav className="projects" aria-label="Other Projects">
      {ARCHIVE.map((p) => {
        const Logo = LOGOS[p.id]
        const look = lookOf(p.id)
        return (
          <a
            key={p.id}
            className="projects__item"
            href={`#${p.id}`}
            aria-label={p.name}
            onClick={glide}
            style={{ '--flood': look.flood, '--on': look.ink } as CSSProperties}
          >
            <Logo size={24} />
            <span>{p.name}</span>
          </a>
        )
      })}
    </nav>
  )
}
