import { Mark, type LogoProps } from './Mark'

// A vermillion half-sun rising behind an ink horizon rule, two pointed lynx ears breaking its top,
// and three descending step ticks on the right like remaining work in a countdown.
export const Lynxhorizon = ({ size }: LogoProps) => (
  <Mark id="lynxhorizon" size={size}>
    {([, ink, verm, cobalt]) => (
      <>
        <path d="M9.5 24 11.5 7 22 15.5Z" fill={ink} />
        <path d="M25.5 14.5 35 6.5 35.5 23Z" fill={ink} />
        <path d="M8 29a12 12 0 0 1 24 0Z" fill={verm} />
        <rect x="4" y="28.5" width="32" height="3.4" rx="1.7" fill={ink} />
        <rect x="12" y="35" width="16" height="2.6" rx="1.3" fill={cobalt} />
        <rect x="15" y="40" width="10" height="2.2" rx="1.1" fill={cobalt} opacity="0.55" />
        <rect x="37" y="13" width="7" height="3.4" rx="1.7" fill={cobalt} />
        <rect x="39" y="20" width="5" height="3.4" rx="1.7" fill={ink} />
        <rect x="41" y="27" width="3" height="3.4" rx="1.7" fill={verm} />
      </>
    )}
  </Mark>
)
