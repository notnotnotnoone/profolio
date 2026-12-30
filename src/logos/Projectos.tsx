import { Mark, type LogoProps } from './Mark'

// One idea above, the three it splits into below: the map in its smallest form.
export const Projectos = ({ size }: LogoProps) => (
  <Mark id="projectos" size={size} mono>
    {() => (
      <>
        <rect x="16" y="6" width="16" height="13" rx="3" fill="currentColor" />
        <path d="M24 19V29M10 29H38M10 29V31M38 29V31" stroke="currentColor" strokeWidth="3" />
        <rect x="4" y="31" width="12" height="11" rx="3" fill="currentColor" />
        <rect x="18" y="31" width="12" height="11" rx="3" fill="currentColor" />
        <rect x="32" y="31" width="12" height="11" rx="3" fill="currentColor" />
      </>
    )}
  </Mark>
)
