import { Mark, type LogoProps } from './Mark'

// A folder with a voice waveform cut out of it: speech filed straight into a folder.
// Tangerine is darkened from the palette so it holds 3:1 on the white keycap and panel.
export const Studio0 = ({ size }: LogoProps) => (
  <Mark id="studio0" size={size}>
    {() => <path fillRule="evenodd" d="M5 8H21L26 14H43V41H5ZM10.5 22V34H15.5V22ZM21.5 18V34H26.5V18ZM32.5 25V34H37.5V25Z" fill="#E0670B" />}
  </Mark>
)
