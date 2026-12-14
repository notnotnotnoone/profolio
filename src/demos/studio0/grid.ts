// Authentic STUDIO/0 living OKLCH dot-matrix water field (ported from studio0/src/field.ts + grid.ts):
// opaque paper (#f7fbfd) + hairline graph paper + 8 OKLCH spectrum stops mixed cleanly from paper to deep color,
// three distinct flowing territories (warm orange/sunshine, cool sky/cobalt, green/teal) that smoothly dither
// into each other, and calm damped water waves + cursor wakes.

export type Source = { x: number; y: number; color: string; boost: number }

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
const LEVELS = 8
const LV_MIX = [0, 0.13, 0.24, 0.36, 0.48, 0.6, 0.73, 0.87, 1]
const LV_SIZE = [0, 0.3, 0.4, 0.5, 0.6, 0.69, 0.77, 0.84, 0.88]
const PAPER: [number, number, number] = [247, 251, 253]
const PAPER_CSS = '#f7fbfd'
const LINE = '#e2edf3'
const LINE_MAJOR = '#cfdfe8'
const FPS = 30
const DEEPEN = 0.075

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

// Spectrum stops ported verbatim from studio0/src/styles/tokens.css + field.ts:
// warm tasks (#ff9f2e) -> sun (#ffd23f) -> lime (#9be23c) -> cas (#3ed46b) -> teal (#18c9a8) -> aqua (#1fd1e8) -> decks (#3ba8ff) -> deep (#2e7bff)
const STOPS: Array<{ rgb: RGB; p: number }> = [
  { rgb: [255, 159, 46], p: 0 },
  { rgb: [255, 210, 63], p: 0.15 },
  { rgb: [155, 226, 60], p: 0.31 },
  { rgb: [62, 212, 107], p: 0.46 },
  { rgb: [24, 201, 168], p: 0.6 },
  { rgb: [31, 209, 232], p: 0.72 },
  { rgb: [59, 168, 255], p: 0.86 },
  { rgb: [46, 123, 255], p: 1 },
]

const HUE_N = 72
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

// Family centres along the spectrum path (warm orange/sun, cool sky/cobalt, green/teal)
const FAM_C = [0.06, 0.84, 0.44]
const FAM_A = [0.09, 0.14, 0.14]

export type GridHandle = {
  stop(): void
  refresh(): void
  wake(x0: number, y0: number, x1: number, y1: number, strength?: number): void
  splash(x: number, y: number, amp?: number): void
}

