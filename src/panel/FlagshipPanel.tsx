import { useEffect, type CSSProperties, type ReactNode } from 'react'
import type { Project } from '../data/projects'
import type { PanelIndex } from '../deck/deckState'
import { formatShipped } from '../archive/Archive'
import { LOGOS } from '../logos'
import { LinkButton } from './LinkButton'
import { StageBoundary } from './StageBoundary'
import { Strip } from './Strip'
import { ensureFontsLink } from './fonts'
import type { Theme } from './themes'
import './panel.css'

export type FlagshipPanelProps = {
  project: Project
  theme: Theme
  index: PanelIndex
  isOpen: boolean
  hook: string
  pitch: string
  pitchBackdrop?: ReactNode
  pitchExtra?: ReactNode
  spec: Array<[string, string]>
  stage: ReactNode
  /** Completionist roadmap only */
  extra?: ReactNode
  /** Takes the place of the pitch and stage columns: one demo owns the whole body. */
  body?: ReactNode
}

function useFonts(href?: string) {
  useEffect(() => {
    if (href) void ensureFontsLink(href)
  }, [href])
}

export function FlagshipPanel({ project, theme, index, isOpen, hook, pitch, pitchBackdrop, pitchExtra, spec, stage, extra, body }: FlagshipPanelProps) {
  useFonts(theme.fontsHref)
  const Logo = LOGOS[project.id]
  const style = theme.vars as CSSProperties

  if (!isOpen) {
    return (
      <section className="panel panel--closed" data-theme-id={theme.id} style={style} aria-label={project.name}>
        <Strip project={project} index={index} />
      </section>
    )
  }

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
              <time dateTime={project.shipped}>{formatShipped(project.shipped)}</time>
            </div>
            <LinkButton slot={project.primary} kind="primary" />
            <LinkButton slot={project.repo} kind="repo" />
          </header>
          {body ? (
            <div className="panel-body panel-body--own">
              <StageBoundary>{body}</StageBoundary>
            </div>
          ) : (
            <div className="panel-body">
              <div className={`panel-pitch${pitchBackdrop ? ' panel-pitch--backdrop' : ''}`}>
                {pitchBackdrop}
                <div className="panel-pitch-inner">
                  {theme.id === 'studio0' ? (
                    <div className="s0-pitch-copy">
                      <p className="panel-hook">{hook}</p>
                      <p className="panel-text">{pitch}</p>
                    </div>
                  ) : (
                    <>
                      <p className="panel-hook">{hook}</p>
                      <p className="panel-text">{pitch}</p>
                    </>
                  )}
                  {pitchExtra}
                  <dl className="panel-spec">
                    {spec.map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
              <div className="panel-stage">
                <StageBoundary>{stage}</StageBoundary>
                {extra && <StageBoundary>{extra}</StageBoundary>}
              </div>
            </div>
          )}
          <footer className="panel-footer">
            <span>{`${theme.id} · ${theme.texture}`}</span>
            <span className="panel-footer-keys">← / →</span>
          </footer>
        </div>
      </div>
    </section>
  )
}
