import { Mark, type LogoProps } from './Mark'

// One node fanning out to three upstreams: the branching-node mark.
export const Flexrouter = ({ size }: LogoProps) => (
  <Mark id="flexrouter" size={size}>
    {([bg, em, cy, vi, co]) => (
      <>
        <rect width="48" height="48" rx="9" fill={bg} />
        <path d="M11 24h8c5 0 5-11 11-11h4M19 24h15M19 24c5 0 5 11 11 11h4" stroke={em} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="11" cy="24" r="4.2" fill={em} />
        <circle cx="37" cy="13" r="3" fill={cy} />
        <circle cx="37" cy="24" r="3" fill={vi} />
        <circle cx="37" cy="35" r="3" fill={co} />
      </>
    )}
  </Mark>
)
