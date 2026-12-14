import { Mark, type LogoProps } from './Mark'

const COLS = [9.5, 18, 26.5, 35]

// The temple front, no tile: a pediment with a gold vote at its centre, four columns, a stepped base.
export const Agora = ({ size }: LogoProps) => (
  <Mark id="agora" size={size}>
    {([, wine, ink, gold]) => (
      <>
        <path d="M3.5 16 24 4.5 44.5 16Z" fill={ink} />
        <circle cx="24" cy="11.8" r="2.6" fill={gold} />
        <rect x="5" y="17.5" width="38" height="4" rx="0.6" fill={ink} />
        {COLS.map((x) => (
          <g key={x}>
            <rect x={x - 1} y="22.5" width="5.5" height="2" fill={wine} />
            <rect x={x} y="24" width="3.5" height="13" fill={wine} />
          </g>
        ))}
        <rect x="5" y="37.5" width="38" height="3" fill={ink} />
        <rect x="2.5" y="41" width="43" height="3" fill={ink} />
      </>
    )}
  </Mark>
)
