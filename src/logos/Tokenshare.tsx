import { Mark, type LogoProps } from './Mark'

// Three upright rounded sheets: orange fills the foot of each, and a friend's colour takes the space above it.
const SHEETS = [
  { x: 4, friend: 0, from: 8, orange: 26 },
  { x: 18.5, friend: 1, from: 14, orange: 32 },
  { x: 33, friend: 2, from: 10, orange: 22 },
]

export const Tokenshare = ({ size }: LogoProps) => (
  <Mark id="tokenshare" size={size}>
    {([, orange, violet, green, blue]) => (
      <>
        {SHEETS.map((s) => (
          <g key={s.x}>
            <rect x={s.x} y="4" width="11" height="40" rx="4" fill="#c3c2c9" />
            <path d={`M${s.x} ${s.from + 4}q0-4 4-4h3q4 0 4 4V40q0 4-4 4h-3q-4 0-4-4Z`} fill={[violet, blue, green][s.friend]} />
            <path d={`M${s.x} ${s.orange}h11V40q0 4-4 4h-3q-4 0-4-4Z`} fill={orange} />
          </g>
        ))}
      </>
    )}
  </Mark>
)
