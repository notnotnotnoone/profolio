import { Mark, type LogoProps } from './Mark'

// The branching node, no tile: one router fanning out to three upstreams. The coral one is drawn as an
// empty ring, a provider that has gone down, because routing around that is the whole point.
export const Flexrouter = ({ size }: LogoProps) => (
  <Mark id="flexrouter" size={size}>
    {([bg, em, cy, vi, co]) => (
      <>
        <path d="M11 24c8 0 8-13 16-13h5M11 24h21M11 24c8 0 8 13 16 13h5" stroke={em} strokeWidth="3" strokeLinecap="round" />
        <circle cx="10" cy="24" r="6" fill={em} />
        <circle cx="10" cy="24" r="2.2" fill={bg} />
        <circle cx="38" cy="11" r="4.2" fill={cy} />
        <circle cx="38" cy="24" r="4.2" fill={vi} />
        <circle cx="38" cy="37" r="3.2" stroke={co} strokeWidth="2" />
      </>
    )}
  </Mark>
)