export function startGrid(canvas: HTMLCanvasElement, sources: () => Source[], reduced: boolean): GridHandle {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { stop() {}, refresh() {}, wake() {}, splash() {} }

  const lines = document.createElement('canvas')
  const lctx = lines.getContext('2d')

  let W = 0
  let H = 0
  let s = 1
  let cell = 12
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
    cell = 12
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
    const R = cell * 5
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
        dX[i] += (vx * 0.32 - dy * 0.2) * f
        dY[i] += (vy * 0.32 + dx * 0.2) * f
      }
    }
    stirred = true
  }

  function stepWater(dt: number) {
    const WAVE_C = 13
    const steps = Math.max(1, Math.ceil((dt * WAVE_C) / 0.45))
    const h = dt / steps
    const k = (WAVE_C * WAVE_C * h) / 6
    const damp = Math.exp(-1.3 * h)
    const sink = 1 - 0.15 * h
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

  const EK = new Float32Array(8)
  const TW = new Float32Array(8)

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

    const src = sources()
    const nSrc = Math.min(src.length, 8)
    if (!nSrc) return
    const reach = Math.max(W, H) * 0.42
    const td = t * 0.5
    const half = cell * 0.5
    const inner = cell - 1
    const lvScale = LEVELS + 0.55

    for (let ri = 0; ri < rows; ri++) {
      const cy = ri * cell + half
      const brow = (ri & 3) << 2
      for (let ci = 0; ci < cols; ci++) {
        const cx = ci * cell + half
        const idx = ri * cols + ci
        const th = BAYER[(((ri + 2) & 3) << 2) | ((ci + 1) & 3)]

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
          sx -= (wH[r] - wH[l]) * 0.5 * cell
          sy -= (wH[d] - wH[u]) * 0.5 * cell
          wh = wH[idx]
        }

        // Slow organic domain warp
        const wx = sx + 13 * Math.sin(sy * 0.0105 + td * 0.21) + 7 * Math.sin((sx + sy) * 0.0063 - td * 0.15)
        const wy = sy + 13 * Math.sin(sx * 0.0121 - td * 0.17) + 7 * Math.sin((sx - sy) * 0.0071 + td * 0.12)

        // Multi-scale organic contours (exact studio0/src/field.ts ratios)
        const n1 =
          (Math.sin(wx * 0.017 + td * 0.13) * Math.sin(wy * 0.014 - td * 0.1) * 0.6 +
            Math.sin((wx - wy) * 0.009 + td * 0.07) * 0.4) *
          0.75
        const n2 =
          (Math.sin(wx * 0.021 - wy * 0.007 - td * 0.09 + 1.3) * 0.55 +
            Math.sin(wy * 0.017 + wx * 0.009 + td * 0.11 + 0.4) * 0.45) *
          0.75
        const nf = Math.sin(wx * 0.031 + td * 0.4) * Math.sin(wy * 0.027 - td * 0.33) * 0.75

        let emin = 1e9
        for (let k = 0; k < nSrc; k++) {
          const sr = src[k]
          const r = reach * (0.9 + sr.boost * 0.35)
          const e = Math.hypot(wx - sr.x, wy - sr.y) / r
          EK[k] = e
          if (e < emin) emin = e
        }

        const tau = (0.06 + 0.09 * emin) * 1.15
        let sw = 0
        let sh = 0
        let inv = 1
        for (let k = 0; k < nSrc; k++) {
          const e = EK[k]
          const w = Math.exp(-(e - emin) / tau)
          TW[k] = w
          sw += w
          sh += w * (FAM_C[k % FAM_C.length] + FAM_A[k % FAM_A.length] * n2)
          const g = 0.5 * Math.exp(-e * e * 0.75)
          inv *= 1 - g
        }

        let Hnorm = sw > 0 ? sh / sw : 0.5
        let snap = 1 - emin / 0.9
        if (snap > 0) {
          snap *= snap
          let acc = 0
          let k = 0
          let lastK = 0
          const pick = th * sw
          for (; k < nSrc; k++) {
            lastK = k
            acc += TW[k]
            if (acc > pick) break
          }
          if (k >= nSrc) k = lastK
          const hp = FAM_C[k % FAM_C.length] + FAM_A[k % FAM_A.length] * n2
          Hnorm += (hp - Hnorm) * snap
        }

        const base = 0.48 * (0.72 + 0.12 * n1 + 0.06 * nf)
        let I = (1 - (1 - base) * inv) * (0.9 + 0.1 * nf)
        Hnorm += nf * 0.025

        // Calm cursor water swell
        let sW = 0
        if (wh !== 0) {
          const r = Math.sqrt(Math.abs(wh)) * 0.42
          sW = (wh > 0 ? r : -r) * 0.5
          I += wh > 0 ? r * 0.16 : -r * 0.08
          Hnorm += wh * 0.02
        }

        if (I < 0.03) continue
        let lv = (I * lvScale + BAYER[brow | (ci & 3)] - 0.5) | 0
        if (lv <= 0) continue
        if (lv > LEVELS) lv = LEVELS

        const hueClamped = Hnorm < 0 ? 0 : Hnorm > 1 ? 1 : Hnorm
        let g = 1 + sW * 0.72
        if (g < 0.32) g = 0.32
        let sz = inner * LV_SIZE[lv] * g
        if (sz > cell) sz = cell
        ctx!.fillStyle = PAL[((hueClamped * (HUE_N - 1) + 0.5) | 0) * L1 + lv]
        ctx!.fillRect(cx - sz * 0.5 + 0.5, cy - sz * 0.5 + 0.5, sz, sz)
      }
    }
  }

  let prevNow = performance.now()
  function frame(now: number) {
    raf = 0
    if (stopped || document.hidden) return
    raf = requestAnimationFrame(frame)
    if (now - last < 1000 / FPS) return
    const dt = Math.min(0.05, (now - prevNow) / 1000 || 0.033)
    prevNow = now
    last = now
    draw(now / 1000, dt)
  }

  const kick = () => {
    if (reduced) draw(0, 0.016)
    else if (!raf && !stopped && !document.hidden) {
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
          stampDrop(curX + (dx * st) / steps, curY + (dy * st) / steps, Math.min(0.85, dist * 0.02), cell * 1.9)
        }
        stampSwirl(nx, ny, dx, dy, Math.min(0.28, dist * 0.01))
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
    stampDrop(nx, ny, 1.5, cell * 2.2)
    stampSwirl(nx, ny, 10, -10, 0.4)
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

  return {
    stop() {
      stopped = true
      cancelAnimationFrame(raf)
      ro?.disconnect()
      host?.removeEventListener('pointermove', onMove)
      host?.removeEventListener('pointerdown', onDown)
      host?.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', kick)
    },
    refresh: kick,
    wake(x0: number, y0: number, x1: number, y1: number, strength = 0.6) {
      if (reduced) return
      const r = canvas.getBoundingClientRect()
      stampDrop(x1 - r.left, y1 - r.top, strength, cell * 1.8)
      stampSwirl(x1 - r.left, y1 - r.top, x1 - x0, y1 - y0, strength * 0.4)
    },
    splash(x: number, y: number, amp = 1.6) {
      if (reduced) return
      const r = canvas.getBoundingClientRect()
      stampDrop(x - r.left, y - r.top, amp, cell * 2.4)
      stampSwirl(x - r.left, y - r.top, 12, 12, 0.45)
    },
  }
}
