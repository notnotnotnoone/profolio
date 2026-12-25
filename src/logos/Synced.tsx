import { Mark, type LogoProps } from './Mark'

// One hub cut into four equal quarters, one for each agent it keeps in step.
export const Synced = ({ size }: LogoProps) => (
  <Mark id="synced" size={size} mono>
    {() => <path d="M21.5 5A19 19 0 0 0 5 21.5H21.5ZM26.5 5V21.5H43A19 19 0 0 0 26.5 5ZM5 26.5A19 19 0 0 0 21.5 43V26.5ZM26.5 26.5V43A19 19 0 0 0 43 26.5Z" fill="currentColor" />}
  </Mark>
)
