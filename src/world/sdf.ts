/** Signed distance fields of the word bands: what lets the letters swell shut instead of cross-fading. */
import { fillWord, type Letter } from './glyphs'

const INF = 1e20

/** 1D squared distance transform (Felzenszwalb & Huttenlocher). */
function edt1d(f: Float64Array, d: Float64Array, v: Int32Array, z: Float64Array, n: number): void {
  let k = 0
  v[0] = 0
  z[0] = -INF
  z[1] = INF
  for (let q = 1; q < n; q++) {
    let s: number
    do {
      const r = v[k]
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2
    } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = INF
  }
  for (let q = 0, i = 0; q < n; q++) {
    while (z[i + 1] < q) i++
    const r = v[i]
    d[q] = f[r] + (q - r) * (q - r)
  }
}

function edt(grid: Float64Array, w: number, h: number): void {
  const n = Math.max(w, h)
  const f = new Float64Array(n)
  const d = new Float64Array(n)
  const v = new Int32Array(n)
  const z = new Float64Array(n + 1)
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x]
    edt1d(f, d, v, z, h)
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y]
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x]
    edt1d(f, d, v, z, w)
    for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x])
  }
}

export type Field = { data: Float32Array; w: number; h: number; max: number }

/**
 * Signed distance in band px (positive inside the letters) from an 8-bit coverage mask. `max` is the
 * farthest any empty pixel is from ink: grow by that much and the band is solid.
 */
export function fieldFromCoverage(alpha: ArrayLike<number>, w: number, h: number, pxPerTexel: number): Field {
  const out = new Float64Array(w * h)
  const inn = new Float64Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const a = alpha[i] / 255
    out[i] = a >= 1 ? 0 : a <= 0 ? INF : Math.max(0, 0.5 - a) ** 2
    inn[i] = a >= 1 ? INF : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2
  }
  edt(out, w, h)
  edt(inn, w, h)
  const data = new Float32Array(w * h)
  let max = 0
  for (let i = 0; i < w * h; i++) {
    // A letter touching the band's edge has no empty pixel beyond it; cap the inside so it stays finite.
    const inside = Math.min(inn[i], w + h)
    data[i] = (inside - out[i]) * pxPerTexel
    max = Math.max(max, out[i] * pxPerTexel)
  }
  return { data, w, h, max }
}

/** The field of one word spread across a w x h (CSS px) band. */
export function wordField(word: readonly Letter[], w: number, h: number): Field {
  const tw = 768
  const th = Math.max(16, Math.round((tw * h) / w))
  const c = document.createElement('canvas')
  c.width = tw
  c.height = th
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.scale(tw / w, th / h)
  ctx.fillStyle = '#fff'
  fillWord(ctx, word, w, h)
  const px = ctx.getImageData(0, 0, tw, th).data
  const alpha = new Uint8Array(tw * th)
  for (let i = 0; i < alpha.length; i++) alpha[i] = px[i * 4 + 3]
  return fieldFromCoverage(alpha, tw, th, w / tw)
}
