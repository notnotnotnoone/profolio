import { Mark, type LogoProps } from './Mark'

// A llama, square on from the side: two ears up, muzzle forward, long neck. It is a Llama-type model.
export const Brain = ({ size }: LogoProps) => (
  <Mark id="brain" size={size} mono>
    {() => <path fillRule="evenodd" d="M10 3H16V11H20V3H26V11H34Q42 11 42 19V27H27V45H10ZM22 16V21H27V16Z" fill="currentColor" />}
  </Mark>
)
