// Ported Dynamic Island Voice Pill from STUDIO/0 (Pill.tsx + pill.css + Key.tsx):
// frosted plastic body, animated spectrum rainbow rim, blinking orange LED, Doto status + timer,
// live spectrum ASCII mound canvas + flying grain particles, and chunky hardware Key trigger.
import { useEffect, useRef, type CSSProperties, type FormEvent } from 'react'
import { onFrame } from './instruments/runtime'

const TIER_FAINT = ".,:;~-=+'"
const TIER_LOW = '()/|1?ijltfrxvnuczj'
const TIER_MID = 'JUYXCLQ0Zmwqpdbkhao'
const TIER_HIGH = '*#%&8$BMW@'
const pickChar = (v: number) => {
  const t = v < 0.12 ? TIER_FAINT : v < 0.38 ? TIER_LOW : v < 0.62 ? TIER_MID : TIER_HIGH
  return t[(Math.random() * t.length) | 0]
}
const hn = (a: number, b: number, c: number) => {
  const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453
  return s - Math.floor(s)
}
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

const SPECTRUM_RGB: [number, number, number][] = [
  [46, 123, 255],
  [59, 168, 255],
  [31, 209, 232],
  [24, 201, 168],
  [62, 212, 107],
  [155, 226, 60],
  [255, 210, 63],
  [255, 159, 46],
]
const INK_RGB: [number, number, number] = [18, 38, 58]
const LUT: [number, number, number][] = Array.from({ length: 64 }, (_, i) => {
  const f = (i / 63) * (SPECTRUM_RGB.length - 1)
  const k = Math.min(SPECTRUM_RGB.length - 2, Math.floor(f))
  const u = f - k
  return SPECTRUM_RGB[k].map((v, j) => v + (SPECTRUM_RGB[k + 1][j] - v) * u) as [number, number, number]
})
const colAt = (fx: number, dark: number) => {
  const c = LUT[Math.max(0, Math.min(63, Math.round(fx * 63)))]
  return `rgb(${Math.round(c[0] + (INK_RGB[0] - c[0]) * dark)},${Math.round(c[1] + (INK_RGB[1] - c[1]) * dark)},${Math.round(c[2] + (INK_RGB[2] - c[2]) * dark)})`
}

type VoicePillProps = {
  text: string
  setText: (v: string) => void
  onSubmit: (e: FormEvent) => void
  busy: boolean
  listening: boolean
  hasSpeech: boolean
  onToggleMic: () => void
  status: string
  reduced: boolean
}

