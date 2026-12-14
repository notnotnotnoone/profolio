import type { CSSProperties } from 'react'
import { ARCHIVE, type ArchiveProject, type LinkSlot } from '../data/projects'
import { LOGOS } from '../logos'
import './archive.css'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatShipped(ym: string): string {
  const [y, m] = ym.split('-')
  return `${MONTHS[Number(m) - 1]} ${y}`
}

function Slot({ slot }: { slot: LinkSlot }) {
  return slot.href ? (
    <a className="archive-link" href={slot.href} target="_blank" rel="noreferrer">
      {slot.label}
    </a>
  ) : (
    <span className="archive-link archive-link--off">{slot.label}</span>
  )
}

function Card({ project }: { project: ArchiveProject }) {
  const Logo = LOGOS[project.id]
  const rail = { '--rail': `linear-gradient(90deg, ${project.palette.join(', ')})` } as CSSProperties
  return (
    <li className="archive-card" style={rail}>
      <span className="archive-rail" aria-hidden="true" />
      <Logo size={40} />
      <div className="archive-body">
        <h3>{project.name}</h3>
        <p>{project.line}</p>
      </div>
      <time className="archive-date" dateTime={project.shipped}>
        {formatShipped(project.shipped)}
      </time>
      <div className="archive-links">
        <Slot slot={project.primary} />
        <Slot slot={project.repo} />
      </div>
    </li>
  )
}

export function Archive() {
  return (
    <section className="archive" aria-labelledby="archive-title">
      <h2 id="archive-title">Archive</h2>
      <ul className="archive-list">
        {ARCHIVE.map((p) => (
          <Card key={p.id} project={p} />
        ))}
      </ul>
    </section>
  )
}
