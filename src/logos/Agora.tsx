import { Mark, type LogoProps } from './Mark'

// Two voices as speech drops, sharp corners turned away from each other, one on each side of the argument.
export const Agora = ({ size }: LogoProps) => (
  <Mark id="agora" size={size} mono>
    {() => (
      <>
        <path d="M15 5A10 10 0 0 1 25 15A10 10 0 0 1 15 25H5V15A10 10 0 0 1 15 5Z" fill="currentColor" />
        <path d="M33 23H43V33A10 10 0 0 1 33 43A10 10 0 0 1 23 33A10 10 0 0 1 33 23Z" fill="currentColor" />
      </>
    )}
  </Mark>
)