export function VoicePill({
  text,
  setText,
  onSubmit,
  busy,
  listening,
  hasSpeech,
  onToggleMic,
  status,
  reduced,
}: VoicePillProps) {
  const pillRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const moundRef = useRef<HTMLDivElement>(null)
  const minRef = useRef<HTMLSpanElement>(null)
  const secRef = useRef<HTMLSpanElement>(null)
  const energyRef = useRef(0.35)
  const t0Ref = useRef<number | null>(null)
  const micRef = useRef<{ st: MediaStream; ac: AudioContext; an: AudioAnalyser; buf: Float32Array<ArrayBuffer> } | null>(null)

  type AudioAnalyser = AnalyserNode

  useEffect(() => {
    if (listening) {
      t0Ref.current = performance.now()
      energyRef.current = 0.9
      let cancelled = false
      if (navigator.mediaDevices?.getUserMedia) {
        navigator.mediaDevices
          .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
          .then((st) => {
            if (cancelled) {
              st.getTracks().forEach((tr) => tr.stop())
              return
            }
            const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
            const ac = new AC()
            const an = ac.createAnalyser()
            an.fftSize = 512
            ac.createMediaStreamSource(st).connect(an)
            micRef.current = { st, ac, an, buf: new Float32Array(new ArrayBuffer(512 * 4)) }
          })
          .catch(() => {})
      }
      return () => {
        cancelled = true
        if (micRef.current) {
          micRef.current.st.getTracks().forEach((tr) => tr.stop())
          micRef.current.ac.close().catch(() => {})
          micRef.current = null
        }
      }
    }
    t0Ref.current = null
    if (minRef.current) minRef.current.textContent = '0'
    if (secRef.current) secRef.current.textContent = '00'
  }, [listening])

  useEffect(() => {
    if (busy || text) energyRef.current = Math.min(1, energyRef.current + 0.45)
  }, [busy, text])

  useEffect(() => {
    const pill = pillRef.current
    const cv = canvasRef.current
    const mound = moundRef.current
    if (!pill || !cv || !mound) return
    const ctx = cv.getContext('2d')
    if (!ctx) return

    let w = 0
    let h = 0
    let mTop = 0
    let mH = 0
    let dpr = 1
    const chars: string[] = []
    let clock = 0
    let env = 0.34

    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = pill.clientWidth || 440
      h = pill.clientHeight || 124
      cv.width = Math.max(1, Math.round(w * dpr))
      cv.height = Math.max(1, Math.round(h * dpr))
      mTop = mound.offsetTop || 26
      mH = mound.offsetHeight || 42
    }
    size()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(size)
    ro?.observe(pill)

    const centreX = (t: number) => w * (0.48 + 0.035 * Math.sin(t * 0.9) + 0.02 * Math.sin(t * 2.3 + 1))
    const shapeAt = (x: number, t: number, c: number) => {
      const dx = Math.abs(x - c) / (w * 0.32)
      const tri = dx < 1 ? (1 - dx) ** 1.15 : 0
      const gau = Math.exp(-(((x - c) / (w * 0.14)) ** 2))
      const sec = 0.3 * Math.exp(-(((x - c - w * 0.1 * Math.sin(t * 1.3 + 1)) / (w * 0.06)) ** 2))
      const third = 0.22 * Math.max(0, Math.sin(t * 1.9)) * Math.exp(-(((x - c + w * 0.14 * Math.sin(t * 0.7 + 2)) / (w * 0.05)) ** 2))
      const loud = 0.72 + 0.2 * (0.5 + 0.5 * Math.sin(t * 8.3)) * (0.5 + 0.5 * Math.sin(t * 2.9 + 1)) + 0.08 * Math.sin(t * 11.3 + x * 0.035)
      return ((0.6 * tri + 0.4 * gau + sec + third) / 1.05) * loud
    }

    const drawMound = (t: number) => {
      if (!w || !h || !mH) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const CW = 5.4
      const RH = 6.2
      const base = mTop + mH
      const cols = Math.floor((w - 28) / CW)
      const rows = Math.max(1, Math.floor(mH / RH))
      const x0 = (w - cols * CW) / 2
      if (chars.length !== cols * rows) {
        chars.length = 0
        for (let k = 0; k < cols * rows; k++) chars.push('')
      }
      ctx.font = '700 8.5px "JetBrains Mono", ui-monospace, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const c = centreX(t)
      for (let ci = 0; ci < cols; ci++) {
        const x = x0 + (ci + 0.5) * CW
        const hp = env * mH * 1.45 * shapeAt(x, t, c)
        const core = Math.exp(-(((x - c) / (w * 0.18)) ** 2))
        const floor = env * Math.exp(-(((x - c) / (w * 0.34)) ** 8))
        ctx.fillStyle = colAt(x / w, 0.38 * core)
        for (let r = 0; r < rows; r++) {
          const yc = r * RH + RH / 2
          const d = hp - yc
          let lv = d > 0 ? clamp01(d / (24 * Math.max(0.45, env)) + 0.25 + 0.25 * core) : -1
          if (r === 0 && floor > 0.2) lv = Math.max(lv, 0.15 + 0.3 * floor)
          let a: number
          const idx = ci * rows + r
          if (lv < 0) {
            if (d < -10 || Math.abs(x - c) > w * 0.34) continue
            if (hn(ci, r, Math.floor(t * 9)) > 0.09 * env) continue
            lv = 0.05
            a = 0.28 * env
          } else {
            const n = hn(ci, r, Math.floor(t * 12))
            if (r > 0 && n < 0.12 * (1 - lv)) continue
            lv = clamp01(lv * (0.75 + 0.4 * n))
            a = Math.min(1, (0.4 + 0.75 * lv) * (0.7 + 0.4 * core)) * Math.min(1, env * 3)
          }
          if (!chars[idx] || (!reduced && Math.random() < 0.28)) chars[idx] = pickChar(lv)
          ctx.globalAlpha = a
          ctx.fillText(chars[idx], x, base - yc)
        }
      }
      ctx.globalAlpha = 1
    }

    if (reduced) {
      drawMound(0)
      return () => ro?.disconnect()
    }

    const off = onFrame((dt) => {
      clock += dt
      if (t0Ref.current != null && minRef.current && secRef.current) {
        const s = Math.floor((performance.now() - t0Ref.current) / 1000)
        minRef.current.textContent = String(Math.floor(s / 60))
        secRef.current.textContent = String(s % 60).padStart(2, '0')
      }
      if (micRef.current) {
        micRef.current.an.getFloatTimeDomainData(micRef.current.buf)
        let sum = 0
        for (let i = 0; i < micRef.current.buf.length; i++) sum += micRef.current.buf[i] * micRef.current.buf[i]
        const lv = clamp01((Math.sqrt(sum / micRef.current.buf.length) - 0.012) * 10)
        energyRef.current = Math.max(energyRef.current, lv)
      }
      energyRef.current = Math.max(0.28, energyRef.current - dt * 0.75)
      const targetEnv = listening ? 0.56 + 0.44 * energyRef.current : busy ? 0.65 : 0.34 + 0.25 * (energyRef.current - 0.28)
      env += (targetEnv - env) * Math.min(1, dt * 6)
      pill.style.setProperty('--vp-lv', env.toFixed(2))
      drawMound(clock)
    })

    return () => {
      off()
      ro?.disconnect()
    }
  }, [busy, listening, reduced])

  const labelText = listening ? 'LISTENING' : busy ? 'SORTING' : hasSpeech ? 'VOICE PILL · TAP MIC' : 'VOICE PILL'

  return (
    <div
      ref={pillRef}
      className={`vp${listening ? ' is-live' : ''}${busy ? ' is-busy' : ''}`}
      style={{ '--vp-lv': '0.38' } as CSSProperties}
    >
      <canvas className="vp-canvas" ref={canvasRef} aria-hidden="true" />
      <div className="vp-head">
        <i className="vp-led" aria-hidden="true" />
        <span className="vp-label">{labelText}</span>
        <span className="vp-status-inline">{status}</span>
        <span className="vp-timer" aria-hidden={!listening}>
          <span ref={minRef}>0</span>
          <span className="vp-colon">:</span>
          <span ref={secRef}>00</span>
        </span>
      </div>

      <div className="vp-mound" ref={moundRef} aria-hidden="true" />

      <form className="vp-input-row" onSubmit={onSubmit}>
        <input
          className="vp-input"
          aria-label="Note"
          placeholder={hasSpeech ? 'Tap the mic to speak, or type a note…' : 'Type a schoolwork note and press Enter…'}
          value={text}
          maxLength={80}
          autoComplete="off"
          onChange={(e) => {
            energyRef.current = 0.9
            setText(e.target.value)
          }}
        />
        {hasSpeech && (
          <>
            <span id="s0-mic-note" className="s0-sr-only">
              Voice uses your browser's speech service
            </span>
            <button
              type="button"
              data-key=""
              className={`s0-hw-btn compact has-icon vp-mic-btn${listening ? ' is-active' : ''}`}
              aria-label={listening ? 'Stop voice input' : 'Speak a note (voice)'}
              aria-describedby="s0-mic-note"
              title="Voice uses your browser's speech service"
              aria-pressed={listening}
              disabled={busy}
              onClick={onToggleMic}
            >
              <span className="k">
                {listening ? (
                  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                    <rect x="3" y="3" width="10" height="10" rx="1.5" fill="currentColor" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
                    <rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor" />
                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                )}
              </span>
            </button>
          </>
        )}
        <button type="submit" data-key="" className="s0-hw-btn vp-sort-btn" disabled={busy || !text.trim()}>
          SORT
          <span className="k" aria-hidden="true" />
        </button>
      </form>
    </div>
  )
}
