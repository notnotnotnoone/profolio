import { Mark, type LogoProps } from './Mark'

// An overhead guide sign on two posts, no tile: a route arrow bending off to the next exit, the
// stops along it in yellow, and a yellow exit tab on the corner.
export const RoadmapGen = ({ size }: LogoProps) => (
  <Mark id="roadmap-gen" size={size}>
    {([slate, green, yellow, white]) => (
      <>
        <rect x="12" y="28" width="3" height="17" rx="1" fill={slate} />
        <rect x="33" y="28" width="3" height="17" rx="1" fill={slate} />
        <rect x="27" y="3" width="15" height="7" rx="1.5" fill={yellow} />
        <rect x="3" y="8" width="42" height="22" rx="3" fill={green} />
        <rect x="5" y="10" width="38" height="18" rx="1.8" stroke={white} strokeWidth="1.3" />
        <path d="M10 23.5h12q5 0 8-4l3-4" stroke={white} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M29.5 14.2l5-1.7.3 5.2Z" fill={white} stroke={white} strokeWidth="1" strokeLinejoin="round" />
        <circle cx="12" cy="23.5" r="1.8" fill={yellow} />
        <circle cx="20" cy="23.5" r="1.8" fill={yellow} />
        <path d="M30 6.5h8" stroke={slate} strokeWidth="1.4" strokeLinecap="round" />
      </>
    )}
  </Mark>
)
