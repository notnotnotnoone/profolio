import { Mark, type LogoProps } from './Mark'

// One line finding its way up through a brick wall.
export const TokenSolve = ({ size }: LogoProps) => (
  <Mark id="tokensolve" size={size}>
    {([, orange, brick]) => (
      <>
        <g fill={brick}>
          <rect x="3" y="5" width="18" height="9" rx="2.5" />
          <rect x="33" y="5" width="12" height="9" rx="2.5" />
          <rect x="3" y="17" width="12" height="9" rx="2.5" />
          <rect x="27" y="17" width="18" height="9" rx="2.5" />
        </g>
        <path d="M8 43c0-9 13-6 13-16.5S27 16 27 4" stroke={orange} strokeWidth="5" strokeLinecap="round" />
      </>
    )}
  </Mark>
)
