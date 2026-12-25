import { Mark, type LogoProps } from './Mark'

// One way in, two routes out, and the third route is a dead end: requests fork around the failure.
export const Flexrouter = ({ size }: LogoProps) => (
  <Mark id="flexrouter" size={size}>
    {([, emerald, , , coral]) => (
      <>
        <path d="M5 24H15L27 11H43M15 24L27 37H43" stroke={emerald} strokeWidth="8" />
        <rect x="25" y="19.5" width="9" height="9" fill={coral} />
      </>
    )}
  </Mark>
)
