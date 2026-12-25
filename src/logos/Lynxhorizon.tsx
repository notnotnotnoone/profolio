import { Mark, type LogoProps } from './Mark'

// Lynx ear tufts over a vermillion horizon bar: how far the agent still has to go.
export const Lynxhorizon = ({ size }: LogoProps) => (
  <Mark id="lynxhorizon" size={size}>
    {([, ink, vermillion]) => (
      <>
        <path d="M5 30V5L22 23V30ZM43 30V5L26 23V30Z" fill={ink} />
        <rect x="5" y="35" width="38" height="7" fill={vermillion} />
      </>
    )}
  </Mark>
)
