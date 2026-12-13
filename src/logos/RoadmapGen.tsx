import { Mark, type LogoProps } from './Mark'

// Highway guide sign over a road that bends away: the roadmap as a route.
export const RoadmapGen = ({ size }: LogoProps) => (
  <Mark id="roadmap-gen" size={size}>
    {([slate, green, yellow, white, blue]) => (
      <>
        <rect width="48" height="48" rx="5" fill={slate} />
        <rect x="9" y="6" width="30" height="13" rx="2" fill={green} stroke={white} strokeWidth="1.2" />
        <path d="M14 12.500h14m-4-3.5 4 3.5-4 3.5" stroke={white} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M17 44 22 24h4l6 20Z" fill="#374151" />
        <path d="M24 42 24 38m0-4 0-4m.5-3v-2" stroke={yellow} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="38" cy="33" r="2.6" fill={blue} />
        <circle cx="10" cy="29" r="2.6" fill={yellow} />
      </>
    )}
  </Mark>
)
