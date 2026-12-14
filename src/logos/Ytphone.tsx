import { Mark, type LogoProps } from './Mark'

// A phone, no tile, sending what it plays over Wi-Fi: a red play button on a terminal screen,
// a teal prompt under it, and amber signal arcs leaving the side.
export const Ytphone = ({ size }: LogoProps) => (
  <Mark id="ytphone" size={size}>
    {([black, red, white, teal, amber]) => (
      <>
        <rect x="7" y="3.5" width="22" height="41" rx="4.5" fill={black} />
        <rect x="9.5" y="8.5" width="17" height="28" rx="1.5" fill="#1E1E1E" />
        <path d="M15 14.5v9l8-4.5Z" fill={red} />
        <path d="M12.5 29.5l2.5 2-2.5 2" stroke={teal} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M17 33.5h5" stroke={teal} strokeWidth="1.6" strokeLinecap="round" />
        <rect x="15.5" y="39.3" width="5" height="1.6" rx="0.8" fill={white} opacity="0.6" />
        <path d="M33 19a7 7 0 0 1 0 10M37.5 15a13 13 0 0 1 0 18" stroke={amber} strokeWidth="2.6" strokeLinecap="round" />
      </>
    )}
  </Mark>
)
