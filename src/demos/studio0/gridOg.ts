// OG STUDIO/0 background grid: cool graph paper with each folder's colour spilling out as 3-level ordered-dither dots.
// Drawn softly behind the right-hand study board so folders, desk pill, and cursor stay front and center.

export type Source = { x: number; y: number; color: string; boost: number }

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
const LV_SIZE = [0, 0.32, 0.56, 0.82]
const LV_ALPHA = [0, 0.4, 0.6, 0.85]
const LEVELS = 3
const LINE = '#e1ecf2'
const LINE_MAJOR = '#cfdfe8'
const FPS = 30

function hexRgb(hex: string): [number, number, number] {
  const m = hex.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16)) as [number, number, number]
}

export type OgGridHandle = { stop(): void; refresh(): void }

export function startOgGrid(canvas: HTMLCanvasElement, sources: () => Source[], reduced: boolean): OgGridHandle {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { stop() {}, refresh() {} }
  let W = 0
  let H = 0
  let cell = 14
  let cols = 0
  let rows = 0
  let raf = 0
  let last = 0
  let stopped = false
  const fills = new Map<string, string[]>()
  const fillsOf = (hex: string) => {
    let f = fills.get(hex)
    if (!f) {
      const [r, g, b] = hexRgb(hex)
      f = LV_ALPHA.map((a) => `rgba(${r},${g},${b},${a})`)
      fills.set(hex, f)
    }
    return f
  }

  function layout() {
    W = canvas.clientWidth
    H = canvas.clientHeight
    const s = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * s)
    canvas.height = Math.round(H * s)
    ctx!.setTransform(s, 0, 0, s, 0, 0)
    cell = W >= 700 ? 16 : 13
    cols = Math.ceil(W / cell)
    rows = Math.ceil(H / cell)
  }

  function draw(t: number) {
    ctx!.clearRect(0, 0, W, H)
    for (let pass = 0; pass < 2; pass++) {
      ctx!.strokeStyle = pass ? LINE_MAJOR : LINE
      ctx!.lineWidth = 1
      ctx!.beginPath()
      for (let c = 0; c <= cols; c++) {
        if ((c % 4 === 0) !== (pass === 1)) continue
        ctx!.moveTo(c * cell + 0.5, 0)
        ctx!.lineTo(c * cell + 0.5, H)
      }
      for (let r = 0; r <= rows; r++) {
        if ((r % 4 === 0) !== (pass === 1)) continue
        ctx!.moveTo(0, r * cell + 0.5)
        ctx!.lineTo(W, r * cell + 0.5)
      }
      ctx!.stroke()
    }
    const src = sources()
    if (!src.length) return
    const reach = Math.max(W, H) * 0.42
    const half = cell / 2
    for (let ri = 0; ri < rows; ri++) {
      const cy = ri * cell + half
      for (let ci = 0; ci < cols; ci++) {
        const cx = ci * cell + half
        let best = 0
        let bi = 0
        for (let i = 0; i < src.length; i++) {
          const s = src[i]
          const r = reach * (1 + s.boost * 0.5)
          const dx = (cx - s.x) / r
          const dy = (cy - s.y) / r
          const v = Math.exp(-(dx * dx + dy * dy) * 2.2) * (0.9 + s.boost * 0.6)
          if (v > best) {
            best = v
            bi = i
          }
        }
        best += Math.sin(cx * 0.013 + t * 0.4) * 0.05 + Math.sin(cy * 0.017 - t * 0.3) * 0.05
        const lv = Math.min(LEVELS, (best * (LEVELS + 0.55) + BAYER[((ri & 3) << 2) | (ci & 3)] - 0.5) | 0)
        if (lv <= 0) continue
        const sz = (cell - 1) * LV_SIZE[lv]
        ctx!.fillStyle = fillsOf(src[bi].color)[lv]
        ctx!.fillRect(cx - sz / 2 + 0.5, cy - sz / 2 + 0.5, sz, sz)
      }
    }
  }

  let away = false
  function frame(now: number) {
    raf = 0
    if (stopped || away || document.hidden) return
    raf = requestAnimationFrame(frame)
    if (now - last < 1000 / FPS) return
    last = now
    draw(now / 1000)
  }

  const kick = () => {
    if (reduced) draw(0)
    else if (!raf && !stopped && !away && !document.hidden) raf = requestAnimationFrame(frame)
  }
  const onResize = () => {
    layout()
    if (reduced) draw(0)
  }

  layout()
  kick()
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onResize)
  ro?.observe(canvas)
  document.addEventListener('visibilitychange', kick)
  // Scrolled out of view, it stops drawing.
  const io =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(([e]) => {
          away = !e.isIntersecting
          kick()
        })
  io?.observe(canvas)
  return {
    stop() {
      stopped = true
      cancelAnimationFrame(raf)
      ro?.disconnect()
      io?.disconnect()
      document.removeEventListener('visibilitychange', kick)
    },
    refresh: kick,
  }
}
