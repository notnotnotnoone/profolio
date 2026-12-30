import { Mark, type LogoProps } from './Mark'

// The app icon's five rounded sound bars, tallest in the middle, drawn as one live waveform.
export const Audiostream = ({ size }: LogoProps) => (
  <Mark id="audiostream" size={size} mono>
    {() => (
      <>
        <rect x="8.25" y="20" width="4.5" height="8" rx="2.25" fill="currentColor" />
        <rect x="15" y="17" width="4.5" height="14" rx="2.25" fill="currentColor" />
        <rect x="21.75" y="12" width="4.5" height="24" rx="2.25" fill="currentColor" />
        <rect x="28.5" y="15.5" width="4.5" height="17" rx="2.25" fill="currentColor" />
        <rect x="35.25" y="19.5" width="4.5" height="9" rx="2.25" fill="currentColor" />
      </>
    )}
  </Mark>
)
