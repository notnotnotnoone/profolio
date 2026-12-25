import { Mark, type LogoProps } from './Mark'

// A moon for the lid shut, with one dot still awake in its hollow.
export const Coma = ({ size }: LogoProps) => (
  <Mark id="coma" size={size} mono>
    {() => (
      <>
        <path d="M21.84 5.12A19 19 0 1 0 42.88 26.16A15 15 0 0 1 21.84 5.12Z" fill="currentColor" />
        <circle cx="33" cy="15" r="5.5" fill="currentColor" />
      </>
    )}
  </Mark>
)
