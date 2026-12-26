/** The two pictures drawn with canvas 2D: the digit glyphs, and where "429" and "$0" stand. */

const context = (canvas: HTMLCanvasElement) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no 2d context')
  return ctx
}

/** Ten digits in 48x72 cells, white on black. */
export function glyphAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 72
  const x = context(canvas)
  x.fillStyle = '#000'
  x.fillRect(0, 0, 480, 72)
  x.fillStyle = '#fff'
  x.font = "600 66px 'Geist Mono', monospace"
  x.textAlign = 'center'
  x.textBaseline = 'alphabetic'
  for (let i = 0; i < 10; i++) x.fillText(String(i), i * 48 + 24, 60)
  return canvas
}

const WORDS = [
  { text: '429', channel: '#f00', widthFraction: 0.92, heightFraction: 0.58, font: (px: number) => `800 ${px}px 'Geist Mono', monospace`, stretch: 1 },
  { text: '$0', channel: '#0f0', widthFraction: 0.86, heightFraction: 0.62, font: (px: number) => `600 ${px}px 'Geist', sans-serif`, stretch: 1.1 },
]

/** "429" in the red channel and "$0" in the green, each as large as the stage allows. */
export function wordMasks(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const x = context(canvas)
  x.globalCompositeOperation = 'lighter'
  x.fillStyle = '#000'
  x.fillRect(0, 0, width, height)
  for (const word of WORDS) {
    const measure = (px: number) => {
      x.font = word.font(px)
      return x.measureText(word.text)
    }
    const base = measure(100)
    const tall = (base.actualBoundingBoxAscent + base.actualBoundingBoxDescent) / 100
    const wide = ((base.actualBoundingBoxRight + base.actualBoundingBoxLeft) / 100) * word.stretch
    const box = measure(Math.min((width * word.widthFraction) / wide, (height * word.heightFraction) / tall))
    x.save()
    x.translate(width / 2, height * 0.52)
    x.scale(word.stretch, 1)
    x.fillStyle = word.channel
    x.fillText(word.text, (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2, (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
    x.restore()
  }
  return canvas
}
