// Saturated OKLCH spectrum dot-matrix water field inspired by STUDIO/0's grid.ts + field.ts:
// cool white graph paper with vivid, saturated spectrum islands (orange -> sunshine -> lime -> green ->
// teal -> aqua -> sky -> blue -> violet -> coral) and a live 2D damped wave + displacement simulation
// that wakes, swirls, and ripples strongly beneath the cursor.

export type Source = { x: number; y: number; color: string; boost: number }

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
const LEVELS = 6
const LV_SIZE = [0, 0.26, 0.38, 0.5, 0.62, 0.72, 0.82]
const LV_ALPHA = [0, 0.14, 0.24, 0.36, 0.48, 0.6, 0.72]
const LINE = '#dce8ef'
const LINE_MAJOR = '#c4d8e4'
const FPS = 30

// Expanded vivid spectrum around the hue wheel for richer, more saturated STUDIO/0 color fields.
const STOPS: [number, number, number][] = [
  [255, 138, 36],   // tangerine
  [255, 206, 48],   // sunshine
  [146, 224, 48],   // lime
  [44, 212, 104],   // leaf green
  [18, 204, 174],   // teal
  [16, 209, 238],   // aqua
  [48, 162, 255],   // sky
  [54, 106, 255],   // deep blue
  [164, 82, 255],   // violet
  [255, 86, 146],   // coral pink
]

const HUE_N = 96
const L1 = LEVELS + 1
const PAL: string[] = []
for (let h = 0; h < HUE_N; h++) {
  const u = (h / (HUE_N - 1)) * (STOPS.length - 1)
  const i = Math.min(STOPS.length - 2, Math.floor(u))
  const f = u - i
  const A = STOPS[i]
  const B = STOPS[i + 1]
  const r = Math.round(A[0] + (B[0] - A[0]) * f)
  const g = Math.round(A[1] + (B[1] - A[1]) * f)
  const b = Math.round(A[2] + (B[2] - A[2]) * f)
  for (let lv = 0; lv <= LEVELS; lv++) {
    // Deepen top levels slightly so full regions look rich and saturated
    const deep = lv >= LEVELS - 1 ? 0.92 : 1
    PAL.push(`rgba(${Math.round(r * deep)},${Math.round(g * deep)},${Math.round(b * deep)},${LV_ALPHA[lv]})`)
  }
}

export type GridHandle = {
  stop(): void
  refresh(): void
  wake(x0: number, y0: number, x1: number, y1: number, strength?: number): void
  splash(x: number, y: number, amp?: number): void
}

