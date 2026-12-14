import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio, fx, isoToday, onFrame, readout, streak, token, type Act } from './runtime'
import type { Item } from './types'

type OnAct = (id: string, act: Act) => void

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])
  return reduced
}

// ============================================================
// 1. RUN — Split-Flap Departure Module
// ============================================================
const FLIP_CASCADE_MS = 48
type Dir = 'fwd' | 'rev'
type TileState = { prev: string; curr: string; dir: Dir; seq: number }

const digitWidth = (to: number, at: number) => String(Math.max(1, Math.round(to), Math.round(at))).length
const formatDigits = (val: number, width: number) => String(Math.max(0, Math.round(val))).padStart(width, '0').split('')
function buildSteps(fromVal: number, toVal: number): number[] {
  const delta = toVal - fromVal
  const abs = Math.abs(delta)
  if (abs <= 1) return [toVal]
  const sign = Math.sign(delta)
  if (abs <= 5) return Array.from({ length: abs }, (_, i) => fromVal + sign * (i + 1))
  const out: number[] = []
  for (let i = 1; i <= 5; i++) {
    const v = i === 5 ? toVal : Math.round(fromVal + (delta * i) / 5)
    if (out[out.length - 1] !== v) out.push(v)
  }
  return out
}

export function RunFace({ it, id, onAct }: { it: Extract<Item, { kind: 'run' }>; id: string; onAct: OnAct }) {
  const reduced = useReducedMotion()
  const [tiles, setTiles] = useState<TileState[]>(() =>
    formatDigits(it.at, digitWidth(it.to, it.at)).map((ch) => ({ prev: ch, curr: ch, dir: 'fwd', seq: 0 })),
  )
  const shownRef = useRef(it.at)
  const timersRef = useRef<Set<number>>(new Set())

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) window.clearTimeout(t)
    timersRef.current.clear()
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  const commitStep = useCallback((nextVal: number, dir: Dir, animate: boolean, width: number) => {
    const nextDigits = formatDigits(nextVal, width)
    setTiles((prevTiles) =>
      nextDigits.map((ch, idx) => {
        const old = prevTiles[idx]
        const oldCh = old ? old.curr : ch
        if (animate && oldCh !== ch) return { prev: oldCh, curr: ch, dir, seq: (old?.seq ?? 0) + 1 }
        return { prev: ch, curr: ch, dir, seq: 0 }
      }),
    )
  }, [])

  useEffect(() => {
    clearTimers()
    const width = digitWidth(it.to, it.at)
    const fromVal = shownRef.current
    const toVal = it.at
    if (fromVal === toVal) {
      commitStep(toVal, 'fwd', false, width)
      return
    }
    if (reduced) {
      shownRef.current = toVal
      commitStep(toVal, 'fwd', false, width)
      return
    }
    const dir: Dir = toVal < fromVal ? 'rev' : 'fwd'
    const steps = buildSteps(fromVal, toVal)
    steps.forEach((val, idx) => {
      if (idx === 0) {
        shownRef.current = val
        commitStep(val, dir, true, width)
        return
      }
      const t = window.setTimeout(() => {
        timersRef.current.delete(t)
        shownRef.current = val
        commitStep(val, dir, true, width)
      }, idx * FLIP_CASCADE_MS)
      timersRef.current.add(t)
    })
    return clearTimers
  }, [it.at, it.to, reduced, clearTimers, commitStep])

  const ratio = Math.max(0, Math.min(1, it.at / Math.max(1, it.to)))
  const unit = it.unit.toUpperCase()
  return (
    <div className="tp-face tp-run" aria-label={`${it.title}: ${it.at} of ${it.to} ${unit}`}>
      <div className="tp-run-main">
        <div className="tp-run-display">
          <div className="tp-run-bezel" aria-hidden="true">
            {tiles.map((tile, idx) => {
              const flipping = !reduced && tile.seq > 0 && tile.prev !== tile.curr
              const topStatic = flipping && tile.dir === 'rev' ? tile.prev : tile.curr
              const botStatic = flipping && tile.dir === 'fwd' ? tile.prev : tile.curr
              return (
                <div key={idx} className="tp-flap-tile" style={{ '--col': idx } as React.CSSProperties}>
                  <span className="tp-flap-half tp-flap-top">
                    <span className="tp-flap-glyph">{topStatic}</span>
                  </span>
                  <span className="tp-flap-half tp-flap-bot">
                    <span className="tp-flap-glyph">{botStatic}</span>
                  </span>
                  {flipping ? (
                    <div key={tile.seq} className={`tp-flap-anim is-${tile.dir}`}>
                      <span className="tp-flap-half tp-flap-top tp-flap-leaf-top">
                        <span className="tp-flap-glyph">{tile.dir === 'fwd' ? tile.prev : tile.curr}</span>
                      </span>
                      <span className="tp-flap-half tp-flap-bot tp-flap-leaf-bot">
                        <span className="tp-flap-glyph">{tile.dir === 'fwd' ? tile.curr : tile.prev}</span>
                      </span>
                    </div>
                  ) : null}
                  <span className="tp-flap-crease" />
                  <span className="tp-flap-pin tp-flap-pin-l" />
                  <span className="tp-flap-pin tp-flap-pin-r" />
                </div>
              )
            })}
          </div>
          <div className="tp-run-denom" aria-hidden="true">
            <span className="tp-run-slash">/</span>
            <span className="tp-run-to">{it.to}</span>
            <span className="tp-run-unit">{unit}</span>
          </div>
        </div>
        <div className="tp-run-keys" role="group" aria-label={`Step ${it.title}`}>
          <button type="button" className="tp-btn tp-run-key tp-run-key-back" disabled={it.at <= 0} onClick={() => onAct(id, { t: 'bump', by: -1 })}>
            -1
          </button>
          <button type="button" className="tp-btn tp-run-key tp-run-key-one" disabled={it.at >= it.to} onClick={() => onAct(id, { t: 'bump', by: 1 })}>
            +1
          </button>
          <button type="button" className="tp-btn tp-run-key tp-run-key-five" disabled={it.at >= it.to} onClick={() => onAct(id, { t: 'bump', by: 5 })}>
            +5
          </button>
        </div>
      </div>
      <div className="tp-run-bar" role="progressbar" aria-valuemin={0} aria-valuemax={Math.max(1, it.to)} aria-valuenow={it.at}>
        <div className="tp-run-fill" style={{ transform: `scaleX(${ratio})` }} />
      </div>
    </div>
  )
}

