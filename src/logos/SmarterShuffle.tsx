import { Mark, type LogoProps } from './Mark'

// A solar system star with orbiting music-planet rings and a glowing comet arc.
export const SmarterShuffle = ({ size }: LogoProps) => (
  <Mark id="smarter-shuffle" size={size}>
    {([space, cyan, blue, amber, coral]) => (
      <g>
        <rect x="4" y="4" width="40" height="40" rx="10" fill={space} />
        <ellipse cx="24" cy="24" rx="15" ry="7.5" transform="rotate(-24 24 24)" stroke={blue} strokeWidth="1.5" strokeDasharray="3 2.5" />
        <ellipse cx="24" cy="24" rx="11" ry="15.5" transform="rotate(28 24 24)" stroke={cyan} strokeWidth="1.3" opacity="0.65" />
        <circle cx="24" cy="24" r="5" fill={amber} />
        <circle cx="36" cy="18.5" r="2.6" fill={cyan} />
        <circle cx="14.5" cy="31" r="2.2" fill={coral} />
        <circle cx="16.5" cy="14" r="1.5" fill="#F4F7FF" />
      </g>
    )}
  </Mark>
)
