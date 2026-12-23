// STUDIO/0 flowing OKLCH halftone interference pattern (zero static blobs):
// fine architectural graph paper (#f7fbfd) with sweeping warped wave ribbons rendered as smooth
// paper-mixed OKLCH square dots across warm orange, sunshine, mint-teal, aqua, sky blue, and violet,
// plus damped cursor ripples and swirls.

export type Source = { x: number; y: number; color: string; boost: number }

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
const LEVELS = 8
const LV_MIX = [0, 0.24, 0.34, 0.45, 0.56, 0.68, 0.8, 0.91, 1]
const LV_SIZE = [0, 0.48, 0.56, 0.64, 0.71, 0.78, 0.84, 0.89, 0.94]
const PAPER: [number, number, number] = [247, 251, 253]
const PAPER_CSS = '#f7fbfd'
const LINE = '#e4eef4'
const LINE_MAJOR = '#d4e2eb'
const FPS = 30
const DEEPEN = 0.065

type RGB = [number, number, number]
const toLin = (c: number) => {
  c /= 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const toSrgb = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
function rgbToLch([r, g, b]: RGB): RGB {
  const R = toLin(r), G = toLin(g), B = toLin(b)
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(a, bb), Math.atan2(bb, a)]
}
function lchToRgb(L: number, C: number, h: number): RGB | null {
  const a = C * Math.cos(h), b = C * Math.sin(h)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const r = toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
  const g = toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
  const bl = toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  if (r < -0.5 || g < -0.5 || bl < -0.5 || r > 255.5 || g > 255.5 || bl > 255.5) return null
  return [r, g, bl]
}
function fit(L: number, C: number, h: number): RGB | null {
  let c = lchToRgb(L, C, h)
  while (!c && C > 0.01) {
    C *= 0.95
    c = lchToRgb(L, C, h)
  }
  return c
}

// Smooth OKLCH spectrum path: tangerine -> sunshine -> mint -> aqua -> sky -> cobalt -> violet
const STOPS: Array<{ rgb: RGB; p: number }> = [
  { rgb: [255, 148, 42], p: 0 },
  { rgb: [255, 206, 56], p: 0.18 },
  { rgb: [68, 214, 118], p: 0.36 },
  { rgb: [22, 204, 184], p: 0.52 },
  { rgb: [31, 205, 236], p: 0.68 },
  { rgb: [54, 152, 255], p: 0.84 },
  { rgb: [122, 102, 255], p: 1 },
]

const HUE_N = 84
const L1 = LEVELS + 1
const PAL: string[] = (() => {
  const st = STOPS.map((s) => ({ lch: rgbToLch(s.rgb), p: s.p }))
  const out: string[] = []
  const clamp = (v: number) => Math.round(Math.min(255, Math.max(0, v)))
  for (let h = 0; h < HUE_N; h++) {
    const u = h / (HUE_N - 1)
    let j = 0
    while (j < st.length - 2 && u > st[j + 1].p) j++
    const A = st[j], B = st[j + 1]
    const f = Math.min(1, Math.max(0, (u - A.p) / (B.p - A.p)))
    let dh = B.lch[2] - A.lch[2]
    if (dh > Math.PI) dh -= Math.PI * 2
    if (dh < -Math.PI) dh += Math.PI * 2
    const L = A.lch[0] + (B.lch[0] - A.lch[0]) * f
    const C = A.lch[1] + (B.lch[1] - A.lch[1]) * f
    const hh = A.lch[2] + dh * f
    const rgb = fit(L, C, hh) || PAPER
    const deep = fit(L - DEEPEN, C * 1.04, hh) || rgb
    for (let k = 0; k <= LEVELS; k++) {
      const c = k === LEVELS ? deep : rgb
      const m = LV_MIX[k]
      out.push(
        `rgb(${clamp(PAPER[0] + (c[0] - PAPER[0]) * m)},${clamp(PAPER[1] + (c[1] - PAPER[1]) * m)},${clamp(PAPER[2] + (c[2] - PAPER[2]) * m)})`,
      )
    }
  }
  return out
})()

