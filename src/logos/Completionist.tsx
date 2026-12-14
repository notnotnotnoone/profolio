import { Mark, type LogoProps } from './Mark'

// Interstate shield: the double-arched crown, sides that swell and meet in a point. Amber crown band,
// highway-green body inside a cream border, and a sign-weight "C".
const OUTER = 'M3.5 8C10 4 17 4 24 8c7-4 14-4 20.5 0v14c0 12-8.5 19-20.5 23.5C12 41 3.5 34 3.5 22Z'
const INNER = 'M6.5 10.2C12 7.4 18 7.4 24 10.8c6-3.4 12-3.4 17.5-.6V22c0 10.2-7.2 16.2-17.5 20.3C13.7 38.2 6.5 32.2 6.5 22Z'
const CROWN = 'M6.5 10.2C12 7.4 18 7.4 24 10.8c6-3.4 12-3.4 17.5-.6V17h-35Z'

export const Completionist = ({ size }: LogoProps) => (
  <Mark id="completionist" size={size}>
    {([green, amber, asphalt, cream]) => (
      <>
        <path d={OUTER} fill={cream} stroke={asphalt} strokeWidth="1" />
        <path d={INNER} fill={green} />
        <path d={CROWN} fill={amber} />
        <path d="M30.5 24.5a7 7 0 1 0 0 7" stroke={cream} strokeWidth="3.8" strokeLinecap="round" />
      </>
    )}
  </Mark>
)
