import { Mark, type LogoProps } from './Mark'

// Three columns under a pediment, each topped by a vote dot. Warm paper, ink-blue and wine.
export const Agora = ({ size }: LogoProps) => (
  <Mark id="agora" size={size}>
    {([paper, wine, ink, gold, sage]) => (
      <>
        <rect width="48" height="48" rx="3" fill={paper} />
        <path d="M6 18 24 7l18 11Z" fill={ink} />
        <rect x="6" y="18" width="36" height="3" fill={ink} />
        <rect x="10" y="23" width="5" height="16" fill={wine} />
        <rect x="21.5" y="23" width="5" height="16" fill={wine} />
        <rect x="33" y="23" width="5" height="16" fill={wine} />
        <rect x="6" y="40" width="36" height="3" fill={ink} />
        <circle cx="24" cy="13.5" r="2.3" fill={gold} />
        <circle cx="17" cy="15.5" r="1.4" fill={sage} />
        <circle cx="31" cy="15.5" r="1.4" fill={sage} />
      </>
    )}
  </Mark>
)
