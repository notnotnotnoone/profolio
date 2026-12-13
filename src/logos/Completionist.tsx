import { Mark, type LogoProps } from './Mark'

// Interstate-style shield with a highway-sign "C".
export const Completionist = ({ size }: LogoProps) => (
  <Mark id="completionist" size={size}>
    {([green, amber, asphalt, cream]) => (
      <>
        <path d="M24 3c5 3 11 4 17 4v17c0 10-7 17-17 21C14 41 7 34 7 24V7c6 0 12-1 17-4Z" fill={asphalt} />
        <path d="M24 5.5c4.6 2.7 10 3.8 15 3.9v14.6c0 8.7-6 14.7-15 18.5C15 38.7 9 32.7 9 24V9.400c5-.1 10.4-1.2 15-3.900Z" fill={green} stroke={cream} strokeWidth="1.6" />
        <path d="M9 9.400c5-.1 10.4-1.2 15-3.9 4.6 2.7 10 3.8 15 3.900V14H9Z" fill={amber} />
        <path d="M31 21.500a8.3 8.3 0 1 0 0 8.6" stroke={cream} strokeWidth="4" strokeLinecap="round" />
      </>
    )}
  </Mark>
)
