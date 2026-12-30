import { Mark, type LogoProps } from './Mark'

// One tank of your plan, and a line out to each of the three apps.
export const TokenSuite = ({ size }: LogoProps) => (
  <Mark id="tokensuite" size={size}>
    {([, orange, violet, green, blue]) => (
      <>
        <path d="M24 24V38M24 24 9 38M24 24 39 38" stroke="#8d8b96" strokeWidth="3" strokeLinecap="round" />
        <rect x="14" y="3" width="20" height="25" rx="5" fill="#c3c2c9" />
        <path d="M14 13h20v10q0 5-5 5H19q-5 0-5-5Z" fill={orange} />
        <circle cx="9" cy="39" r="6" fill={violet} />
        <circle cx="24" cy="39" r="6" fill={blue} />
        <circle cx="39" cy="39" r="6" fill={green} />
      </>
    )}
  </Mark>
)
