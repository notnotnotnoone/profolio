import { useEffect, useState } from 'react'
import raw from './session.json'
import {
  advancePlay,
  derive,
  formatClock,
  formatTokens,
  formatUsd,
  HELD_OUT_LINE,
  MODES,
  remainingAt,
  REPORT_URL,
  reseedPlay,
  UI_TICK_MS,
  type Mode,
  type Play,
  type Prediction,
  type Session,
  type Speed,
} from './logic'
import './demo.css'

const SESSION = raw as unknown as Session

function statusKind(status: string, done: boolean): string {
  if (done) return 'done'
  if (status === 'fixing errors') return 'fixing'
  if (status === 'starting') return 'starting'
  return 'working'
}

export function LynxhorizonDemo() {
  const [mode, setMode] = useState<Mode>('lite')
  const [speed, setSpeed] = useState<Speed>('measured')
  const [play, setPlay] = useState<Play>({ index: 0, elapsed: 0 })

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return
      setPlay((p) => advancePlay(p, SESSION.ticks, UI_TICK_MS))
    }, UI_TICK_MS)
    return () => window.clearInterval(id)
  }, [])

  const tick = SESSION.ticks[play.index]
  const pred = tick.modes[mode] as Prediction
  const d = derive(pred, speed)
  const kind = statusKind(d.status, d.done)
  const remaining = d.done ? 0 : remainingAt(d.eta, play.elapsed)
  const barPct = d.done || d.eta <= 0 ? 0 : Math.min(100, Math.max(0, (remaining / d.eta) * 100))
  const stepNo = Math.min(play.index + 1, SESSION.lines.length)

  const pickMode = (next: Mode) => {
    setMode(next)
    setPlay((p) => reseedPlay(p, SESSION.ticks))
  }
  const pickSpeed = (next: Speed) => {
    setSpeed(next)
    setPlay((p) => reseedPlay(p, SESSION.ticks))
  }

  return (
    <section className="lx" aria-label="lynxhorizon-1: live ETA for a recorded session">
      <div className="lx-inner">
        <header className="lx-head">
          <p className="lx-kicker">Figure 1 — live estimate on a recorded session</p>
          <h3 className="lx-title">{d.done ? 'Turn complete.' : 'How much longer?'}</h3>
        </header>

        <div className="lx-controls">
          <div className="lx-modes" role="group" aria-label="Model mode">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className="lx-mode"
                aria-pressed={mode === m.id}
                onClick={() => pickMode(m.id)}
              >
                <span className="lx-mode-name">{m.name}</span>
                <span className="lx-mode-note">{m.note}</span>
              </button>
            ))}
          </div>
          <div className="lx-speed" role="group" aria-label="Speed preset">
            <button type="button" aria-pressed={speed === 'measured'} onClick={() => pickSpeed('measured')}>
              measured
            </button>
            <button type="button" aria-pressed={speed === 'fast'} onClick={() => pickSpeed('fast')} disabled={d.done}>
              fast-tier
            </button>
          </div>
        </div>

        <div className="lx-board" data-status={kind}>
          <div className="lx-clock">
            <span className="lx-label">ETA remaining</span>
            <output className="lx-clock-value" aria-label="Estimated time remaining">
              {formatClock(remaining)}
            </output>
            <span className="lx-band">
              band {d.low}–{d.high}s
            </span>
            <div className="lx-bar" aria-hidden="true">
              <i style={{ width: `${barPct}%` }} />
            </div>
          </div>

          <div className="lx-now">
            <div className="lx-now-head">
              <span className="lx-status">{d.done ? 'done' : d.status}</span>
              <span className="lx-step">{d.done ? 'session complete' : `decision ${stepNo}/${SESSION.lines.length}`}</span>
            </div>
            <p className="lx-reason">{d.reason}</p>
            <dl className="lx-stats">
              <div>
                <dt>tokens</dt>
                <dd>{formatTokens(d.tokens)}</dd>
              </div>
              <div>
                <dt>steps</dt>
                <dd>{d.steps}</dd>
              </div>
              <div>
                <dt>cost</dt>
                <dd>{formatUsd(d.cost)}</dd>
              </div>
              <div>
                <dt>tok/s</dt>
                <dd>{d.tokPerS === null ? '—' : d.tokPerS.toFixed(1)}</dd>
              </div>
              <div>
                <dt>s/tool</dt>
                <dd>{d.toolS === null ? '—' : d.toolS.toFixed(2)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="lx-calc" data-done={d.done ? 'true' : undefined}>
          {d.done ? (
            <p className="lx-calc-done">No work remaining — the countdown stops at zero.</p>
          ) : (
            <>
              <p className="lx-calc-cap">
                {speed === 'fast' && d.factor > 1
                  ? `eta math · fast-tier tok/s × ${d.factor} (${pred.speed_note ?? 'faster generation'}) · tool wait unchanged`
                  : 'eta math · measured live speed'}
              </p>
              <p className="lx-eq" aria-label="ETA calculation">
                <span className="lx-eq-part">
                  <b>{formatTokens(d.tokens)}</b> tokens
                </span>
                <span className="lx-eq-op">{' ÷ '}</span>
                <span className="lx-eq-part">
                  <b>{d.tokPerS === null ? '—' : d.tokPerS.toFixed(1)}</b> tok/s
                </span>
                <span className="lx-eq-op">{` + `}</span>
                <span className="lx-eq-part">
                  <b>{d.steps}</b> steps × <b>{d.toolS === null ? '—' : d.toolS.toFixed(2)}</b> s
                </span>
                <span className="lx-eq-op">{` = `}</span>
                <span className="lx-eq-part lx-eq-out">
                  <b>{d.eta}</b> s
                </span>
              </p>
            </>
          )}
        </div>

        <footer className="lx-foot">
          <p className="lx-heldout">{HELD_OUT_LINE}</p>
          <a className="lx-report" href={REPORT_URL} target="_blank" rel="noreferrer">
            Technical report ↗
          </a>
        </footer>
      </div>
    </section>
  )
}
