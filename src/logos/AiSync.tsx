import { Mark, type LogoProps } from './Mark'

const C = 24
const R = 14
const at = (deg: number, r = R) => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)] as const
const f = (n: number) => n.toFixed(2)

/** A clockwise arc from `a` to `b` degrees ending in an arrowhead that follows the circle. */
function arrow(a: number, b: number) {
  const [x0, y0] = at(a)
  const [x1, y1] = at(b)
  const t = ((b + 90) * Math.PI) / 180 // tangent direction at b, clockwise
  const [tx, ty] = [Math.cos(t), Math.sin(t)]
  const [nx, ny] = [-ty, tx]
  const tip = [x1 + tx * 5, y1 + ty * 5]
  const l = [x1 - nx * 4.5, y1 - ny * 4.5]
  const r = [x1 + nx * 4.5, y1 + ny * 4.5]
  return {
    arc: `M${f(x0)} ${f(y0)}A${R} ${R} 0 0 1 ${f(x1)} ${f(y1)}`,
    head: `M${f(tip[0])} ${f(tip[1])}L${f(l[0])} ${f(l[1])}L${f(r[0])} ${f(r[1])}Z`,
  }
}
const TOP = arrow(170, 290)
const BOTTOM = arrow(350, 110)

// Two arrows chasing each other round a config chip: one source of truth, synced both ways. No tile.
export const AiSync = ({ size }: LogoProps) => (
  <Mark id="ai-sync" size={size}>
    {([bg, blue, text, green, amber]) => (
      <>
        <path d={TOP.arc} stroke={blue} strokeWidth="3.6" strokeLinecap="round" />
        <path d={TOP.head} fill={blue} />
        <path d={BOTTOM.arc} stroke={green} strokeWidth="3.6" strokeLinecap="round" />
        <path d={BOTTOM.head} fill={green} />
        <rect x="17.5" y="17.5" width="13" height="13" rx="3" fill={bg} />
        <path d="M21 22h6M21 26h3.5" stroke={text} strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="27.2" cy="26" r="1.2" fill={amber} />
      </>
    )}
  </Mark>
)
