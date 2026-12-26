import { Mark, type LogoProps } from './Mark'

// A barn that is also a fridge: pitched roof, freezer door over fridge door, a handle on each.
export const FarmToFridge = ({ size }: LogoProps) => (
  <Mark id="farmtofridge" size={size} mono>
    {() => (
      <>
        <path fillRule="evenodd" d="M24 4L41 15V21H7V15ZM12 14V18H16V14Z" fill="currentColor" />
        <path fillRule="evenodd" d="M7 25H41V44H7ZM12 29V37H16V29Z" fill="currentColor" />
      </>
    )}
  </Mark>
)
