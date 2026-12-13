import { Mark, type LogoProps } from './Mark'

// Two opposing arrows closing a loop around a shared centre: config kept in sync.
export const AiSync = ({ size }: LogoProps) => (
  <Mark id="ai-sync" size={size}>
    {([bg, blue, text, green, amber]) => (
      <>
        <rect width="48" height="48" rx="6" fill={bg} />
        <path d="M12 21a12.5 12.5 0 0 1 22-5" stroke={blue} strokeWidth="3" strokeLinecap="round" />
        <path d="m36 8 .5 9.5-9-1.500Z" fill={blue} />
        <path d="M36 27a12.5 12.5 0 0 1-22 5" stroke={green} strokeWidth="3" strokeLinecap="round" />
        <path d="m12 40-.5-9.5 9 1.500Z" fill={green} />
        <rect x="20" y="20" width="8" height="8" rx="1.5" fill={text} />
        <rect x="22.5" y="22.5" width="3" height="3" fill={amber} />
      </>
    )}
  </Mark>
)
