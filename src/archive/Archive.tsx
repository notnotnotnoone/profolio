import type { CSSProperties } from 'react'
import { ARCHIVE, type ArchiveProject, type LinkSlot } from '../data/projects'
import { LOGOS } from '../logos'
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

function Card({ project }: { project: ArchiveProject }) {
  const Logo = LOGOS[project.id]
  const rail = {
    '--rail': `linear-gradient(90deg, ${project.palette.join(', ')})`,
    '--card-accent': project.palette[1],
  } as CSSProperties
  return (
    <li className="archive-card" style={rail}>
      <span className="archive-rail" aria-hidden="true" />
      <figure className="archive-shot">
        <img src={project.screenshot} alt={project.screenshotAlt} loading="lazy" />
      </figure>
      <div className="archive-content">
        <header className="archive-head">
          <Logo size={42} />
          <div className="archive-title-wrap">
            <h3>{project.name}</h3>
            <time className="archive-date" dateTime={project.shipped}>
              {formatShipped(project.shipped)}
            </time>
          </div>
          <div className="archive-links">
            <Slot slot={project.primary} kind="primary" />
            <Slot slot={project.repo} kind="repo" />
          </div>
        </header>
        <p className="archive-lead">{project.line}</p>
        <p className="archive-details">{project.details}</p>
        <ul className="archive-tags" aria-label={`${project.name} stack`}>
          {project.stack.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      </div>
    </li>
  )
}

export function Archive() {
  return (
    <section className="archive" aria-labelledby="archive-title">
      <div className="archive-header">
        <h2 id="archive-title">Other Projects</h2>
        <p className="archive-subtitle">
          {ARCHIVE.length} shipped tools, apps, and experiments — each with its own runtime, architecture, and interface.
        </p>
      </div>
      <ul className="archive-list">
        {ARCHIVE.map((p) => (
          <Card key={p.id} project={p} />
        ))}
      </ul>
    </section>
  )
}
