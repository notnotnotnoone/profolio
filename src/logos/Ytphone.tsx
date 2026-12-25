import { Mark, type LogoProps } from './Mark'

// A phone whose screen is a play button.
export const Ytphone = ({ size }: LogoProps) => (
  <Mark id="ytphone" size={size} mono>
    {() => <path fillRule="evenodd" d="M12 5H36V43H12ZM19 14V32L32 23Z" fill="currentColor" />}
  </Mark>
)
