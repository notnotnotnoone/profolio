import { Mark, type LogoProps } from './Mark'

// Terminal-style phone: a play triangle on screen, scan-dots below, and a signal arc.
export const Ytphone = ({ size }: LogoProps) => (
  <Mark id="ytphone" size={size}>
    {([black, red, white, teal, amber]) => (
      <>
        <rect width="48" height="48" rx="4" fill={black} />
        <rect x="14" y="7" width="20" height="34" rx="3" stroke={white} strokeWidth="2" />
        <path d="M21 14.500v10l8.5-5Z" fill={red} />
        <path d="M18 31h4v4h-4Zm8 0h4v4h-4" fill={teal} />
        <rect x="18" y="35" width="4" height="2" fill={teal} />
        <path d="M38 14a8 8 0 0 1 0 12M41.5 11a13 13 0 0 1 0 18" stroke={amber} strokeWidth="2" strokeLinecap="round" />
      </>
    )}
  </Mark>
)
