import { Mark, type LogoProps } from './Mark'

// A storage box seen square on: lid, body and the label slot that says what is inside.
export const Stash = ({ size }: LogoProps) => (
  <Mark id="stash" size={size} mono>
    {() => (
      <>
        <rect x="5" y="5" width="38" height="9" fill="currentColor" />
        <path fillRule="evenodd" d="M8 18H40V43H8ZM17 26V31H31V26Z" fill="currentColor" />
      </>
    )}
  </Mark>
)
