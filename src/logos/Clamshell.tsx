import { Mark, type LogoProps } from './Mark'

// A closed laptop clamshell in dark indigo & twilight amber with a glowing `>_` terminal heartbeat.
export const Clamshell = ({ size }: LogoProps) => (
  <Mark id="clamshell" size={size}>
    {([bg, sky, amber, mint, ink]) => (
      <g>
        <rect x="4" y="6" width="40" height="36" rx="8" fill={bg} />
        <path d="M12 18h24l-2.5 11H14.5Z" fill={ink} stroke={sky} strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="9" y="30" width="30" height="4.5" rx="2.2" fill={sky} />
        <path d="M17 21.5 20.5 23.5 17 25.5" stroke={amber} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="22.5" y1="25.5" x2="27" y2="25.5" stroke={amber} strokeWidth="2" strokeLinecap="round" />
        <circle cx="35.5" cy="12" r="2.3" fill={mint} />
      </g>
    )}
  </Mark>
)
