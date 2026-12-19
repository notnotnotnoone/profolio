import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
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
import { CHARTS } from './benchmarks'
import { BenchGallery } from './BenchGallery'
import './demo.css'

const SESSION = raw as unknown as Session

type View = 'live' | 'bench'

const VIEWS: ReadonlyArray<{ id: View; no: string; name: string; badge?: string }> = [
  { id: 'live', no: '01', name: 'live eta' },
  { id: 'bench', no: '02', name: 'benchmarks', badge: `${CHARTS.length} charts` },
]

function statusKind(status: string, done: boolean): string {
  if (done) return 'done'
  if (status === 'fixing errors') return 'fixing'
  if (status === 'starting') return 'starting'
  return 'working'
}

export function LynxhorizonDemo() {
  const [view, setView] = useState<View>('live')
  const [chartIndex, setChartIndex] = useState(0)
  const [mode, setMode] = useState<Mode>('lite')
  const [speed, setSpeed] = useState<Speed>('measured')
  const [play, setPlay] = useState<Play>({ index: 0, elapsed: 0 })
  const viewRefs = useRef<Array<HTMLButtonElement | null>>([])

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

  const activeChart = CHARTS[chartIndex]

  const pickMode = (next: Mode) => {
    setMode(next)
    setPlay((p) => reseedPlay(p, SESSION.ticks))
  }
  const pickSpeed = (next: Speed) => {
    setSpeed(next)
    setPlay((p) => reseedPlay(p, SESSION.ticks))
  }

  const onViewKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    e.stopPropagation()
    const current = VIEWS.findIndex((v) => v.id === view)
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? VIEWS.length - 1 : (current + (e.key === 'ArrowRight' ? 1 : -1) + VIEWS.length) % VIEWS.length
    setView(VIEWS[next].id)
    viewRefs.current[next]?.focus()
  }

  return (
    <section className="lx" aria-label="lynxhorizon-1: live ETA and benchmarks">
      <div className="lx-inner">
        <header className="lx-head">
          <div className="lx-head-text">
            <p className="lx-kicker">
              {view === 'live' ? 'Figure 1 — live estimate' : 'Figure 2 — benchmarks behind the estimate'}
            </p>
            <h3 className={view === 'live' ? 'lx-title' : 'lx-title lx-title--chart'}>
              {view === 'live' ? (d.done ? 'Turn complete.' : 'How much longer?') : activeChart.title}
            </h3>
          </div>
          <div className="lx-views" role="tablist" aria-label="Demo view" onKeyDown={onViewKey}>
            {VIEWS.map((v, i) => (
              <button
                key={v.id}
                id={`lx-view-tab-${v.id}`}
                ref={(el) => {
                  viewRefs.current[i] = el
                }}
                type="button"
                role="tab"
                className="lx-view-tab"
                aria-selected={view === v.id}
                aria-controls="lx-view-panel"
                tabIndex={view === v.id ? 0 : -1}
                onClick={() => setView(v.id)}
              >
                <span className="lx-view-tab-no" aria-hidden="true">
                  {v.no}
                </span>
                <span>{v.name}</span>
                {v.badge ? <span className="lx-view-tab-badge">{v.badge}</span> : null}
              </button>
            ))}
          </div>
        </header>

        <div
          id="lx-view-panel"
          className="lx-view"
          role="tabpanel"
          aria-labelledby={`lx-view-tab-${view}`}
        >
          {view === 'live' ? (
            <>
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
            </>
          ) : (
            <BenchGallery index={chartIndex} onChange={setChartIndex} />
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
