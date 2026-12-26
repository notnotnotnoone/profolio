/**
 * The site's own lettering. The handle only uses four letters (n, o, t, e), so they are drawn here
 * as solid blocks with thin slits cut into them. Every letter fills its whole box, whatever the
 * box's proportions, so a word is nearly a solid band: close the slits and it *is* one. The opening
 * relies on that (the words swell into ribbons), and the finale stacks the same letters as bricks.
 */

/** x, y (y down) and corner radius. */
export type Corner = readonly [x: number, y: number, r: number]
export type Glyph = { outer: Corner[]; holes: Corner[][] }
export type Letter = 'n' | 'o' | 't' | 'e'

/** The handle, broken where it breaks: one word per flagship. */
export const WORDS: readonly (readonly Letter[])[] = [
  ['n', 'o', 't'],
  ['n', 'o', 't'],
  ['n', 'o', 't'],
  ['n', 'o'],
  ['o', 'n', 'e'],
]

export function glyph(ch: Letter, w: number, h: number): Glyph {
  const m = Math.min(w, h)
  const sv = Math.min(w * 0.15, h * 0.24) // vertical slit
  const sh = Math.min(h * 0.13, w * 0.16) // horizontal slit
  const R = m * 0.44
  const r = m * 0.05
  const x1 = (w - sv) / 2
  const x2 = (w + sv) / 2
  if (ch === 'n') {
    const top = h * 0.36
    return {
      outer: [
        [0, 0, r],
        [w, 0, R],
        [w, h, r],
        [x2, h, r],
        [x2, top, sv / 2],
        [x1, top, sv / 2],
        [x1, h, r],
        [0, h, r],
      ],
      holes: [],
    }
  }
  if (ch === 'o') {
    return {
      outer: [
        [0, 0, R],
        [w, 0, R],
        [w, h, R],
        [0, h, R],
      ],
      holes: [
        [
          [x1, h * 0.29, sv / 2],
          [x2, h * 0.29, sv / 2],
          [x2, h * 0.71, sv / 2],
          [x1, h * 0.71, sv / 2],
        ],
      ],
    }
  }
  if (ch === 't') {
    const a = w * 0.2
    const b = w * 0.58
    const bar = h * 0.25
    const under = h * 0.52
    return {
      outer: [
        [a, 0, r],
        [b, 0, r],
        [b, bar, r],
        [w, bar, r],
        [w, under, r],
        [b, under, sh / 2],
        [b, under + sh, sh / 2],
        [w, under + sh, r],
        [w, h, r],
        [a, h, R],
        [a, under, r],
        [0, under, r],
        [0, bar, r],
        [a, bar, r],
      ],
      holes: [],
    }
  }
  const mouth = h * 0.59
  const eye = h * 0.27
  return {
    outer: [
      [0, 0, R],
      [w, 0, R],
      [w, mouth, r],
      [w * 0.4, mouth, sh / 2],
      [w * 0.4, mouth + sh, sh / 2],
      [w, mouth + sh, r],
      [w, h, R * 0.6],
      [0, h, R],
    ],
    holes: [
      [
        [w * 0.33, eye, sh / 2],
        [w * 0.69, eye, sh / 2],
        [w * 0.69, eye + sh, sh / 2],
        [w * 0.33, eye + sh, sh / 2],
      ],
    ],
  }
}

/** The same handle as a wall, top row first: the two short words share a row, so it stays four rows high. */
export const WALL_ROWS: readonly (readonly number[])[] = [[0], [1], [2], [3, 4]]

type Pen = {
  moveTo(x: number, y: number): unknown
  lineTo(x: number, y: number): unknown
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): unknown
}

/** Draws one closed outline on anything with canvas-style path methods (a 2D context, a THREE.Shape). */
export function trace(pen: Pen, pts: readonly Corner[], ox = 0, oy = 0, flipY = false): void {
  const n = pts.length
  const Y = (y: number) => (flipY ? -(y + oy) : y + oy)
  const cut = (i: number, toward: number): [number, number] => {
    const [x, y, r] = pts[i]
    const [tx, ty] = pts[toward]
    const d = Math.hypot(tx - x, ty - y) || 1
    const k = Math.min(r, d / 2) / d
    return [x + (tx - x) * k, y + (ty - y) * k]
  }
  for (let i = 0; i < n; i++) {
    const [ax, ay] = cut(i, (i + n - 1) % n)
    const [bx, by] = cut(i, (i + 1) % n)
    if (i === 0) pen.moveTo(ax + ox, Y(ay))
    else pen.lineTo(ax + ox, Y(ay))
    pen.quadraticCurveTo(pts[i][0] + ox, Y(pts[i][1]), bx + ox, Y(by))
  }
  const [sx, sy] = cut(0, n - 1)
  pen.lineTo(sx + ox, Y(sy))
}

/** Boxes of a word's letters laid across a band: equal widths, one thin gap between. */
export function letterBoxes(count: number, w: number, h: number): { x: number; w: number }[] {
  const gap = Math.min(h * 0.055, w * 0.02)
  const lw = (w - gap * (count - 1)) / count
  return Array.from({ length: count }, (_, i) => ({ x: i * (lw + gap), w: lw }))
}

/** Fills a word on a 2D context, spread across a w x h band at the origin. */
export function fillWord(ctx: CanvasRenderingContext2D, word: readonly Letter[], w: number, h: number): void {
  letterBoxes(word.length, w, h).forEach((box, i) => {
    const g = glyph(word[i], box.w, h)
    ctx.beginPath()
    trace(ctx, g.outer, box.x, 0)
    ctx.closePath()
    for (const hole of g.holes) {
      trace(ctx, hole, box.x, 0)
      ctx.closePath()
    }
    ctx.fill('evenodd')
  })
}
