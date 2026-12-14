import { Mark, type LogoProps } from './Mark'

// A cardboard storage box from the corner, no tile: taped flaps, a cream label, a green tag pinned on.
export const Stash = ({ size }: LogoProps) => (
  <Mark id="stash" size={size}>
    {([dark, amber, cream, green, rust]) => (
      <g stroke={dark} strokeWidth="1.6" strokeLinejoin="round">
        <path d="M24 24v20L5.5 34.5v-20Z" fill={amber} />
        <path d="M24 24v20l18.5-9.5v-20Z" fill={rust} />
        <path d="M24 4.5 42.5 14 24 24 5.5 14.5Z" fill={cream} />
        <path d="M14.8 9.3 33.3 19" stroke={amber} strokeWidth="3.4" strokeLinecap="butt" />
        <path d="M9.5 24.5l9 4.6v5.4l-9-4.6Z" fill={cream} strokeWidth="1.2" />
        <circle cx="35" cy="29.5" r="2.8" fill={green} strokeWidth="1.4" />
      </g>
    )}
  </Mark>
)
