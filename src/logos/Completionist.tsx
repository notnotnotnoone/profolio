import { Mark, type LogoProps } from './Mark'

// The Tab key: an arrow driving into a wall, the amber suggestion accepted against the cream cursor.
export const Completionist = ({ size }: LogoProps) => (
  <Mark id="completionist" size={size}>
    {([, amber, , cream]) => (
      <>
        <path d="M5 24H26M16 11L28 24L16 37" stroke={amber} strokeWidth="7" />
        <rect x="36" y="8" width="7" height="32" fill={cream} />
      </>
    )}
  </Mark>
)
