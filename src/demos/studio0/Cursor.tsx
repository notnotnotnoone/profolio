// The crew cursors, trimmed from studio0/src/pill/director.ts: toy-style hands, each drawn twice (a fat white
// outline layer under a role-coloured fill) so overlapping parts read as one chunky silhouette, plus the name
// badge and a short line of what it is doing.
import type { CSSProperties, ReactNode } from 'react'

export type Role = 'jev' | 'volt' | 'onyx'
export type Shape = 'ptr' | 'open' | 'grab'
export type CursorState = { x: number; y: number; shape: Shape; say: string; on: boolean }

const NAME: Record<Role, string> = { jev: 'JEV', volt: 'VOLT', onyx: 'ONYX' }

function Layer({ cls, children }: { cls: string; children: ReactNode }) {
  return (
    <g className={cls}>
      <g className="o">{children}</g>
      <g className="f">{children}</g>
    </g>
  )
}

const PTR = <path d="M1.5 1.5 L6 18.2 L9.4 11.2 L16.8 7.4 Z" />
const OPEN = (
  <>
    <rect x="-5" y="3" width="2.8" height="7.6" rx="1.4" transform="rotate(-36 -2.4 10)" />
    <rect x="-1.4" y="-3.4" width="2.6" height="9" rx="1.3" />
    <rect x="1.7" y="-4.8" width="2.6" height="10" rx="1.3" />
    <rect x="4.8" y="-3.8" width="2.6" height="9" rx="1.3" />
    <rect x="7.9" y="-1.4" width="2.4" height="7" rx="1.2" />
    <rect x="-2.4" y="2.4" width="12.4" height="10.4" rx="4.2" />
  </>
)
const GRAB = (
  <>
    <rect x="-1.4" y="-0.2" width="2.6" height="5" rx="1.3" />
    <rect x="1.7" y="-0.8" width="2.6" height="5.6" rx="1.3" />
    <rect x="4.8" y="-0.4" width="2.6" height="5.2" rx="1.3" />
    <rect x="7.9" y="0.6" width="2.4" height="4.4" rx="1.2" />
    <rect x="-2.4" y="2.4" width="12.4" height="10" rx="4.4" />
    <rect x="-4.8" y="3.6" width="2.8" height="6" rx="1.4" transform="rotate(-24 -3.4 9)" />
  </>
)

export function Cursor({ role, state }: { role: Role; state: CursorState }) {
  const flip = state.x > 0.8
  return (
    <div
      className={`s0-cur${state.on ? ' on' : ''}${flip ? ' flip' : ''}`}
      data-r={role}
      data-s={state.shape}
      style={{ left: `${state.x * 100}%`, top: `${state.y * 100}%` } as CSSProperties}
      aria-hidden="true"
    >
      <svg className="s0-hand" viewBox="-8 -7 28 30" width="28" height="30">
        <Layer cls="s-ptr">{PTR}</Layer>
        <Layer cls="s-open">{OPEN}</Layer>
        <Layer cls="s-grab">{GRAB}</Layer>
      </svg>
      <span className="s0-row">
        <b>{NAME[role]}</b>
        {state.say && <i>{state.say}</i>}
      </span>
    </div>
  )
}
