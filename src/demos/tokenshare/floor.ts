/** The words printed on the floor (months, and the five names), one canvas for each end of the zoom. */
import { MONTHS, monthOf, PEOPLE, WEEKS } from './data'
import { FAR, HALF, NEAR, WEEK_X } from './scene'

/** Half the floor area each print covers, world units. */
export const FLOOR_EXTENT: ReadonlyArray<[number, number]> = [
  [6.6, 5],
  [6.6, 3.2],
]
const PX = 170

export function printFloor(): HTMLCanvasElement[] {
  return [FAR, NEAR].map((lens, j) => {
    const [ex, ez] = FLOOR_EXTENT[j]
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(ex * 2 * PX)
    canvas.height = Math.round(ez * 2 * PX)
    const ctx = canvas.getContext('2d')!
    ctx.scale(PX, PX)
    ctx.translate(ex, ez)
    // Months run along the front edge of the front plan.
    const front = (j ? 0 : 2 * lens.RP) + lens.DZ
    ctx.font = '500 0.27px Geist, sans-serif'
    ctx.textBaseline = 'top'
    MONTHS.forEach((month, m) => {
      const first = Array.from({ length: WEEKS }, (_, i) => i).find((i) => monthOf(i) === m)!
      ctx.fillText(month, WEEK_X[first] - 0.04, front + 0.13)
    })
    if (!j) {
      ctx.font = '600 0.4px Geist, sans-serif'
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      PEOPLE.forEach((p, r) => ctx.fillText(p.name, -HALF - 0.2, (2 - r) * lens.RP))
    }
    return canvas
  })
}
