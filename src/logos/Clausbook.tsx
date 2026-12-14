import { Mark, type LogoProps } from './Mark'

// An open book whose pages are a night sky with the northern lights, red cover showing at the edges
// and a red ribbon bookmark hanging out of the spine.
export const Clausbook = ({ size }: LogoProps) => (
  <Mark id="clausbook" size={size}>
    {([night, red, cream, aurora, violet]) => (
      <>
        <path d="M2.5 13Q13 8.5 24 12.5 35 8.5 45.5 13v27Q35 35.5 24 39.5 13 35.5 2.5 40Z" fill={red} />
        <path d="M5 11.5Q14 7 23.3 10.8v26.4Q14 33 5 37.2Z" fill={night} />
        <path d="M24.7 10.8Q34 7 43 11.5v25.7q-9-4.2-18.3 0Z" fill={night} />
        <path d="M7 21q4-6 8-2t7-2M26.5 17q4-5 8-1.5t6.5-2" stroke={aurora} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M7.5 27q4-4 7.5-1.5t7-1.5M27 23q4-4 7.5-1t6.5-1.5" stroke={violet} strokeWidth="2" strokeLinecap="round" opacity="0.9" />
        <circle cx="11" cy="14.5" r="1" fill={cream} />
        <circle cx="37" cy="31" r="1" fill={cream} />
        <path d="M26 36.6V46l2.5-2.6L31 46v-10.6Q28.4 35.4 26 36.6Z" fill={red} />
      </>
    )}
  </Mark>
)
