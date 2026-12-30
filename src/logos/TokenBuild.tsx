import { Mark, type LogoProps } from './Mark'

// Three bars, each bigger and clearer than the one before: the same thing, better every night.
export const TokenBuild = ({ size }: LogoProps) => (
  <Mark id="tokenbuild" size={size} mono>
    {() => (
      <g fill="currentColor">
        <rect x="5" y="31" width="38" height="11" rx="2.5" />
        <rect x="5" y="18" width="25" height="10" rx="2.5" opacity="0.65" />
        <rect x="5" y="6" width="13" height="9" rx="2.5" opacity="0.35" />
      </g>
    )}
  </Mark>
)
