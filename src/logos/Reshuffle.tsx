import { Mark, type LogoProps } from './Mark'

// Two strands swapping places, one passing over the other.
export const Reshuffle = ({ size }: LogoProps) => (
  <Mark id="reshuffle" size={size} mono>
    {() => (
      <>
        <mask id="reshuffle-weave">
          <rect width="48" height="48" fill="#fff" />
          <path d="M5 34H16L32 14H43" stroke="#000" strokeWidth="16" />
        </mask>
        <path d="M5 14H16L32 34H43" stroke="currentColor" strokeWidth="8" mask="url(#reshuffle-weave)" />
        <path d="M5 34H16L32 14H43" stroke="currentColor" strokeWidth="8" />
      </>
    )}
  </Mark>
)
