import { Mark, type LogoProps } from './Mark'

// A milestone flag: the destination the roadmap points at.
export const Roadmap = ({ size }: LogoProps) => (
  <Mark id="roadmap" size={size} mono>
    {() => <path d="M5 5H43L33 16L43 27H13V43H5Z" fill="currentColor" />}
  </Mark>
)