export type GridHandle = {
  stop(): void
  refresh(): void
  wake(x0: number, y0: number, x1: number, y1: number, strength?: number): void
  splash(x: number, y: number, amp?: number): void
}

export function startGrid(canvas: HTMLCanvasElement, _sources: () => Source[], reduced: boolean): GridHandle {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { stop() {}, refresh() {}, wake() {}, splash() {} }

  const lines = document.createElement('canvas')
  const lctx = lines.getContext('2d')

  let W = 0
  let H = 0
  let s = 1
  const cell = 11
  let cols = 0
  let rows = 0
  let raf = 0
  let last = 0
  let stopped = false

  let wH = new Float32Array(0)
  let wV = new Float32Array(0)
  let dX = new Float32Array(0)
  let dY = new Float32Array(0)
  let tX = new Float32Array(0)
  let tY = new Float32Array(0)
  let wet = false
  let stirred = false
  let curX = -9999
  let curY = -9999
  let curOn = false

  function drawLines() {
    if (!lctx) return
    lines.width = canvas.width
    lines.height = canvas.height
    lctx.setTransform(s, 0, 0, s, 0, 0)
    lctx.clearRect(0, 0, W, H)
    lctx.lineWidth = 1 / s
    const px = 1 / s
    for (let pass = 0; pass < 2; pass++) {
      lctx.strokeStyle = pass ? LINE_MAJOR : LINE
      lctx.beginPath()
      for (let c = 0; c <= cols; c++) {
        if ((c % 4 === 0) !== (pass === 1)) continue
        const x = Math.round(c * cell * s) / s + px / 2
        lctx.moveTo(x, 0)
        lctx.lineTo(x, H)
      }
      for (let r = 0; r <= rows; r++) {
        if ((r % 4 === 0) !== (pass === 1)) continue
        const y = Math.round(r * cell * s) / s + px / 2
        lctx.moveTo(0, y)
        lctx.lineTo(W, y)
      }
      lctx.stroke()
    }
  }

  function layout() {
    W = canvas.clientWidth
    H = canvas.clientHeight
    if (!W || !H) return
    s = Math.min(2, window.devicePixelRatio || 1)
    const nc = Math.max(1, Math.ceil(W / cell))
    const nr = Math.max(1, Math.ceil(H / cell))
    canvas.width = Math.round(W * s)
    canvas.height = Math.round(H * s)
    if (nc !== cols || nr !== rows) {
      cols = nc
      rows = nr
      const n = cols * rows
      wH = new Float32Array(n)
      wV = new Float32Array(n)
      dX = new Float32Array(n)
      dY = new Float32Array(n)
      tX = new Float32Array(n)
      tY = new Float32Array(n)
    }
    drawLines()
  }

  function stampDrop(x: number, y: number, amp: number, radiusPx: number) {
    if (!cols || !rows) return
    const R = radiusPx * 2.4
    const c0 = Math.max(0, Math.floor((x - R) / cell))
    const c1 = Math.min(cols - 1, Math.floor((x + R) / cell))
    const r0 = Math.max(0, Math.floor((y - R) / cell))
    const r1 = Math.min(rows - 1, Math.floor((y + R) / cell))
    const k = 1 / (radiusPx * radiusPx)
    for (let ri = r0; ri <= r1; ri++) {
      const dy = (ri + 0.5) * cell - y
      for (let ci = c0; ci <= c1; ci++) {
        const dx = (ci + 0.5) * cell - x
        const q = (dx * dx + dy * dy) * k
        if (q > 5.8) continue
        const i = ri * cols + ci
        let h = wH[i] + amp * (q - 1) * Math.exp(-q)
        if (h < -2.6) h = -2.6
        else if (h > 2.6) h = 2.6
        wH[i] = h
      }
    }
    wet = true
  }

  function stampSwirl(x: number, y: number, vx: number, vy: number, strength: number) {
    if (!cols || !rows) return
    const R = cell * 5.2
    const c0 = Math.max(0, Math.floor((x - R) / cell))
    const c1 = Math.min(cols - 1, Math.floor((x + R) / cell))
    const r0 = Math.max(0, Math.floor((y - R) / cell))
    const r1 = Math.min(rows - 1, Math.floor((y + R) / cell))
    for (let ri = r0; ri <= r1; ri++) {
      const dy = (ri + 0.5) * cell - y
      for (let ci = c0; ci <= c1; ci++) {
        const dx = (ci + 0.5) * cell - x
        const dist = Math.hypot(dx, dy)
        if (dist > R) continue
        const f = Math.exp(-(dist * dist) / (2 * (R * 0.45) ** 2)) * strength
        const i = ri * cols + ci
        dX[i] += (vx * 0.36 - dy * 0.24) * f
        dY[i] += (vy * 0.36 + dx * 0.24) * f
      }
    }
    stirred = true
  }

  function stepWater(dt: number) {
    const WAVE_C = 13
    const steps = Math.max(1, Math.ceil((dt * WAVE_C) / 0.45))
    const h = dt / steps
    const k = (WAVE_C * WAVE_C * h) / 6
    const damp = Math.exp(-1.25 * h)
    const sink = 1 - 0.14 * h
    const lastC = cols - 1
    const lastR = rows - 1
    let mx = 0
    for (let st = 0; st < steps; st++) {
      for (let ri = 0; ri < rows; ri++) {
        const up = ri > 0 ? -cols : 0
        const dn = ri < lastR ? cols : 0
        for (let ci = 0; ci < cols; ci++) {
          const i = ri * cols + ci
          const l = ci > 0 ? -1 : 0
          const r = ci < lastC ? 1 : 0
          const lap =
            4 * (wH[i + l] + wH[i + r] + wH[i + up] + wH[i + dn]) +
            wH[i + up + l] +
            wH[i + up + r] +
            wH[i + dn + l] +
            wH[i + dn + r] -
            20 * wH[i]
          wV[i] = (wV[i] + k * lap) * damp
        }
      }
      const n = cols * rows
      for (let i = 0; i < n; i++) {
        const v = (wH[i] + wV[i] * h) * sink
        wH[i] = v
        if (st === steps - 1) {
          const m = Math.abs(v) + Math.abs(wV[i]) * 0.05
          if (m > mx) mx = m
        }
      }
    }
    if (mx < 0.004) {
      wH.fill(0)
      wV.fill(0)
      wet = false
    }
  }

  function stepStir(dt: number) {
    const decay = Math.exp(-dt / 1.35)
    let mx = 0
    for (let ri = 0; ri < rows; ri++) {
      for (let ci = 0; ci < cols; ci++) {
        const i = ri * cols + ci
        const l = ci > 0 ? i - 1 : i
        const r = ci < cols - 1 ? i + 1 : i
        const u = ri > 0 ? i - cols : i
        const d = ri < rows - 1 ? i + cols : i
        tX[i] = (dX[i] * 0.6 + (dX[l] + dX[r] + dX[u] + dX[d]) * 0.1) * decay
        tY[i] = (dY[i] * 0.6 + (dY[l] + dY[r] + dY[u] + dY[d]) * 0.1) * decay
      }
    }
    const n = cols * rows
    for (let i = 0; i < n; i++) {
      let x = tX[i]
      let y = tY[i]
      const m = x * x + y * y
      if (m > 14400) {
        const sc = 120 / Math.sqrt(m)
        x *= sc
        y *= sc
      }
      dX[i] = x
      dY[i] = y
      if (m > mx) mx = m
    }
    if (mx < 0.01) {
      dX.fill(0)
      dY.fill(0)
      stirred = false
    }
  }

  function draw(t: number, dt: number) {
    if (!cols || !rows) return
    if (!reduced) {
      if (wet) stepWater(dt)
      if (stirred) stepStir(dt)
    }

    ctx!.setTransform(s, 0, 0, s, 0, 0)
    ctx!.fillStyle = PAPER_CSS
    ctx!.fillRect(0, 0, W, H)
    if (lctx) {
      ctx!.setTransform(1, 0, 0, 1, 0, 0)
      ctx!.drawImage(lines, 0, 0)
      ctx!.setTransform(s, 0, 0, s, 0, 0)
    }

    const td = t * 0.55
    const half = cell * 0.5
    const inner = cell - 1

    for (let ri = 0; ri < rows; ri++) {
      const cy = ri * cell + half
      const brow = (ri & 3) << 2
      for (let ci = 0; ci < cols; ci++) {
        const cx = ci * cell + half
        const idx = ri * cols + ci
        const th = BAYER[brow | (ci & 3)] - 0.5

        let sx = cx
        let sy = cy
        let wh = 0
        if (stirred) {
          sx -= dX[idx]
          sy -= dY[idx]
        }
        if (wet) {
          const l = ci > 0 ? idx - 1 : idx
          const r = ci < cols - 1 ? idx + 1 : idx
          const u = ri > 0 ? idx - cols : idx
          const d = ri < rows - 1 ? idx + cols : idx
          sx -= (wH[r] - wH[l]) * 0.55 * cell
          sy -= (wH[d] - wH[u]) * 0.55 * cell
          wh = wH[idx]
        }

        // Smooth flowing topographic domain warp (continuous ribbons, zero blobs)
        const wx = sx + 22 * Math.sin(sy * 0.012 + td * 0.34) + 12 * Math.cos(sx * 0.009 - td * 0.24)
        const wy = sy + 22 * Math.cos(sx * 0.013 - td * 0.28) + 12 * Math.sin(sy * 0.01 + td * 0.2)

        // Undulating interference ribbon phase across the panel
        const phi =
          wx * 0.0105 +
          wy * 0.0075 +
          1.15 * Math.sin(wx * 0.011 - wy * 0.009 + td * 0.38) +
          0.65 * Math.cos(wy * 0.016 + wx * 0.006 - td * 0.28)

        // Sweeping crest-and-valley wave height
        const ridge = 0.5 + 0.5 * Math.sin(phi * 2.15)
        const crest = ridge * ridge * (3 - 2 * ridge)
        const shimmer = 0.5 + 0.5 * Math.cos(wx * 0.022 - wy * 0.018 + td * 0.45)

        let I = 0.25 + 0.56 * crest + 0.14 * shimmer

        // Ping-pong across the full OKLCH rainbow smoothly along diagonal contours + wave phase
        const cPhase =
          0.5 +
          0.5 * Math.sin(wx * 0.0052 - wy * 0.0068 + td * 0.22 + 0.55 * Math.sin(phi * 1.1))
        let Hnorm = cPhase * 0.86 + crest * 0.14

        // Soft cursor halo + water wave crest/trough modulation
        let sW = 0
        if (curOn) {
          const cd = Math.hypot(cx - curX, cy - curY)
          if (cd < 120) {
            const k = 1 - cd / 120
            const kk = k * k
            I = Math.min(0.95, I + kk * 0.26)
            Hnorm += kk * 0.12 * Math.sin(t * 1.6 - cd * 0.05)
            sW += kk * 0.25
          }
        }
        if (wh !== 0) {
          const r = Math.sqrt(Math.abs(wh)) * 0.42
          sW += (wh > 0 ? r : -r) * 0.48
          I += wh > 0 ? r * 0.16 : -r * 0.08
          Hnorm += wh * 0.03
        }

        const clampedI = I < 0 ? 0 : I > 1 ? 1 : I
        // Light Bayer anti-aliasing on clean 8-level halftone ribbons (no coarse checkerboard)
        let lv = Math.round(clampedI * LEVELS + 0.35 * th)
        if (lv <= 0) continue
        if (lv > LEVELS) lv = LEVELS

        const hueClamped = Hnorm < 0 ? 0 : Hnorm > 1 ? 1 : Hnorm
        let g = 1 + sW * 0.65
        if (g < 0.35) g = 0.35
        let sz = inner * LV_SIZE[lv] * g
        if (sz > cell) sz = cell
        ctx!.fillStyle = PAL[((hueClamped * (HUE_N - 1) + 0.5) | 0) * L1 + lv]
        ctx!.fillRect(cx - sz * 0.5 + 0.5, cy - sz * 0.5 + 0.5, sz, sz)
      }
    }
  }

  let prevNow = performance.now()
  let away = false
  function frame(now: number) {
    raf = 0
    if (stopped || away || document.hidden) return
    raf = requestAnimationFrame(frame)
    if (now - last < 1000 / FPS) return
    const dt = Math.min(0.05, (now - prevNow) / 1000 || 0.033)
    prevNow = now
    last = now
    draw(now / 1000, dt)
  }

  const kick = () => {
    if (reduced) draw(0, 0.016)
    else if (!raf && !stopped && !away && !document.hidden) {
      prevNow = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    const nx = e.clientX - r.left
    const ny = e.clientY - r.top
    if (nx < 0 || ny < 0 || nx > r.width || ny > r.height) {
      curOn = false
      return
    }
    if (curOn && !reduced) {
      const dx = nx - curX
      const dy = ny - curY
      const dist = Math.hypot(dx, dy)
      if (dist > 1.5) {
        const steps = Math.min(6, Math.max(1, Math.ceil(dist / (cell * 0.9))))
        for (let st = 1; st <= steps; st++) {
          stampDrop(curX + (dx * st) / steps, curY + (dy * st) / steps, Math.min(0.85, dist * 0.02), cell * 2)
        }
        stampSwirl(nx, ny, dx, dy, Math.min(0.32, dist * 0.012))
      }
    }
    curX = nx
    curY = ny
    curOn = true
  }

  const onDown = (e: PointerEvent) => {
    if (reduced) return
    const r = canvas.getBoundingClientRect()
    const nx = e.clientX - r.left
    const ny = e.clientY - r.top
    if (nx < 0 || ny < 0 || nx > r.width || ny > r.height) return
    curX = nx
    curY = ny
    curOn = true
    stampDrop(nx, ny, 1.6, cell * 2.4)
    stampSwirl(nx, ny, 12, -12, 0.42)
  }

  const onLeave = () => {
    curOn = false
  }

  layout()
  kick()
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { layout(); if (reduced) draw(0, 0.016) })
  ro?.observe(canvas)
  const host = canvas.parentElement
  host?.addEventListener('pointermove', onMove, { passive: true })
  host?.addEventListener('pointerdown', onDown, { passive: true })
  host?.addEventListener('pointerleave', onLeave, { passive: true })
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
      host?.removeEventListener('pointermove', onMove)
      host?.removeEventListener('pointerdown', onDown)
      host?.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', kick)
    },
    refresh: kick,
    wake(x0: number, y0: number, x1: number, y1: number, strength = 0.6) {
      if (reduced) return
      const r = canvas.getBoundingClientRect()
      stampDrop(x1 - r.left, y1 - r.top, strength, cell * 1.9)
      stampSwirl(x1 - r.left, y1 - r.top, x1 - x0, y1 - y0, strength * 0.42)
    },
    splash(x: number, y: number, amp = 1.6) {
      if (reduced) return
      const r = canvas.getBoundingClientRect()
      stampDrop(x - r.left, y - r.top, amp, cell * 2.5)
      stampSwirl(x - r.left, y - r.top, 12, 12, 0.45)
    },
  }
}
