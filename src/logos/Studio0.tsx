import { Mark, type LogoProps } from './Mark'

/** 3x5 dot-matrix glyphs, like the Doto display face; each string is one row. */
const GLYPHS = {
  S: ['###', '#..', '###', '..#', '###'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
  '0': ['###', '#.#', '#.#', '#.#', '###'],
}
const PX = 2
/** "S/0" as one path of 2px squares, centred on the keycap's top face. */
const LEGEND = (['S', '/', '0'] as const)
  .flatMap((ch, k) =>
    GLYPHS[ch].flatMap((row, y) =>
      [...row].map((c, x) => (c === '#' ? `M${13 + (k * 4 + x) * PX} ${15 + y * PX}h${PX}v${PX}h-${PX}Z` : '')),
    ),
  )
  .join('')

// A chunky toy keycap from just above: the flared skirt shows all round, deepest at the front, with
// the dished top face inset in it and a dot-matrix legend.
export const Studio0 = ({ size }: LogoProps) => (
  <Mark id="studio0" size={size}>
    {([, tang, butter]) => (
      <>
        <path d="M9.5 4.5h29q3 0 3.4 3l2.8 33q.3 3.5-3.2 3.5H6.5Q3 44 3.3 40.5l2.8-33q.4-3 3.4-3Z" fill="#D9651A" stroke="#12263A" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="10" y="7.5" width="28" height="28" rx="5" fill={tang} stroke="#12263A" strokeWidth="1.4" />
        <path d="M14 11h11" stroke={butter} strokeWidth="2" strokeLinecap="round" />
        <path d={LEGEND} fill="#12263A" />
      </>
    )}
  </Mark>
)
