import type { ReactNode } from 'react'
import { StageBoundary } from './StageBoundary'

export type PanelBodyProps = {
  hook: string
  pitch: ReactNode
  pitchBackdrop?: ReactNode
  pitchExtra?: ReactNode
  spec: Array<[string, string]>
  stage: ReactNode
  /** Completionist roadmap only */
  extra?: ReactNode
  /** Wraps the hook and pitch together (STUDIO/0's frosted card). */
  copyClass?: string
}

/** The preset every project shares: what it is on the left, the demo on the right. */
export function PanelBody({ hook, pitch, pitchBackdrop, pitchExtra, spec, stage, extra, copyClass }: PanelBodyProps) {
  const copy = (
    <>
      <p className="panel-hook">{hook}</p>
      <p className="panel-text">{pitch}</p>
    </>
  )
  return (
    <div className="panel-body">
      <div className={`panel-pitch${pitchBackdrop ? ' panel-pitch--backdrop' : ''}`}>
        {pitchBackdrop}
        <div className="panel-pitch-inner">
          {copyClass ? <div className={copyClass}>{copy}</div> : copy}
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
  )
}