export function startGrid(canvas: HTMLCanvasElement, sources: () => Source[], reduced: boolean): GridHandle {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { stop() {}, refresh() {}, wake() {}, splash() {} }

  let W = 0
  let H = 0
  let cell = 14
  let cols = 0
  let rows = 0
  let raf = 0
  let last = 0
  let stopped = false

  // Water wave + cursor displacement buffers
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

  function layout() {
    W = canvas.clientWidth
    H = canvas.clientHeight
    const s = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * s)
    canvas.height = Math.round(H * s)
    ctx!.setTransform(s, 0, 0, s, 0, 0)
    cell = W >= 700 ? 15 : 13
    const nc = Math.max(1, Math.ceil(W / cell))
    const nr = Math.max(1, Math.ceil(H / cell))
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
  }

  function stampDrop(x: number, y: number, amp: number, radiusPx: number) {
    if (!cols || !rows) return
    const R = radiusPx * 2.5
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
        if (h < -3.5) h = -3.5
        else if (h > 3.5) h = 3.5
        wH[i] = h
      }
    }
    wet = true
  }

  function stampSwirl(x: number, y: number, vx: number, vy: number, strength: number) {
    if (!cols || !rows) return
    const R = cell * 6.5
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
        const f = Math.exp(-(dist * dist) / (2 * (R * 0.48) ** 2)) * strength
        const i = ri * cols + ci
        // Tangential swirl + directional wake drag
        dX[i] += (vx * 0.45 - dy * 0.35) * f
        dY[i] += (vy * 0.45 + dx * 0.35) * f
      }
    }
    stirred = true
  }

  function stepWater(dt: number) {
    const WAVE_C = 14
    const steps = Math.max(1, Math.ceil((dt * WAVE_C) / 0.45))
    const h = dt / steps
    const k = (WAVE_C * WAVE_C * h) / 6
    const damp = Math.exp(-1.15 * h)
    const sink = 1 - 0.16 * h
    const lastC = cols - 1
    const lastR = rows - 1
    let mx = 0
    for (let s = 0; s < steps; s++) {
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
        if (s === steps - 1) {
          const m = Math.abs(v) + Math.abs(wV[i]) * 0.05
          if (m > mx) mx = m
        }
      }
    }
    if (mx < 0.005) {
      wH.fill(0)
      wV.fill(0)
      wet = false
    }
  }

  function stepStir(dt: number) {
    const decay = Math.exp(-dt / 1.4)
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
      if (m > 22500) {
        const s = 150 / Math.sqrt(m)
        x *= s
        y *= s
      }
      dX[i] = x
      dY[i] = y
      if (m > mx) mx = m
    }
    if (mx < 0.02) {
      dX.fill(0)
      dY.fill(0)
      stirred = false
    }
  }

  function draw(t: number, dt: number) {
    if (!reduced) {
      if (wet) stepWater(dt)
      if (stirred) stepStir(dt)
    }

    ctx!.clearRect(0, 0, W, H)

    // Graph paper lines, major line every 4 cells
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
    const reach = Math.max(W, H) * 0.34
    const half = cell / 2
    // Distinct non-colliding hue centers so 3+ colors remain clearly separated simultaneously
    const folderHues = [0.02, 0.68, 0.9, 0.36, 0.54]

    for (let ri = 0; ri < rows; ri++) {
      const cy = ri * cell + half
      const brow = (ri & 3) << 2
      for (let ci = 0; ci < cols; ci++) {
        const cx = ci * cell + half
        const idx = ri * cols + ci
        let sx = cx
        let sy = cy
        let wh = 0
        if (stirred) {
          sx -= dX[idx] * 0.65
          sy -= dY[idx] * 0.65
        }
        if (wet) {
          const l = ci > 0 ? idx - 1 : idx
          const r = ci < cols - 1 ? idx + 1 : idx
          const u = ri > 0 ? idx - cols : idx
          const d = ri < rows - 1 ? idx + cols : idx
          sx -= (wH[r] - wH[l]) * 0.42 * cell
          sy -= (wH[d] - wH[u]) * 0.42 * cell
          wh = wH[idx]
        }

        // Gentler slow organic domain warp
        const wx = sx + 8 * Math.sin(sy * 0.01 + t * 0.2) + 4 * Math.sin((sx + sy) * 0.006 - t * 0.14)
        const wy = sy + 8 * Math.sin(sx * 0.011 - t * 0.16) + 4 * Math.sin((sx - sy) * 0.007 + t * 0.12)

        // Pick dominant + close neighbor source without washing everything into middle green
        let best = 0
        let bestI = 0
        let second = 0
        let secondI = 0
        for (let i = 0; i < src.length; i++) {
          const s = src[i]
          const r = reach * (1 + s.boost * 0.35)
          const dx = (wx - s.x) / r
          const dy = (wy - s.y) / r
          const v = Math.exp(-(dx * dx + dy * dy) * 2.4) * (0.9 + s.boost * 0.45)
          if (v > best) {
            second = best
            secondI = bestI
            best = v
            bestI = i
          } else if (v > second) {
            second = v
            secondI = i
          }
        }

        // Gentle multi-hue wave ripple across pockets while preserving distinct territories
        const hA = folderHues[bestI % folderHues.length]
        const hB = folderHues[secondI % folderHues.length]
        const blend = second > 0 ? (second / (best + second)) * 0.35 : 0
        // Shortest circular hue interpolation so orange + violet/blue stay vivid instead of muddy green
        let diff = hB - hA
        if (diff > 0.5) diff -= 1
        else if (diff < -0.5) diff += 1
        let Hnorm = hA + diff * blend + 0.05 * Math.sin(wx * 0.01 + wy * 0.008 + t * 0.18)

        let I = Math.max(best * 0.82, 0.22 + 0.14 * Math.sin(wx * 0.009 + t * 0.18) * Math.cos(wy * 0.008 - t * 0.15))

        // Calmer cursor proximity halo
        let cursorSwell = 0
        if (curOn) {
          const cd = Math.hypot(cx - curX, cy - curY)
          if (cd < 130) {
            const k = 1 - cd / 130
            const kk = k * k
            I = Math.min(0.95, I + kk * 0.32)
            Hnorm += kk * 0.14 * Math.sin(t * 1.4 + cd * 0.035)
            cursorSwell = kk * 0.26
          }
        }

        // Toned-down water crest / trough modulation
        let waterSwell = 0
        if (wh !== 0) {
          const mag = Math.sqrt(Math.abs(wh))
          waterSwell = (wh > 0 ? mag : -mag) * 0.36
          I += wh > 0 ? mag * 0.16 : -mag * 0.08
          Hnorm += wh * 0.04
        }

        const nDrift = Math.sin(wx * 0.018 + t * 0.35) * 0.045 + Math.sin(wy * 0.02 - t * 0.28) * 0.045
        const intensity = Math.max(0, Math.min(1, I + nDrift))
        const lv = Math.min(LEVELS, (intensity * (LEVELS + 0.35) + BAYER[brow | (ci & 3)] - 0.48) | 0)
        if (lv <= 0) continue

        const hue01 = ((Hnorm % 1) + 1) % 1
        const hueIdx = Math.min(HUE_N - 1, Math.round(hue01 * (HUE_N - 1)))
        let sz = (cell - 1) * LV_SIZE[lv] * Math.max(0.35, 1 + waterSwell + cursorSwell)
        if (sz > cell - 1) sz = cell - 1
        ctx!.fillStyle = PAL[hueIdx * L1 + lv]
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
        const steps = Math.min(8, Math.max(1, Math.ceil(dist / (cell * 0.8))))
        for (let s = 1; s <= steps; s++) {
          const px = curX + (dx * s) / steps
          const py = curY + (dy * s) / steps
          stampDrop(px, py, Math.min(1.3, dist * 0.03), cell * 2.1)
        }
        stampSwirl(nx, ny, dx, dy, Math.min(0.45, dist * 0.015))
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
    stampDrop(nx, ny, 2.4, cell * 2.8)
    stampSwirl(nx, ny, 14, -14, 0.65)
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
    wake(x0: number, y0: number, x1: number, y1: number, strength = 0.8) {
      if (reduced) return
      const r = canvas.getBoundingClientRect()
      stampDrop(x1 - r.left, y1 - r.top, strength, cell * 2)
      stampSwirl(x1 - r.left, y1 - r.top, x1 - x0, y1 - y0, strength * 0.5)
    },
    splash(x: number, y: number, amp = 2.6) {
      if (reduced) return
      const r = canvas.getBoundingClientRect()
      stampDrop(x - r.left, y - r.top, amp, cell * 3)
      stampSwirl(x - r.left, y - r.top, 20, 20, 0.8)
    },
  }
}
