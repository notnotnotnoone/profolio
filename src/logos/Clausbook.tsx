import { Mark, type LogoProps } from './Mark'

// Northern lights over a night sky, a red cap resting on the desk.
export const Clausbook = ({ size }: LogoProps) => (
  <Mark id="clausbook" size={size}>
    {([night, red, cream, aurora, violet]) => (
      <>
        <rect width="48" height="48" rx="8" fill={night} />
        <path d="M0 15c8-9 14 3 24-4s16 2 24-3v9c-8 5-14-4-24 3S8 24 0 24Z" fill={aurora} opacity="0.85" />
        <path d="M0 22c8-7 14 3 24-3s16 3 24-2v6c-8 4-14-3-24 3S8 30 0 30Z" fill={violet} opacity="0.7" />
        <rect x="0" y="38" width="48" height="10" fill="#07102A" />
        <path d="M13 38c0-9 6-16 15-14l3 5-4 9Z" fill={red} />
        <rect x="11" y="35" width="22" height="5" rx="2.5" fill={cream} />
        <circle cx="32" cy="29" r="3" fill={cream} />
      </>
    )}
  </Mark>
)
