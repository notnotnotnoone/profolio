import type { Project } from '../data/projects'

/** Closed column. Display only: Deck wraps it in role="button", so nothing interactive inside. */
export function Strip({ project, index }: { project: Project; index: 0 | 1 | 2 }) {
  return (
    <div className="strip">
      <span className="strip-index">{`${String(index + 1).padStart(2, '0')}/03`}</span>
      <span className="strip-name">{project.name}</span>
      <span className="strip-rail" aria-hidden="true">
        {project.palette.map((c, i) => (
          <i key={i} style={{ background: c }} />
        ))}
      </span>
    </div>
  )
}
