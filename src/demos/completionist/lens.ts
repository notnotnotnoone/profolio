// The app's glass (tip/renderer/blur.hlsl), split in two for the web: the bend at the rim is an SVG displacement
// map over whatever is behind, and the light on the rim is painted on a canvas. Only Chromium can bend a backdrop;
// elsewhere the CSS blur stays.
const CORNER = 26
/** Furthest the map can move a pixel. */
const REACH = 30
/** Canvas pixels per CSS pixel of the painted light. */
const SCALE = 2

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export type Mode = 'light' | 'dark'
type Tint = { rgb: [number, number, number]; alpha: number; edge: number }
const TINTS: Record<Mode, Tint> = {
  light: { rgb: [251, 252, 248], alpha: 0.14, edge: 20 },
  dark: { rgb: [20, 28, 24], alpha: 0.22, edge: 255 },
}

/** Which way the nearest edge of the rounded box faces, and how far inside it a point is. */
function rim(w: number, h: number) {
  const r = Math.min(CORNER, h * 0.45)
  const box = (x: number, y: number) => {
    const a = Math.abs(x) - w / 2 + r
    const b = Math.abs(y) - h / 2 + r
    return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r
  }
  return (px: number, py: number): [nx: number, ny: number, depth: number] => {
    const x = px - w / 2
    const y = py - h / 2
    const nx = box(x + 0.5, y) - box(x - 0.5, y)
    const ny = box(x, y + 0.5) - box(x, y - 0.5)
    const l = Math.hypot(nx, ny) || 1
    return [nx / l, ny / l, Math.max(-box(x, y), 0)]
  }
}

const lights = new Map<string, ImageData>()

/** Painted once per size and page colour: the popup changes height as people type. */
function paintLight(ctx: CanvasRenderingContext2D, w: number, h: number, mode: Mode) {
  const key = `${w}x${h}${mode}`
  const made = lights.get(key)
  if (made) return ctx.putImageData(made, 0, 0)
  const at = rim(w, h)
  const tint = TINTS[mode]
  const img = ctx.createImageData(w * SCALE, h * SCALE)
  for (let j = 0; j < img.height; j++) {
    for (let i = 0; i < img.width; i++) {
      const [nx, ny, depth] = at((i + 0.5) / SCALE, (j + 0.5) / SCALE)
      let [r, g, b] = tint.rgb
      let a = tint.alpha
      const over = (c: number, k: number) => {
        const out = k + a * (1 - k)
        if (out <= 0) return
        const keep = (a * (1 - k)) / out
        const add = (c * k) / out
        r = add + r * keep
        g = add + g * keep
        b = add + b * keep
        a = out
      }
      const fresnel = Math.exp(-depth / 4.5)
      const line = Math.exp(-(((depth - 2.7) / 2.8) ** 2))
      const lit = clamp01(nx * -0.543 + ny * -0.84) ** 2
      const counter = clamp01(nx * 0.6 + ny * 0.8) ** 3
      over(255, fresnel * (0.03 + lit * 0.16 + counter * 0.07))
      over(255, line * (lit * 0.12 + counter * 0.06))
      over(0, 0.045 * Math.exp(-(((depth - 8) / 4) ** 2)))
      over(255, 0.025 * clamp01(1 - j / img.height) ** 2)
      over(tint.edge, 0.2 * Math.exp(-((depth / 0.9) ** 2)))
      const o = (j * img.width + i) * 4
      img.data[o] = r
      img.data[o + 1] = g
      img.data[o + 2] = b
      img.data[o + 3] = a * 255
    }
  }
  lights.set(key, img)
  ctx.putImageData(img, 0, 0)
}

function bendMap(w: number, h: number): string | null {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const at = rim(w, h)
  const img = ctx.createImageData(w, h)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const [nx, ny, depth] = at(i + 0.5, j + 0.5)
      const bend = Math.exp(-depth / 14) * Math.sin(Math.min(depth / 28, 1) * (Math.PI / 2))
      const shift = 18 * (bend * 1.35 + 0.2 * Math.exp(-depth / 55))
      const o = (j * w + i) * 4
      img.data[o] = 128 - ((nx * shift) / REACH) * 127
      img.data[o + 1] = 128 - ((ny * shift) / REACH) * 127
      img.data[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}

type Brands = { userAgentData?: { brands: { brand: string }[] } }
const canBend = () => (navigator as Brands).userAgentData?.brands.some((b) => b.brand === 'Chromium') ?? false

const filters = new Map<string, string>()
let host: SVGSVGElement | null = null

/** One filter per popup size, shared; the popup only ever has a handful of heights. */
function bendFilter(w: number, h: number): string | null {
  const key = `${w}x${h}`
  const made = filters.get(key)
  if (made) return made
  const map = bendMap(w, h)
  if (!map) return null
  if (!host) {
    host = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    host.setAttribute('aria-hidden', 'true')
    host.style.cssText = 'position:absolute;width:0;height:0'
    document.body.append(host)
  }
  const id = `cm-lens-${key}`
  const box = `x="0" y="0" width="${w}" height="${h}"`
  host.insertAdjacentHTML(
    'beforeend',
    `<filter id="${id}" ${box} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
      `<feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b"/><feImage href="${map}" ${box} result="m"/>` +
      `<feDisplacementMap in="b" in2="m" scale="${REACH * 2}" xChannelSelector="R" yChannelSelector="G"/></filter>`,
  )
  filters.set(key, id)
  return id
}

/** Fits the glass to its box. Cheap to call often: nothing happens until the size or page colour changes. */
export function dress(back: HTMLElement, light: HTMLCanvasElement, mode: Mode) {
  const w = Math.round(back.offsetWidth)
  const h = Math.round(back.offsetHeight)
  const key = `${w}x${h}${mode}`
  if (!w || !h || back.dataset.fit === key) return
  back.dataset.fit = key
  light.width = w * SCALE
  light.height = h * SCALE
  const ctx = light.getContext('2d')
  if (ctx) paintLight(ctx, w, h, mode)
  const id = canBend() ? bendFilter(w, h) : null
  back.style.backdropFilter = id ? `url(#${id})` : ''
}
