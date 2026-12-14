import { useEffect, useId, useRef, useState } from 'react'
import { onFrame, unlocked, type Act } from './runtime'
import type { CasEntry, Item, Quest } from './types'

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
// 6. DRILL — Optical Flashcard Shredder
// ============================================================
const STRIPS = 7
export function DrillFace({ it, id, onAct }: { it: Extract<Item, { kind: 'drill' }>; id: string; onAct: OnAct }) {
  const [said, setSaid] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [shredGhost, setShredGhost] = useState<{ q: string; a: string; seq: number } | null>(null)
  const [jamActive, setJamActive] = useState(false)
  const [jamMsg, setJamMsg] = useState('')

  const total = it.cards.length
  const known = it.cards.filter((c) => c.right >= 1).length
  const activeIdx = it.cards.findIndex((c) => c.right < 1)

  const trigger = (right: boolean) => {
    if (activeIdx < 0) return
    const card = it.cards[activeIdx]
    if (right) {
      setShredGhost({ q: card.q, a: card.a, seq: Date.now() })
      setJamMsg('')
      setJamActive(false)
      setRevealed(false)
      setSaid('')
      onAct(id, { t: 'card', i: activeIdx, right: true })
      window.setTimeout(() => setShredGhost(null), 650)
    } else {
      setJamActive(true)
      setJamMsg(`PAPER JAM · ${card.a}`)
      setRevealed(true)
      setSaid('')
      onAct(id, { t: 'card', i: activeIdx, right: false })
      window.setTimeout(() => setJamActive(false), 450)
    }
  }

  const checkTyped = () => {
    if (activeIdx < 0 || !said.trim()) return
    const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
    const target = norm(it.cards[activeIdx].a)
    const input = norm(said)
    trigger(input.length > 0 && (target.includes(input) || input.includes(target)))
  }

  if (activeIdx < 0) {
    return (
      <div className="tp-face tp-drill is-cleared">
        <div className="tp-drill-cleared">
          <span className="tp-numeral tp-drill-cleared-num">{known}/{total}</span>
          <span className="tp-drill-cleared-label">DECK SHREDDED</span>
        </div>
      </div>
    )
  }

  const card = it.cards[activeIdx]
  return (
    <div className={`tp-face tp-drill ${shredGhost ? 'is-shredding' : ''} ${jamActive ? 'is-jam-active' : ''}`}>
      <div className="tp-drill-hud">
        <span className="tp-drill-badge">
          <i className="tp-drill-led" aria-hidden="true" />
          <span>{shredGhost ? 'SHREDDING' : jamActive ? 'PAPER JAM!' : 'OPTICAL SHREDDER'}</span>
        </span>
        <span className="tp-numeral tp-drill-count">{known}/{total}</span>
      </div>
      <div className="tp-drill-chassis">
        <div className="tp-drill-stage">
          <div className={`tp-drill-card ${jamActive ? 'is-jammed' : ''}`}>
            <div className="tp-drill-q-row">
              <span className="tp-drill-index">CARD {activeIdx + 1} / {total}</span>
              <span className="tp-drill-slot-tag" aria-hidden="true">FEED READY</span>
            </div>
            <p className="tp-drill-q">{card.q}</p>
            <button type="button" className={`tp-drill-shutter ${revealed ? 'is-open' : ''}`} aria-expanded={revealed} onClick={() => setRevealed((r) => !r)}>
              <span className="tp-drill-answer">{card.a}</span>
              <span className="tp-drill-louvers" aria-hidden="true">
                {Array.from({ length: 5 }, (_, li) => (
                  <i key={li} className="tp-drill-louver" style={{ '--louver-i': li } as React.CSSProperties} />
                ))}
                <span className="tp-drill-shutter-hint">
                  <i className="tp-drill-shutter-grip" />
                  TAP SHUTTER TO REVEAL
                </span>
              </span>
            </button>
          </div>
          {shredGhost ? (
            <div key={shredGhost.seq} className="tp-drill-shred-layer" aria-hidden="true">
              {Array.from({ length: STRIPS }, (_, si) => {
                const leftPct = (si / STRIPS) * 100
                const rightPct = 100 - ((si + 1) / STRIPS) * 100
                const rot = (si % 2 === 0 ? 1 : -1) * (1.8 + (si % 3) * 0.9)
                return (
                  <div
                    key={si}
                    className="tp-drill-strip"
                    style={{ '--strip-i': si, '--strip-rot': `${rot}deg`, clipPath: `inset(0 ${rightPct.toFixed(2)}% 0 ${leftPct.toFixed(2)}%)` } as React.CSSProperties}
                  >
                    <div className="tp-drill-card tp-drill-strip-card">
                      <p className="tp-drill-q">{shredGhost.q}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : null}
        </div>
        <div className="tp-drill-throat" aria-hidden="true">
          <span className="tp-drill-slit" />
          <div className="tp-drill-teeth">{Array.from({ length: STRIPS }, (_, ti) => <i key={ti} className="tp-drill-tooth" />)}</div>
        </div>
      </div>
      <div className="tp-drill-controls">
        <div className="tp-drill-input-row">
          <input
            className="tp-in tp-drill-input"
            aria-label="Drill answer"
            placeholder="Type answer or tap shutter…"
            value={said}
            onChange={(e) => setSaid(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') checkTyped()
            }}
          />
          <button type="button" className="tp-drill-key tp-drill-key-primary" disabled={!said.trim()} onClick={checkTyped}>
            CHECK
          </button>
        </div>
        {revealed ? (
          <div className="tp-drill-grade-row">
            <button type="button" className="tp-drill-key tp-drill-key-primary" onClick={() => trigger(true)}>SHRED (RIGHT)</button>
            <button type="button" className="tp-drill-key tp-drill-key-jam" onClick={() => trigger(false)}>JAM (MISSED)</button>
          </div>
        ) : null}
        {jamMsg ? <div className="tp-drill-feedback">{jamMsg}</div> : null}
      </div>
    </div>
  )
}

// ============================================================
// 7. BRING — Zero-G Tractor Bay
// ============================================================
type Body = { x: number; y: number; vx: number; vy: number; w: number; h: number; rot: number; vrot: number; got: boolean; beam: number }
function hashSeed(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

export function BringFace({ it, id, onAct }: { it: Extract<Item, { kind: 'bring' }>; id: string; onAct: OnAct }) {
  const reduced = useReducedMotion()
  const bayRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([])
  const bodiesRef = useRef<Body[]>([])
  const prevGotRef = useRef<boolean[]>([])
  const [pulseSeq, setPulseSeq] = useState(0)
  const total = it.things.length
  const packed = it.things.filter((t) => t.got).length

  useEffect(() => {
    const bay = bayRef.current
    const bw = bay?.clientWidth || 340
    const bh = bay?.clientHeight || 204
    const cx = bw / 2
    const cy = bh * 0.54
    const prev = bodiesRef.current
    const prevGot = prevGotRef.current
    bodiesRef.current = it.things.map((thing, i) => {
      const el = btnRefs.current[i]
      const w = el?.offsetWidth || Math.min(130, Math.max(78, thing.label.length * 7.5 + 28))
      const h = el?.offsetHeight || 36
      const existing = prev[i]
      if (existing) {
        const flipped = prevGot[i] !== undefined && prevGot[i] !== thing.got
        const b: Body = { ...existing, w, h, got: thing.got }
        if (flipped) {
          if (!thing.got) {
            const ang = Math.atan2(b.y - cy, b.x - cx) || i * 2.1 + 0.6
            b.vx = Math.cos(ang) * 200
            b.vy = Math.sin(ang) * 160
            b.beam = 0
          } else {
            b.beam = 1
          }
        }
        return b
      }
      const r1 = hashSeed(`${id}-${i}-${thing.label}`)
      const r2 = hashSeed(`${thing.label}-${i}-${id}`)
      if (thing.got) return { x: cx, y: cy, vx: 0, vy: 0, w, h, rot: 0, vrot: 0, got: true, beam: 0 }
      const ang = (i / Math.max(1, it.things.length)) * Math.PI * 2 + r1
      return {
        x: Math.min(bw - w / 2 - 12, Math.max(w / 2 + 12, cx + Math.cos(ang) * (bw * 0.32))),
        y: Math.min(bh - h / 2 - 12, Math.max(h / 2 + 34, cy + Math.sin(ang) * (bh * 0.28))),
        vx: (r1 - 0.5) * 44,
        vy: (r2 - 0.5) * 34,
        w,
        h,
        rot: (r1 - 0.5) * 8,
        vrot: (r2 - 0.5) * 10,
        got: false,
        beam: 0,
      }
    })
    prevGotRef.current = it.things.map((t) => t.got)
  }, [id, it.things])

  useEffect(() => {
    if (reduced) return
    const off = onFrame((dt, t) => {
      const bay = bayRef.current
      const canvas = canvasRef.current
      if (!bay) return
      const bw = bay.clientWidth || 340
      const bh = bay.clientHeight || 204
      const cx = bw / 2
      const cy = bh * 0.54
      const bodies = bodiesRef.current
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i]
        const el = btnRefs.current[i]
        if (el) {
          b.w = el.offsetWidth || b.w
          b.h = el.offsetHeight || b.h
        }
        if (b.beam > 0) b.beam = Math.max(0, b.beam - dt * 1.7)
        if (b.got) {
          const damp = Math.exp(-6.2 * dt)
          b.vx = (b.vx + (cx - b.x) * 44 * dt) * damp
          b.vy = (b.vy + (cy - b.y) * 44 * dt) * damp
          b.rot *= Math.exp(-10 * dt)
        } else {
          b.vx += Math.sin(t * 0.95 + i * 2.1) * 12 * dt
          b.vy += Math.cos(t * 1.15 + i * 1.7) * 12 * dt
          const sp = Math.hypot(b.vx, b.vy)
          if (sp > 60) {
            const d = Math.exp(-2.6 * dt)
            b.vx *= d
            b.vy *= d
          }
        }
        b.x += b.vx * dt
        b.y += b.vy * dt
        const px = b.w / 2 + 10
        const py = b.h / 2 + 10
        const tp = b.h / 2 + 32
        if (b.x < px) { b.x = px; b.vx = Math.abs(b.vx) * 0.8 + 8 }
        else if (b.x > bw - px) { b.x = bw - px; b.vx = -Math.abs(b.vx) * 0.8 - 8 }
        if (b.y < tp) { b.y = tp; b.vy = Math.abs(b.vy) * 0.8 + 6 }
        else if (b.y > bh - py) { b.y = bh - py; b.vy = -Math.abs(b.vy) * 0.8 - 6 }
        if (el) el.style.transform = `translate3d(${(b.x - b.w / 2).toFixed(1)}px, ${(b.y - b.h / 2).toFixed(1)}px, 0) rotate(${b.rot.toFixed(2)}deg)`
      }
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        if (canvas.width !== Math.round(bw * dpr) || canvas.height !== Math.round(bh * dpr)) {
          canvas.width = Math.round(bw * dpr)
          canvas.height = Math.round(bh * dpr)
        }
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          ctx.clearRect(0, 0, bw, bh)
          const fc = getComputedStyle(bay).getPropertyValue('--fc').trim() || '#3ba8ff'
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate(t * 0.16)
          ctx.strokeStyle = fc
          for (let k = 0; k < 24; k++) {
            const ang = (k / 24) * Math.PI * 2
            ctx.globalAlpha = k % 6 === 0 ? 0.36 : 0.16
            ctx.beginPath()
            ctx.moveTo(Math.cos(ang) * 52, Math.sin(ang) * 52)
            ctx.lineTo(Math.cos(ang) * 60, Math.sin(ang) * 60)
            ctx.stroke()
          }
          ctx.restore()
          for (const b of bodies) {
            if (!b.got) continue
            const activeBeam = Math.max(b.beam, Math.hypot(b.x - cx, b.y - cy) > 36 ? 0.55 : 0)
            if (activeBeam <= 0.02) continue
            ctx.save()
            ctx.strokeStyle = fc
            ctx.globalAlpha = activeBeam * 0.75
            ctx.lineWidth = 2
            ctx.setLineDash([6, 4])
            ctx.lineDashOffset = -t * 48
            ctx.beginPath()
            ctx.moveTo(cx, cy)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
            ctx.restore()
          }
        }
      }
    })
    return off
  }, [id, it.things, reduced])

  return (
    <div className={`tp-face tp-bring ${packed === total && total > 0 ? 'is-all-packed' : ''}`}>
      <div ref={bayRef} className={`tp-bring-bay ${reduced ? 'is-reduced' : ''}`}>
        <canvas ref={canvasRef} className="tp-bring-canvas" aria-hidden="true" />
        <div className="tp-bring-hud">
          <span className="tp-bring-badge">
            <i className="tp-bring-led" aria-hidden="true" />
            <span>{packed === total && total > 0 ? 'MAGNETIC LOCK' : 'ZERO-G TRACTOR BAY'}</span>
          </span>
          <span className="tp-numeral tp-bring-count">{packed}/{total}</span>
        </div>
        <div className="tp-bring-reticle" aria-hidden="true">
          <span className="tp-bring-ring tp-bring-ring-outer" />
          <span className="tp-bring-ring tp-bring-ring-inner" />
          <span className="tp-bring-cross-h" />
          <span className="tp-bring-cross-v" />
          {pulseSeq > 0 && !reduced ? <span key={pulseSeq} className="tp-bring-pulse" /> : null}
        </div>
        <div className="tp-bring-stage">
          {it.things.map((t, i) => (
            <button
              key={`${i}-${t.label}`}
              ref={(el) => {
                btnRefs.current[i] = el
              }}
              type="button"
              className={`tp-bring-tile ${t.got ? 'is-packed' : 'is-loose'}`}
              aria-pressed={t.got}
              onClick={() => {
                if (!t.got) setPulseSeq((s) => s + 1)
                onAct(id, { t: 'thing', i })
              }}
            >
              <i className="tp-bring-tile-dot" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// 8. FOCUS — Sand Sim Hourglass
// ============================================================
const GW = 76
const GH = 90
const NECK_Y = Math.floor(GH / 2)
function bulbHalfWidth(y: number): number {
  if (y < 4 || y > GH - 5) return 0
  const u = Math.abs(y - NECK_Y) / (NECK_Y - 4)
  return Math.max(2.2, 2.2 + Math.pow(Math.sin(Math.min(1, u * 1.12) * (Math.PI / 2)), 0.78) * 25.5)
}
function buildMask(): Uint8Array {
  const m = new Uint8Array(GW * GH)
  for (let y = 0; y < GH; y++) {
    const hw = bulbHalfWidth(y)
    if (hw <= 0) continue
    for (let x = 0; x < GW; x++) if (Math.abs(x - (GW - 1) / 2) <= hw) m[y * GW + x] = 1
  }
  return m
}
function seedGrid(mask: Uint8Array, fracLeft: number): Uint8Array {
  const grid = new Uint8Array(GW * GH)
  const up: number[] = []
  const lo: number[] = []
  for (let y = 0; y < NECK_Y; y++) for (let x = 0; x < GW; x++) if (mask[y * GW + x]) up.push(y * GW + x)
  for (let y = NECK_Y + 1; y < GH; y++) for (let x = 0; x < GW; x++) if (mask[y * GW + x]) lo.push(y * GW + x)
  const totalGrains = Math.round(Math.min(up.length, lo.length) * 0.64)
  const topTarget = Math.round(totalGrains * Math.max(0, Math.min(1, fracLeft)))
  const botTarget = totalGrains - topTarget
  for (let i = up.length - 1, placed = 0; i >= 0 && placed < topTarget; i--, placed++) grid[up[i]] = 1 + ((i * 7) % 4)
  const sortedLo = [...lo].sort((a, b) => Math.floor(b / GW) - Math.abs((b % GW) - GW / 2) * 0.42 - (Math.floor(a / GW) - Math.abs((a % GW) - GW / 2) * 0.42))
  for (let i = 0; i < botTarget && i < sortedLo.length; i++) grid[sortedLo[i]] = 1 + ((i * 5) % 4)
  return grid
}

export function FocusFace({ it, id, onAct }: { it: Extract<Item, { kind: 'focus' }>; id: string; onAct: OnAct }) {
  const reduced = useReducedMotion()
  const [tilting, setTilting] = useState(false)
  const [, setTick] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const maskRef = useRef<Uint8Array | null>(null)
  const gridRef = useRef<Uint8Array | null>(null)
  const tiltRef = useRef(0)
  const dragStartRef = useRef<number | null>(null)
  const dropAccRef = useRef(0)
  const running = it.startedAt != null
  const runningRef = useRef(running)
  runningRef.current = running

  useEffect(() => {
    if (!running) return
    const iv = window.setInterval(() => setTick((n) => n + 1), 500)
    return () => window.clearInterval(iv)
  }, [running])

  const elapsedSec = running && it.startedAt != null ? Math.max(0, (Date.now() - it.startedAt) / 1000) : 0
  const totalSec = Math.max(1, Math.round(it.minutes * 60))
  const leftSec = Math.max(0, Math.round((it.minutes - it.spent) * 60 - elapsedSec))
  const fracLeft = Math.max(0, Math.min(1, leftSec / totalSec))
  const mm = String(Math.floor(leftSec / 60)).padStart(2, '0')
  const ss = String(leftSec % 60).padStart(2, '0')

  useEffect(() => {
    const mask = buildMask()
    maskRef.current = mask
    gridRef.current = seedGrid(mask, fracLeft)
  }, [id, it.minutes])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!maskRef.current) maskRef.current = buildMask()
    if (!gridRef.current) gridRef.current = seedGrid(maskRef.current, fracLeft)
    let stepAcc = 0
    const draw = () => {
      const wrap = wrapRef.current
      const mask = maskRef.current
      const grid = gridRef.current
      if (!wrap || !mask || !grid) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const cw = Math.max(118, Math.round(wrap.clientWidth || 132))
      const ch = Math.max(140, Math.round(wrap.clientHeight || 156))
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr)
        canvas.height = Math.round(ch * dpr)
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cw, ch)
      const cs = getComputedStyle(wrap)
      const fc = cs.getPropertyValue('--fc').trim() || '#ff9f2e'
      const spec7 = cs.getPropertyValue('--spec-7').trim() || '#ffd23f'
      const ink = cs.getPropertyValue('--ink').trim() || '#12263a'
      const flash = '#ffffff'
      const cellW = cw / GW
      const cellH = ch / GH
      ctx.save()
      ctx.beginPath()
      for (let y = 4; y <= GH - 5; y++) {
        const px = ((GW - 1) / 2 - bulbHalfWidth(y)) * cellW
        const py = (y + 0.5) * cellH
        if (y === 4) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      for (let y = GH - 5; y >= 4; y--) ctx.lineTo(((GW - 1) / 2 + bulbHalfWidth(y) + 1) * cellW, (y + 0.5) * cellH)
      ctx.closePath()
      ctx.fillStyle = fc
      ctx.globalAlpha = 0.16
      ctx.fill()
      ctx.strokeStyle = ink
      ctx.globalAlpha = 0.22
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.restore()
      for (let y = 0; y < GH; y++) {
        for (let x = 0; x < GW; x++) {
          const v = grid[y * GW + x]
          if (!v) continue
          ctx.fillStyle = v === 4 ? spec7 : fc
          ctx.globalAlpha = v === 1 ? 0.96 : v === 2 ? 0.78 : v === 3 ? 0.6 : 0.85
          ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH))
        }
      }
      ctx.strokeStyle = flash
      ctx.lineCap = 'round'
      ctx.lineWidth = 2.2
      ctx.globalAlpha = 0.72
      ctx.beginPath()
      for (let y = 9; y <= 28; y++) {
        const px = ((GW - 1) / 2 - bulbHalfWidth(y) + 3.2) * cellW
        const py = y * cellH
        if (y === 9) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    if (reduced) {
      draw()
      return
    }
    const stepCA = (dt: number) => {
      const mask = maskRef.current
      const grid = gridRef.current
      if (!mask || !grid) return
      if (dragStartRef.current === null) {
        tiltRef.current *= Math.exp(-8 * dt)
        if (Math.abs(tiltRef.current) < 0.005) tiltRef.current = 0
      }
      if (frameRef.current) {
        const deg = tiltRef.current * 18
        frameRef.current.style.transform = Math.abs(deg) > 0.05 ? `rotate(${deg.toFixed(2)}deg)` : ''
      }
      if (!runningRef.current && Math.abs(tiltRef.current) < 0.02) return
      if (runningRef.current) {
        dropAccRef.current += dt * 10
        if (dropAccRef.current >= 1) {
          dropAccRef.current -= 1
          const cx = Math.floor(GW / 2)
          const above = (NECK_Y - 1) * GW + cx
          const below = (NECK_Y + 1) * GW + cx
          if (grid[above] && !grid[below]) {
            grid[below] = grid[above]
            grid[above] = 0
          }
        }
      }
      const dirBias = tiltRef.current > 0.08 ? 1 : tiltRef.current < -0.08 ? -1 : 0
      for (let y = GH - 2; y >= 4; y--) {
        if (y === NECK_Y - 1 || y === NECK_Y) continue
        const l2r = (y + Math.floor(performance.now() / 16)) % 2 === 0
        for (let xi = 0; xi < GW; xi++) {
          const x = l2r ? xi : GW - 1 - xi
          const idx = y * GW + x
          const g = grid[idx]
          if (!g) continue
          const ny = y + 1
          const straight = ny * GW + x
          if (mask[straight] && !grid[straight]) {
            grid[straight] = g
            grid[idx] = 0
            continue
          }
          const d1 = dirBias !== 0 ? dirBias : l2r ? 1 : -1
          const diag = ny * GW + (x + d1)
          if (x + d1 >= 0 && x + d1 < GW && mask[diag] && !grid[diag]) {
            grid[diag] = g
            grid[idx] = 0
          }
        }
      }
    }
    const off = onFrame((dt) => {
      stepAcc += dt
      if (stepAcc >= 1 / 48) {
        stepCA(stepAcc)
        stepAcc = 0
      }
      draw()
    })
    return off
  }, [reduced])

  return (
    <div className={`tp-face tp-focus ${running ? 'is-running' : ''}`}>
      <div
        className={`tp-focus-bay ${tilting ? 'is-tilting' : ''}`}
        title="Drag horizontally to tilt hourglass"
        onPointerDown={(e) => {
          dragStartRef.current = e.clientX
          setTilting(true)
          e.currentTarget.setPointerCapture?.(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (dragStartRef.current === null) return
          tiltRef.current = Math.max(-1, Math.min(1, (e.clientX - dragStartRef.current) / 54))
        }}
        onPointerUp={() => {
          dragStartRef.current = null
          setTilting(false)
        }}
        onPointerCancel={() => {
          dragStartRef.current = null
          setTilting(false)
        }}
      >
        <div ref={frameRef} className="tp-focus-frame">
          <span className="tp-focus-cap tp-focus-cap-top" aria-hidden="true" />
          <span className="tp-focus-rod tp-focus-rod-l" aria-hidden="true" />
          <span className="tp-focus-rod tp-focus-rod-r" aria-hidden="true" />
          <div ref={wrapRef} className="tp-focus-glass">
            <canvas ref={canvasRef} className="tp-focus-canvas" aria-hidden="true" />
          </div>
          <span className="tp-focus-cap tp-focus-cap-bot" aria-hidden="true" />
        </div>
        <span className="tp-focus-tilt-hint" aria-hidden="true">↔ DRAG TILT</span>
      </div>
      <div className="tp-focus-side">
        <span className="tp-focus-status">
          <i className="tp-focus-led" aria-hidden="true" />
          <span>{running ? 'FLOWING' : it.spent > 0 ? 'SUSPENDED' : 'READY'}</span>
        </span>
        <div className="tp-focus-readout">
          <span className="tp-numeral tp-focus-clock">{mm}:{ss}</span>
          <span className="tp-focus-sub">{Math.floor(it.spent)} / {it.minutes} MIN LOGGED</span>
        </div>
        <div className="tp-focus-bar" aria-hidden="true">
          <i className="tp-focus-bar-fill" style={{ transform: `scaleX(${Math.max(0.03, 1 - fracLeft).toFixed(3)})` }} />
        </div>
        <div className="tp-focus-keys">
          <button type="button" className="tp-focus-key tp-focus-key-start" disabled={running} onClick={() => onAct(id, { t: 'focusStart', at: Date.now() })}>
            START
          </button>
          <button type="button" className="tp-focus-key" disabled={!running} onClick={() => onAct(id, { t: 'focusPause', at: Date.now() })}>
            PAUSE
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// 9. QUEST — CNC Shear Line
// ============================================================
export function QuestFace({ it, id, onAct }: { it: Extract<Item, { kind: 'quest' }>; id: string; onAct: OnAct }) {
  const [rattleId, setRattleId] = useState<string | null>(null)
  const total = it.nodes.length
  const doneCount = it.nodes.filter((n) => n.done).length
  const allAligned = total > 0 && doneCount === total

  return (
    <div className={`tp-face tp-quest ${allAligned ? 'is-bolted' : ''}`}>
      <div className="tp-quest-hud">
        <span className="tp-quest-badge">
          <i className="tp-quest-led" aria-hidden="true" />
          <span>{allAligned ? 'RAIL BOLTED · ALIGNED' : 'CNC SHEAR LINE'}</span>
        </span>
        <span className="tp-numeral tp-quest-count">{doneCount}/{total}</span>
      </div>
      <div className="tp-quest-housing">
        <span className="tp-quest-datum" aria-hidden="true" />
        <span className="tp-quest-datum-beam" aria-hidden="true" />
        <span className="tp-quest-datum-cap tp-quest-datum-l" aria-hidden="true" />
        <span className="tp-quest-socket" aria-hidden="true" />
        <div className="tp-quest-rail">
          {it.nodes.map((n, idx) => {
            const open = unlocked(it as Quest, n.id)
            const state = n.done ? 'is-done' : open ? 'is-open' : 'is-locked'
            const dir = idx % 2 === 0 ? 'is-off-down' : 'is-off-up'
            return (
              <div key={n.id} className="tp-quest-slot">
                <span className="tp-quest-track" aria-hidden="true" />
                <button
                  type="button"
                  className={`tp-quest-col ${state} ${!open && !n.done ? dir : ''} ${rattleId === n.id ? 'is-rattle' : ''}`}
                  aria-pressed={n.done}
                  aria-disabled={!open}
                  onClick={() => {
                    if (!open) {
                      setRattleId(n.id)
                      window.setTimeout(() => setRattleId(null), 240)
                      return
                    }
                    onAct(id, { t: 'node', id: n.id })
                  }}
                >
                  <span className="tp-quest-top-row" aria-hidden="true">
                    <span className="tp-quest-idx">{String(idx + 1).padStart(2, '0')}</span>
                    <i className="tp-quest-cam-pin" />
                  </span>
                  <span className="tp-quest-notch" aria-hidden="true" />
                  <span className="tp-quest-label">{n.label}</span>
                  <span className="tp-quest-grip" aria-hidden="true"><i /><i /><i /></span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// 11. CAS — Ferrofluid Liquid Triad
// ============================================================
const STRAND_META = [
  { key: 'C' as const, color: 'var(--spec-8)', angle: -Math.PI / 2 - 0.94 },
  { key: 'A' as const, color: 'var(--spec-2)', angle: -Math.PI / 2 + 0.94 },
  { key: 'S' as const, color: 'var(--spec-6)', angle: Math.PI / 2 },
]
const VB_W = 440
const VB_H = 204
const CX = VB_W / 2
const CY = VB_H / 2 + 6
const poolRadius = (h: number) => Math.min(46, Math.max(16, 16 + Math.sqrt(Math.max(0, h)) * 6.8))
const poolOrbit = (h: number) => 64 - Math.min(1, Math.max(0, h / 18)) * 18

export function CasDish({ entries, onBump }: { entries: CasEntry[]; onBump: (id: string, delta: number) => void }) {
  const reduced = useReducedMotion()
  const filterId = useId().replace(/:/g, '')
  const dishRef = useRef<HTMLDivElement | null>(null)
  const circleRefs = useRef<(SVGCircleElement | null)[]>([])
  const satARefs = useRef<(SVGCircleElement | null)[]>([])
  const labelRefs = useRef<(HTMLDivElement | null)[]>([])
  const totals = { C: 0, A: 0, S: 0 }
  for (const e of entries) totals[e.strand] += Math.max(0, e.hours)
  const grandTotal = totals.C + totals.A + totals.S
  const fused = totals.C >= 12 && totals.A >= 12 && totals.S >= 12
  const totalsRef = useRef(totals)
  totalsRef.current = totals
  const pointerRef = useRef({ x: CX, y: CY, active: false })

  useEffect(() => {
    if (reduced) return
    const state = STRAND_META.map((m) => {
      const orb = poolOrbit(totalsRef.current[m.key])
      return { x: CX + Math.cos(m.angle) * orb, y: CY + Math.sin(m.angle) * orb, r: poolRadius(totalsRef.current[m.key]) }
    })
    return onFrame((dt, t) => {
      const ptr = pointerRef.current
      STRAND_META.forEach((m, idx) => {
        const h = totalsRef.current[m.key]
        const orb = poolOrbit(h)
        const baseX = CX + Math.cos(m.angle + Math.sin(t * 0.6 + idx * 2.1) * 0.09) * orb
        const baseY = CY + Math.sin(m.angle + Math.cos(t * 0.68 + idx * 1.7) * 0.09) * orb
        let lx = 0
        let ly = 0
        if (ptr.active) {
          const dx = ptr.x - baseX
          const dy = ptr.y - baseY
          const dist = Math.hypot(dx, dy) || 1
          const pull = Math.min(22, 480 / (dist + 20))
          lx = (dx / dist) * pull
          ly = (dy / dist) * pull
        }
        const s = state[idx]
        const k = 1 - Math.exp(-7.2 * dt)
        s.x += (baseX + lx - s.x) * k
        s.y += (baseY + ly - s.y) * k
        s.r += (poolRadius(h) - s.r) * k
        const c = circleRefs.current[idx]
        if (c) {
          c.setAttribute('cx', s.x.toFixed(1))
          c.setAttribute('cy', s.y.toFixed(1))
          c.setAttribute('r', s.r.toFixed(1))
        }
        const satA = satARefs.current[idx]
        if (satA) {
          const a1 = t * (1.25 + idx * 0.22) + idx * 2.1
          satA.setAttribute('cx', (s.x + Math.cos(a1) * s.r * 0.58 + lx * 0.35).toFixed(1))
          satA.setAttribute('cy', (s.y + Math.sin(a1) * s.r * 0.58 + ly * 0.35).toFixed(1))
          satA.setAttribute('r', Math.max(8, s.r * 0.42).toFixed(1))
        }
        const l = labelRefs.current[idx]
        if (l) {
          l.style.left = `${(s.x / VB_W) * 100}%`
          l.style.top = `${(s.y / VB_H) * 100}%`
        }
      })
    })
  }, [reduced])

  return (
    <div className="tp-cas-wrap">
      <div
        ref={dishRef}
        className={`tp-cas-dish ${fused ? 'is-fused' : ''}`}
        onPointerMove={(e) => {
          const r = dishRef.current?.getBoundingClientRect()
          if (!r) return
          pointerRef.current = { x: ((e.clientX - r.left) / Math.max(1, r.width)) * VB_W, y: ((e.clientY - r.top) / Math.max(1, r.height)) * VB_H, active: true }
        }}
        onPointerLeave={() => {
          pointerRef.current.active = false
        }}
      >
        <div className="tp-cas-hud">
          <span className="tp-cas-badge">
            <i className="tp-cas-led" aria-hidden="true" />
            <span>{fused ? 'TRIAD FUSED · BALANCED' : 'CAS FERROFLUID DISH'}</span>
          </span>
          <span className="tp-numeral tp-cas-total">{grandTotal}H</span>
        </div>
        <svg className="tp-cas-svg" viewBox={`0 0 ${VB_W} ${VB_H}`} aria-hidden="true">
          <defs>
            <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="11" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" result="goo" />
              <feBlend in="SourceGraphic" in2="goo" />
            </filter>
          </defs>
          <circle className="tp-cas-petri" cx={CX} cy={CY} r="84" />
          <circle className="tp-cas-target" cx={CX} cy={CY} r="62" />
          <circle className="tp-cas-target-inner" cx={CX} cy={CY} r="26" />
          <g filter={`url(#${filterId})`}>
            {STRAND_META.map((m, idx) => (
              <g key={m.key}>
                <circle ref={(el) => { circleRefs.current[idx] = el }} className="tp-cas-pool" cx={CX + Math.cos(m.angle) * poolOrbit(totals[m.key])} cy={CY + Math.sin(m.angle) * poolOrbit(totals[m.key])} r={poolRadius(totals[m.key])} style={{ fill: m.color }} />
                <circle ref={(el) => { satARefs.current[idx] = el }} className="tp-cas-pool" cx={CX + Math.cos(m.angle) * poolOrbit(totals[m.key])} cy={CY + Math.sin(m.angle) * poolOrbit(totals[m.key])} r={poolRadius(totals[m.key]) * 0.4} style={{ fill: m.color }} />
              </g>
            ))}
          </g>
        </svg>
        <div className="tp-cas-labels" aria-hidden="true">
          {STRAND_META.map((m, idx) => (
            <div key={m.key} ref={(el) => { labelRefs.current[idx] = el }} className="tp-cas-label" style={{ left: `${((CX + Math.cos(m.angle) * poolOrbit(totals[m.key])) / VB_W) * 100}%`, top: `${((CY + Math.sin(m.angle) * poolOrbit(totals[m.key])) / VB_H) * 100}%` }}>
              <span className="tp-cas-strand">{m.key}</span>
              <span className="tp-numeral tp-cas-hours">{totals[m.key]}H</span>
            </div>
          ))}
        </div>
      </div>
      <div className="tp-cas-keys-bar">
        {entries.map((e) => (
          <div key={e.id} className="tp-cas-mini" style={{ '--strand-c': e.strand === 'C' ? 'var(--spec-8)' : e.strand === 'A' ? 'var(--spec-2)' : 'var(--spec-6)' } as React.CSSProperties}>
            <span className="tp-cas-strand-pill">{e.strand}</span>
            <span className="tp-cas-mini-title">{e.title}</span>
            <button type="button" className="tp-cas-key tp-cas-key-plus" onClick={() => onBump(e.id, 2)}>
              +2H
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
