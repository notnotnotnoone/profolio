import { useEffect, type CSSProperties } from 'react'
import type { Project, ProjectId } from '../data/projects'
import type { PanelIndex } from '../deck/deckState'
import { formatShipped } from '../archive/Archive'
import { LOGOS } from '../logos'
import { LinkButton } from './LinkButton'
import { PanelBody, type PanelBodyProps } from './PanelBody'
import { Strip } from './Strip'
import { ensureFontsLink } from './fonts'
import type { Theme } from './themes'
import './panel.css'

export type FlagshipPanelProps = Omit<PanelBodyProps, 'copyClass'> & {
  project: Project
  theme: Theme<ProjectId>
  index: PanelIndex
  isOpen: boolean
  /** How many stand in its deck, and what they are part of (shown instead of the date). */
  total?: number
  family?: string
}

function useFonts(href?: string) {
  useEffect(() => {
    if (href) void ensureFontsLink(href)
  }, [href])
}

export function FlagshipPanel({ project, theme, index, isOpen, total, family, ...body }: FlagshipPanelProps) {
  useFonts(theme.fontsHref)
  const Logo = LOGOS[project.id]
  const style = theme.vars as CSSProperties

  if (!isOpen) {
    return (
      <section className="panel panel--closed" data-theme-id={theme.id} style={style} aria-label={project.name}>
        <Strip project={project} index={index} total={total} />
      </section>
    )
  }

  const main = <PanelBody {...body} copyClass={theme.id === 'studio0' ? 's0-pitch-copy' : undefined} />
  return (
    <section className="panel" data-theme-id={theme.id} style={style} aria-label={project.name}>
      <div className="panel-frame">
        <div className="panel-spine" aria-hidden="true">
          <span>{`${String(index + 1).padStart(2, '0')}`}</span>
          <i />
        </div>
        <div className="panel-main">
          <header className="panel-header">
            <div className="panel-brand">
              <Logo size={32} />
              <h2 tabIndex={-1}>{project.name}</h2>
              {family ? <span className="panel-family">{family}</span> : <time dateTime={project.shipped}>{formatShipped(project.shipped)}</time>}
            </div>
            <LinkButton slot={project.primary} kind="primary" />
            {(project.repo.href || !family) && <LinkButton slot={project.repo} kind="repo" />}
          </header>
          {main}
          <footer className="panel-footer">
            <span>{`${theme.id} · ${theme.texture}`}</span>
            <span className="panel-footer-keys">← / →</span>
          </footer>
        </div>
      </div>
    </section>
  )
}
