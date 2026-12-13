import { Mark, type LogoProps } from './Mark'

// A storage box seen from the corner, with a taped label.
export const Stash = ({ size }: LogoProps) => (
  <Mark id="stash" size={size}>
    {([dark, amber, cream, green, rust]) => (
      <>
        <rect width="48" height="48" rx="8" fill={dark} />
        <path d="M24 9 39 16.500v15L24 39 9 31.500v-15Z" fill={amber} />
        <path d="M24 9 39 16.5 24 24 9 16.500Z" fill={cream} />
        <path d="M24 24v15L9 31.500v-15Z" fill={amber} />
        <path d="M24 24v15l15-7.500v-15Z" fill={rust} />
        <rect x="12" y="23" width="8" height="5" rx="1" transform="rotate(26 12 23)" fill={cream} />
        <circle cx="35" cy="33" r="3" fill={green} stroke={dark} strokeWidth="1.5" />
      </>
    )}
  </Mark>
)