// ============================================================
// 2. COUNTDOWN — Thermal Burn Grid
// ============================================================
const ROWS = 20
const COLS = 40
const TOTAL_CELLS = ROWS * COLS
const VOID_DROP_PX = 30
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const
type AshParticle = { x: number; y: number; vx: number; vy: number; w: number; h: number; rot: number; vrot: number; alpha: number }
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

function hashStr(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
function cellNoise(seed: number, r: number, c: number): number {
  let x = (seed ^ Math.imul(r + 1, 374761393) ^ Math.imul(c + 1, 668265263)) >>> 0
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
function buildBurnField(seedId: string): Float32Array {
  const seed = hashStr(seedId || 'countdown')
  const field = new Float32Array(TOTAL_CELLS)
  const p1 = cellNoise(seed, 1, 7) * Math.PI * 2
  const p2 = cellNoise(seed, 2, 13) * Math.PI * 2
  const p3 = cellNoise(seed, 3, 29) * Math.PI * 2
  for (let r = 0; r < ROWS; r++) {
    const ry = r / (ROWS - 1)
    const tongue = Math.sin(ry * Math.PI * 3.2 + p1) * 0.042 + Math.sin(ry * Math.PI * 7.5 + p2) * 0.022 + Math.cos(ry * Math.PI * 13 + p3) * 0.011
    for (let c = 0; c < COLS; c++) {
      field[r * COLS + c] = clamp((c + 0.5) / COLS + tongue + (cellNoise(seed, r, c) - 0.5) * 0.036, 0.002, 0.998)
    }
  }
  return field
}

export function CountdownFace({ it }: { it: Extract<Item, { kind: 'countdown' }> }) {
  const reduced = useReducedMotion()
  const [liveBurned, setLiveBurned] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const today = isoToday()
  const isToday = it.due === today
  const isLate = it.due < today
  const urgency = isLate ? 'late' : isToday ? 'today' : 'future'
  const burnField = useMemo(() => buildBurnField(it.id), [it.id])
  const seed = useMemo(() => hashStr(it.id), [it.id])
  const targetRatio = isLate ? 1.08 : isToday ? 0.72 : 0.44
  const [, m, d] = it.due.split('-').map(Number)
  const dueStamp = `DUE ${MONTHS[(m || 1) - 1]} ${String(d || 1).padStart(2, '0')}${it.time ? ` · ${it.time}` : ''}`

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const cPlastic = token('--plastic', wrap) || '#ffffff'
    const cPaper = token('--paper', wrap) || '#f7fbfd'
    const cInk = token('--ink', wrap) || '#12263a'
    const cEdge = token('--plastic-edge', wrap) || '#d3e2ea'
    const cYellow = token('--spec-7', wrap) || '#ffd23f'
    const cOrange = token('--spec-8', wrap) || '#ff9f2e'
    const cFc = getComputedStyle(wrap).getPropertyValue('--fc').trim() || cOrange

    const detached = new Uint8Array(TOTAL_CELLS)
    const particles: AshParticle[] = []
    let width = 280
    let height = 140
    let dpr = 1
    const resize = () => {
      const rect = wrap.getBoundingClientRect()
      width = Math.max(180, Math.round(rect.width))
      height = Math.max(130, Math.round(rect.height))
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    resize()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    ro?.observe(wrap)

    let progress = reduced ? targetRatio : 0
    let elapsedSim = 0
    let lastReport = -1
    const drawFrame = (dtSec: number) => {
      const dt = Math.min(dtSec, 0.05)
      elapsedSim += dt
      if (!reduced && progress < targetRatio) progress = Math.min(targetRatio, progress + (targetRatio / 2.6) * dt)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      const gridH = Math.max(88, height - VOID_DROP_PX)
      const cellW = width / COLS
      const cellH = gridH / ROWS
      const gap = cellW > 5 ? 0.7 : 0.4
      const voidGrad = ctx.createLinearGradient(0, gridH - 18, 0, height)
      voidGrad.addColorStop(0, 'transparent')
      voidGrad.addColorStop(0.55, cPaper)
      voidGrad.addColorStop(1, cEdge)
      ctx.globalAlpha = 0.24
      ctx.fillStyle = voidGrad
      ctx.fillRect(0, gridH - 18, width, VOID_DROP_PX + 18)
      ctx.globalAlpha = 1
      const colSpan = 1 / COLS
      const charBand = colSpan * 0.65
      const flameBand = colSpan * 1.45
      const warmBand = colSpan * 3.1
      let burned = 0
      const wave = elapsedSim * 3
      for (let r = 0; r < ROWS; r++) {
        const y = r * cellH
        for (let c = 0; c < COLS; c++) {
          const idx = r * COLS + c
          const delta = burnField[idx] - progress
          const x = c * cellW
          const n = cellNoise(seed, r, c)
          if (delta < -charBand) {
            burned++
            if (!detached[idx]) {
              detached[idx] = 1
              if (!reduced && particles.length < 70 && n > 0.35) {
                particles.push({
                  x: x + cellW * 0.5,
                  y: y + cellH * 0.5,
                  vx: (n - 0.5) * 10 - 3,
                  vy: 10 + n * 16,
                  w: Math.max(2.5, (cellW - gap) * 0.85),
                  h: Math.max(2.5, (cellH - gap) * 0.85),
                  rot: (n - 0.5) * 0.5,
                  vrot: (n - 0.5) * 2.2,
                  alpha: 0.85,
                })
              }
            }
            continue
          }
          if (delta < 0) {
            burned++
            const crumble = clamp(-delta / charBand, 0, 1)
            ctx.globalAlpha = 0.92 * (1 - crumble * 0.3)
            ctx.fillStyle = cInk
            ctx.fillRect(x + gap * 0.5, y + gap * 0.5 + crumble * 1.2, Math.max(1, cellW - gap), Math.max(1, cellH - gap))
            continue
          }
          if (delta < flameBand) {
            const slowPhase = Math.sin(wave + r * 0.55 + n * 5) * 0.5 + 0.5
            const ci = Math.floor((wave * 0.75 + r * 0.45 + n * 3) % 3)
            ctx.globalAlpha = 0.76 + slowPhase * 0.22
            ctx.fillStyle = ci === 0 ? cOrange : ci === 1 ? cYellow : cFc
            ctx.fillRect(x + gap * 0.5, y + gap * 0.5, Math.max(1, cellW - gap), Math.max(1, cellH - gap))
            continue
          }
          if (delta < flameBand + warmBand) {
            const warmth = 1 - (delta - flameBand) / warmBand
            ctx.globalAlpha = 0.95
            ctx.fillStyle = cPlastic
            ctx.fillRect(x + gap * 0.5, y + gap * 0.5, Math.max(1, cellW - gap), Math.max(1, cellH - gap))
            ctx.globalAlpha = warmth * warmth * 0.55
            ctx.fillStyle = warmth > 0.62 ? cOrange : cYellow
            ctx.fillRect(x + gap * 0.5, y + gap * 0.5, Math.max(1, cellW - gap), Math.max(1, cellH - gap))
            continue
          }
          ctx.globalAlpha = 0.94
          ctx.fillStyle = cPlastic
          ctx.fillRect(x + gap * 0.5, y + gap * 0.5, Math.max(1, cellW - gap), Math.max(1, cellH - gap))
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.vy += 72 * dt
        p.vx += Math.sin(elapsedSim * 2.4 + i) * 7 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.vrot * dt
        if (p.y > gridH) p.alpha -= dt * 1.45
        if (p.y > height + 8 || p.alpha <= 0.02) {
          particles.splice(i, 1)
          continue
        }
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.globalAlpha = clamp(p.alpha, 0, 1)
        ctx.fillStyle = cInk
        ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h)
        ctx.restore()
      }
      ctx.globalAlpha = 1
      if (Math.abs(burned - lastReport) >= 12 || (progress >= targetRatio && burned !== lastReport)) {
        lastReport = burned
        setLiveBurned(burned)
      }
    }
    if (reduced) {
      drawFrame(0)
      return () => ro?.disconnect()
    }
    const off = onFrame((dt) => drawFrame(dt))
    return () => {
      off()
      ro?.disconnect()
    }
  }, [burnField, reduced, seed, targetRatio])

  const heroText = readout(it, new Date())
  const pct = Math.min(100, Math.round((liveBurned / TOTAL_CELLS) * 100))
  return (
    <div className={`tp-face tp-countdown is-${urgency}`} role="group" aria-label={`${it.title}: ${heroText}`}>
      <div className="tp-cd-head">
        <span className="tp-cd-readout">{heroText}</span>
        <span className={`tp-cd-status is-${urgency}`}>
          <i className={`tp-cd-led is-${urgency}`} aria-hidden="true" />
          <span>{isLate ? 'OVERDUE' : isToday ? 'DUE TODAY' : 'BURNING'}</span>
        </span>
      </div>
      <div className="tp-cd-chamber">
        <div className="tp-cd-bezel" aria-hidden="true">
          <span className="tp-cd-bolt" />
          <span className="tp-cd-meta">{dueStamp}</span>
          <span className="tp-cd-ticks" />
          <span className="tp-cd-cells-count">{pct}% BURNED</span>
          <span className="tp-cd-bolt" />
        </div>
        <div className="tp-cd-stage" ref={wrapRef} aria-hidden="true">
          <canvas ref={canvasRef} className="tp-cd-canvas" />
        </div>
      </div>
    </div>
  )
}

// ============================================================
// 3. HABIT — Charge Detent Dial
// ============================================================
const HOLD_MS = 750
const OUTER_R = 52
const CIRC = 2 * Math.PI * OUTER_R
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const
const CAL_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const

function buildMonthCalendar(todayIso: string, checkedSet: Set<string>) {
  const [y, m, d] = todayIso.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const last = new Date(y, m, 0)
  const startOffset = first.getDay()
  const totalCells = Math.ceil((startOffset + last.getDate()) / 7) * 7
  const p2 = (n: number) => String(n).padStart(2, '0')
  const toIso = (dt: Date) => `${dt.getFullYear()}-${p2(dt.getMonth() + 1)}-${p2(dt.getDate())}`
  const weeks: { cells: Array<{ iso: string; day: number; inMonth: boolean; isToday: boolean; isFuture: boolean; on: boolean }>; isCurrent: boolean }[] = []
  let monthDone = 0
  for (let i = 0; i < totalCells; i += 7) {
    const cells = []
    let isCurrent = false
    for (let j = 0; j < 7; j++) {
      const dt = new Date(y, m - 1, 1 - startOffset + i + j)
      const iso = toIso(dt)
      const inMonth = dt.getMonth() === m - 1
      const isToday = iso === todayIso
      const isFuture = iso > todayIso
      const on = checkedSet.has(iso)
      if (inMonth && on && !isFuture) monthDone++
      if (isToday) isCurrent = true
      cells.push({ iso, day: dt.getDate(), inMonth, isToday, isFuture, on })
    }
    weeks.push({ cells, isCurrent })
  }
  return { label: `${CAL_MONTHS[m - 1]} ${y}`, monthDone, monthElapsed: d, weeks }
}

function ringRadii(count: number, checkedToday: boolean): number[] {
  if (count <= 0) return []
  const visible = Math.min(14, checkedToday ? Math.max(0, count - 1) : count)
  if (visible <= 0) return []
  if (visible === 1) return [45.5]
  return Array.from({ length: visible }, (_, i) => Number((25 + (20.5 * i) / (visible - 1)).toFixed(2)))
}

export function HabitFace({ it, id, onAct }: { it: Extract<Item, { kind: 'habit' }>; id: string; onAct: OnAct }) {
  const today = isoToday()
  const reduced = useReducedMotion()
  const checkedToday = it.days.includes(today)
  const count = streak(it.days, today)
  const [phase, setPhase] = useState<'idle' | 'priming' | 'tension' | 'snapping'>('idle')
  const [shockSeq, setShockSeq] = useState(0)
  const faceRef = useRef<HTMLDivElement | null>(null)
  const assemblyRef = useRef<HTMLDivElement | null>(null)
  const arcRef = useRef<SVGCircleElement | null>(null)
  const holdingRef = useRef(false)
  const chargeRef = useRef(0)
  const stopLoopRef = useRef<(() => void) | null>(null)
  const startedOpenRef = useRef(false)

  const applyVisuals = (c: number) => {
    const eased = Math.pow(Math.max(0, Math.min(1, c)), 1.32)
    faceRef.current?.style.setProperty('--charge', eased.toFixed(3))
    if (assemblyRef.current) assemblyRef.current.style.transform = c > 0.001 ? `scale(${(1 - 0.2 * eased).toFixed(4)})` : ''
    if (arcRef.current) arcRef.current.style.strokeDashoffset = (CIRC * (1 - eased)).toFixed(2)
  }

  useEffect(() => () => stopLoopRef.current?.(), [])

  const beginHold = () => {
    if (checkedToday || holdingRef.current) return
    startedOpenRef.current = true
    if (reduced) {
      onAct(id, { t: 'checkIn', date: today })
      return
    }
    holdingRef.current = true
    setPhase('priming')
    if (stopLoopRef.current) return
    stopLoopRef.current = onFrame((dt) => {
      if (holdingRef.current) {
        chargeRef.current = Math.min(1, chargeRef.current + (dt * 1000) / HOLD_MS)
        if (chargeRef.current >= 0.55) setPhase('tension')
        applyVisuals(chargeRef.current)
        if (chargeRef.current >= 1) {
          holdingRef.current = false
          chargeRef.current = 0
          stopLoopRef.current?.()
          stopLoopRef.current = null
          applyVisuals(0)
          setPhase('snapping')
          onAct(id, { t: 'checkIn', date: today })
          setShockSeq((s) => s + 1)
          window.setTimeout(() => setPhase('idle'), 480)
        }
      } else {
        chargeRef.current = Math.max(0, chargeRef.current - dt * 2.6)
        applyVisuals(chargeRef.current)
        if (chargeRef.current <= 0.001) {
          chargeRef.current = 0
          applyVisuals(0)
          stopLoopRef.current?.()
          stopLoopRef.current = null
          setPhase('idle')
        }
      }
    })
  }

  const cancelHold = () => {
    if (!holdingRef.current) return
    holdingRef.current = false
  }

  const innerRadii = useMemo(() => ringRadii(count, checkedToday), [count, checkedToday])
  const calendar = useMemo(() => buildMonthCalendar(today, new Set(it.days)), [it.days, today])

  return (
    <div ref={faceRef} className={`tp-face tp-habit ${checkedToday ? 'is-checked' : ''} ${phase !== 'idle' ? `is-${phase}` : ''}`}>
      <div className="tp-habit-gauge">
        <div className="tp-habit-well">
          <button
            type="button"
            className="tp-habit-dial"
            aria-pressed={checkedToday}
            aria-label={checkedToday ? `Checked in (${count} day streak)` : `Hold to check in (${count} day streak)`}
            onPointerDown={(e) => {
              if (e.button !== 0 || checkedToday) {
                startedOpenRef.current = false
                return
              }
              e.currentTarget.setPointerCapture?.(e.pointerId)
              beginHold()
            }}
            onPointerUp={cancelHold}
            onPointerCancel={cancelHold}
            onClick={() => {
              if (startedOpenRef.current) {
                startedOpenRef.current = false
                return
              }
              if (checkedToday) onAct(id, { t: 'uncheck', date: today })
            }}
          >
            {shockSeq > 0 && !reduced ? <span key={shockSeq} className="tp-habit-shock" aria-hidden="true" /> : null}
            <div ref={assemblyRef} className={`tp-habit-assembly ${phase === 'snapping' ? 'is-snapping' : ''}`}>
              <svg className="tp-habit-svg" viewBox="0 0 120 120" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => {
                  const ang = (i * 30 * Math.PI) / 180
                  return <line key={i} className="tp-habit-tick" x1={60 + Math.cos(ang) * 55.5} y1={60 + Math.sin(ang) * 55.5} x2={60 + Math.cos(ang) * 58} y2={60 + Math.sin(ang) * 58} />
                })}
                {innerRadii.map((r, idx) => (
                  <circle key={idx} className="tp-habit-ring" cx="60" cy="60" r={r} style={{ opacity: 0.24 + (idx / Math.max(1, innerRadii.length - 1)) * 0.56 }} />
                ))}
                <circle className={`tp-habit-outer ${checkedToday ? 'is-solid' : 'is-dashed'}`} cx="60" cy="60" r={OUTER_R} />
                <circle ref={arcRef} className="tp-habit-arc" cx="60" cy="60" r={OUTER_R} strokeDasharray={CIRC} strokeDashoffset={CIRC} transform="rotate(-90 60 60)" />
              </svg>
              <span className="tp-habit-cap" aria-hidden="true">
                <i className="tp-habit-jewel" />
                <span className="tp-habit-cap-label">{checkedToday ? 'DONE' : 'HOLD'}</span>
              </span>
            </div>
          </button>
        </div>
        <div className="tp-habit-meta">
          <span className="tp-habit-status">
            <i className="tp-habit-status-dot" aria-hidden="true" />
            <span>{checkedToday ? 'LOCKED IN' : phase === 'tension' ? 'TENSION...' : phase === 'priming' ? 'PRIMING...' : 'HOLD TO LOCK'}</span>
          </span>
          <div className="tp-habit-readout">
            <span className="tp-numeral tp-habit-num">{count}D</span>
            <span className="tp-habit-unit">STREAK</span>
          </div>
        </div>
      </div>

      <div className="tp-habit-side">
        <div className="tp-habit-cal">
          <div className="tp-habit-cal-head">
            <span className="tp-habit-cal-month">{calendar.label}</span>
            <span className="tp-habit-cal-meta">{calendar.monthDone}/{calendar.monthElapsed}D</span>
          </div>
          <div className="tp-habit-cal-dow" aria-hidden="true">
            {WEEKDAYS.map((w, i) => <span key={i}>{w}</span>)}
          </div>
          <div className="tp-habit-cal-weeks">
            {calendar.weeks.filter((w) => w.isCurrent).map((wk, wi) => (
              <div key={wi} className="tp-habit-week is-focused">
                {wk.cells.map((c) => (
                  <button
                    key={c.iso}
                    type="button"
                    disabled={c.isFuture}
                    className={`tp-habit-day ${c.on ? 'is-on' : ''} ${c.isToday ? 'is-today' : ''} ${!c.inMonth ? 'is-out' : ''} ${c.isFuture ? 'is-future' : ''}`}
                    aria-pressed={c.on}
                    onClick={() => !c.isFuture && onAct(id, c.on ? { t: 'uncheck', date: c.iso } : { t: 'checkIn', date: c.iso })}
                  >
                    <span className="tp-habit-day-num">{c.day}</span>
                    <i className="tp-habit-day-pip" aria-hidden="true" />
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// 4. STEPS — Hydraulic Press
// ============================================================
const pad2 = (n: number) => String(n).padStart(2, '0')
export function StepsFace({ it, id, onAct }: { it: Extract<Item, { kind: 'steps' }>; id: string; onAct: OnAct }) {
  const steps = it.steps
  const total = steps.length
  const doneCount = steps.filter((s) => s.done).length
  const firstOpenIdx = steps.findIndex((s) => !s.done)
  const ratio = total > 0 ? doneCount / total : 0
  const allWelded = total > 0 && doneCount === total
  const pressMs = Math.round(220 + ratio * 340)

  return (
    <div
      className={`tp-face tp-steps ${allWelded ? 'is-all-welded' : ''}`}
      style={{ '--press-ms': `${pressMs}ms` } as React.CSSProperties}
      role="group"
      aria-label={`${it.title}: ${doneCount} of ${total} steps completed`}
    >
      <div className="tp-steps-head">
        <div className="tp-steps-count" aria-hidden="true">
          <span className="tp-steps-done">{doneCount}</span>
          <span className="tp-steps-slash">/</span>
          <span className="tp-steps-total">{total}</span>
        </div>
        <span className={`tp-steps-status ${allWelded ? 'is-complete' : ''}`}>
          <i className={`tp-steps-jewel ${doneCount > 0 ? 'is-lit' : ''}`} aria-hidden="true" />
          <span className="tp-steps-status-text">{allWelded ? 'ALL WELDED' : `${doneCount} OF ${total} WELDED`}</span>
        </span>
      </div>
      <div className="tp-steps-press">
        <div className="tp-press-crosshead" aria-hidden="true">
          <div className="tp-crosshead-left"><span className="tp-crosshead-rivet" /></div>
          <div className="tp-crosshead-bridge">
            <div className="tp-crosshead-ports"><span className="tp-crosshead-port" /><span className="tp-crosshead-flute" /><span className="tp-crosshead-port" /></div>
            <span className="tp-crosshead-rivet tp-crosshead-rivet-right" />
          </div>
        </div>
        <div className="tp-press-bay">
          <div className="tp-steps-spine" aria-hidden="true">
            <div className="tp-steps-spine-fill" style={{ transform: `scaleY(${ratio})` }} />
            <div className="tp-steps-spine-ticks" />
          </div>
          <div className="tp-press-sizer" aria-hidden="true">
            <div className="tp-press-rams-min" />
            <div className="tp-steps-platen"><div className="tp-platen-body"><span className="tp-platen-badge">HYDRAULIC PRESS</span></div></div>
            <div className="tp-steps-stack">
              {steps.map((s, i) => (
                <div key={i} className="tp-step-slot is-open">
                  <div className="tp-step-btn"><span className="tp-step-clip"><span className="tp-step-open"><span className="tp-step-detent" /><span className="tp-step-index">{pad2(i + 1)}</span><span className="tp-step-label">{s.label}</span></span></span></div>
                </div>
              ))}
            </div>
          </div>
          <div className="tp-press-column">
            <div className="tp-press-rams" aria-hidden="true">
              <div className="tp-press-ram-slot"><span className="tp-press-ram" /></div>
              <div className="tp-press-ram-slot"><span className="tp-press-ram" /></div>
            </div>
            <div className="tp-steps-platen" aria-hidden="true">
              <div className="tp-platen-body">
                <span className="tp-platen-bolt" /><span className="tp-platen-grip" />
                <span className="tp-platen-badge"><i className={`tp-platen-led ${doneCount > 0 ? 'is-lit' : ''}`} />{allWelded ? 'PRESS LOCKED' : 'HYDRAULIC PRESS'}</span>
                <span className="tp-platen-grip" /><span className="tp-platen-bolt" />
              </div>
            </div>
            <div className="tp-steps-stack">
              {steps.map((s, i) => {
                const prevDone = i > 0 && steps[i - 1].done
                const nextDone = i < total - 1 && steps[i + 1].done
                const cls = ['tp-step-slot', s.done ? 'is-done' : 'is-open', s.done && prevDone ? 'is-fused-top' : '', s.done && nextDone ? 'is-fused-bot' : '', !s.done && i === firstOpenIdx ? 'is-current' : ''].filter(Boolean).join(' ')
                return (
                  <div key={i} className={cls}>
                    <button type="button" className="tp-step-btn" aria-pressed={s.done} onClick={() => { audio.click(); fx.sparks(0, 0); onAct(id, { t: 'step', i }) }}>
                      <span className="tp-step-clip">
                        <span className="tp-step-open">
                          <span className="tp-step-detent" aria-hidden="true" />
                          <span className="tp-step-index" aria-hidden="true">{pad2(i + 1)}</span>
                          <span className="tp-step-label">{s.label}</span>
                        </span>
                      </span>
                      <span className="tp-step-welded" aria-hidden="true">
                        <span className="tp-step-welded-index">{pad2(i + 1)}</span>
                        <span className="tp-step-welded-label">{s.label}</span>
                        <span className="tp-step-welded-hint">UNWELD</span>
                      </span>
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        <div className="tp-press-anvil" aria-hidden="true"><span className="tp-anvil-rivet" /><span className="tp-anvil-pad" /><span className="tp-anvil-rivet" /></div>
      </div>
    </div>
  )
}

// ============================================================
// 5. WAITING — Dead Sweep Tracker
// ============================================================
export function WaitingFace({ it, id, onAct }: { it: Extract<Item, { kind: 'waiting' }>; id: string; onAct: OnAct }) {
  const days = Math.max(0, Math.round((Date.now() - Date.parse(it.since)) / 86400000))
  const subtitle = it.on ? `${it.on} — ${it.title}` : it.title
  return (
    <div className="tp-face tp-waiting">
      <div className="tp-waiting-telemetry">
        <span className="tp-waiting-pill" aria-label={`Waiting ${days} days`}>
          <i className="tp-waiting-dot" aria-hidden="true" />
          <span className="tp-numeral tp-waiting-num">{days}D</span>
        </span>
        <span className="tp-waiting-target">{subtitle}</span>
      </div>
      <button type="button" className="tp-btn tp-waiting-arrived" onClick={() => onAct(id, { t: 'unblock' })}>
        ARRIVED
      </button>
    </div>
  )
}
