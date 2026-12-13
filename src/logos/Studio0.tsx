import { Mark, type LogoProps } from './Mark'

// S/0 keycap on a pixel grid, in the studio's bright flat palette.
export const Studio0 = ({ size }: LogoProps) => (
  <Mark id="studio0" size={size}>
    {([white, tang, butter, sky, mint]) => (
      <>
        <rect x="3.5" y="3.5" width="41" height="41" rx="6" fill={white} stroke="#1B1A17" strokeWidth="1.5" />
        <rect x="8" y="9" width="32" height="29" rx="5" fill={tang} stroke="#1B1A17" strokeWidth="1.5" />
        <rect x="8" y="9" width="32" height="6" rx="3" fill={butter} opacity="0.7" />
        <rect x="8" y="41" width="9" height="3" fill={sky} />
        <rect x="17" y="41" width="9" height="3" fill={mint} />
        <text x="24" y="31" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontWeight="700" fontSize="15" fill="#1B1A17">
          S/0
        </text>
      </>
    )}
  </Mark>
)
