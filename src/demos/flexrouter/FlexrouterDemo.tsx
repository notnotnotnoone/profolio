import { useEffect, useMemo, useRef, useState } from 'react'
import raw from './recording.json'
import { createReplay, mixedTrafficEnd, type Replay } from './replay'
import type { Recording, RecordedEvent } from './types'
import './demo.css'

const rec = raw as Recording
/** The recording spans ~30 minutes in bursts; play it faster so the stage stays busy. */
const SPEED = 40
/** Start inside the first burst of mixed provider traffic so load is spread from the first frame. */
const START_AT_MS = 130_000
/** Loop only the mixed part: the recording's last ~21 minutes are groq-only. */
const END_AT_MS = mixedTrafficEnd(rec)
const TICK_MS = 100
const WINDOW = 40
const CELLS = 22
const FEED_LEN = 9
const TICKS_LEN = 56

const COLORS: Record<string, string> = {
  groq: '#34d399',
  googleai: '#7dd3fc',
  llm7: '#a78bfa',
  mistral: '#fbbf24',
}
const colorOf = (p: string) => COLORS[p] ?? '#a3a3a3'

type Row = { n: number; fails: number; ms: number | null }
type Line = RecordedEvent & { id: number }

export function FlexrouterDemo() {
  const replay = useRef<Replay | null>(null)
  if (!replay.current) replay.current = createReplay(rec, START_AT_MS, END_AT_MS)
  const seq = useRef(0)

  const [killed, setKilled] = useState<string[]>([])
  const [failovers, setFailovers] = useState(0)
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(rec.providers.map((p) => [p, { n: 0, fails: 0, ms: null }])),
  )
  const [recent, setRecent] = useState<string[]>([])
  const [feed, setFeed] = useState<Line[]>([])
  const [ticks, setTicks] = useState<Array<{ id: number; kind: 'ok' | 'fail' | 'rerouted' }>>([])
  const [total, setTotal] = useState(0)

  useEffect(() => {
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(now - last, 250)
      last = now
      if (document.hidden) return
      const out = replay.current!.tick(dt * SPEED)
      if (out.length === 0) return
      const lines = out.map((e) => ({ ...e, id: seq.current++ }))
      setRows((prev) => {
        const next = { ...prev }
        for (const e of out) {
          const r = { ...next[e.provider] }
          if (e.outcome === 'fail') r.fails++
          else r.n++
          r.ms = e.ms
          next[e.provider] = r
        }
        return next
      })
      setRecent((prev) =>
        [...prev, ...out.filter((e) => e.outcome !== 'fail').map((e) => e.provider)].slice(-WINDOW),
      )
      setFeed((prev) => [...lines.reverse(), ...prev].slice(0, FEED_LEN))
      setTicks((prev) => [...prev, ...lines.map((l) => ({ id: l.id, kind: l.outcome }))].slice(-TICKS_LEN))
      setTotal((n) => n + out.length)
      setFailovers(replay.current!.failovers())
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [])

  const toggle = (p: string) => {
    const isDown = killed.includes(p)
    if (isDown) replay.current!.revive(p)
    else replay.current!.kill(p)
    setKilled((k) => (isDown ? k.filter((x) => x !== p) : [...k, p]))
  }

  const share = useMemo(() => {
    const c: Record<string, number> = {}
    for (const p of recent) c[p] = (c[p] ?? 0) + 1
    return c
  }, [recent])
  const peak = Math.max(1, ...Object.values(share))

  return (
    <section className="fx" aria-label="flexrouter: break a provider">
      <header className="fx-head">
        <div>
          <p className="fx-label">
            <span className="fx-slash">//</span> flexrouter
          </p>
          <h3 className="fx-title">Break a provider.</h3>
          <p className="fx-sub">
            Replaying real recorded traffic across {rec.providers.length} providers. Hit KILL and
            watch requests fail over.
          </p>
        </div>
        <div className="fx-counter" aria-live="polite">
          <span className="fx-counter-n">
            {failovers}
          </span>
          <span className="fx-label">failovers</span>
        </div>
      </header>

      <ul className="fx-providers">
        {rec.providers.map((p) => {
          const down = killed.includes(p)
          const on = Math.round(((share[p] ?? 0) / peak) * CELLS)
          const row = rows[p]
          return (
            <li key={p} className="fx-row" data-down={down || undefined} style={{ ['--c' as string]: colorOf(p) }}>
              <span className="fx-name">
                <i className="fx-dot" />
                {p}
              </span>
              <span className="fx-bar" role="meter" aria-label={`${p} share of recent traffic`} aria-valuemin={0} aria-valuemax={CELLS} aria-valuenow={on}>
                {Array.from({ length: CELLS }, (_, i) => (
                  <i key={i} className="fx-cell" data-on={i < on || undefined} />
                ))}
              </span>
              <span className="fx-stat">
                {row.n}
                <small> served</small>
              </span>
              <span className="fx-stat fx-stat-fail" data-zero={row.fails === 0 || undefined}>
                {row.fails}
                <small> failed</small>
              </span>
              <button
                type="button"
                className="fx-kill"
                aria-pressed={down}
                aria-label={`${down ? 'Revive' : 'Kill'} ${p}`}
                onClick={() => toggle(p)}
              >
                {down ? 'REVIVE' : 'KILL'}
              </button>
            </li>
          )
        })}
      </ul>

      <div className="fx-ticks" aria-hidden="true">
        {ticks.map((t) => (
          <i key={t.id} className="fx-tick" data-kind={t.kind} />
        ))}
      </div>

      <ol className="fx-feed" aria-label="Recent requests">
        {feed.map((e) => (
          <li key={e.id} className="fx-line" data-kind={e.outcome}>
            <span className="fx-tag">
              {e.outcome === 'ok' ? 'OK' : e.outcome === 'fail' ? 'FAIL' : 'REROUTE'}
            </span>
            <span className="fx-route">
              {e.outcome === 'rerouted' ? `${e.from} → ${e.provider}` : e.provider}
            </span>
            <span className="fx-model">{e.model}</span>
            <span className="fx-ms">{e.ms}ms</span>
          </li>
        ))}
      </ol>

      <div className="fx-supported" aria-label="All supported free-tier services">
        <span className="fx-slash">//</span> free-tier presets: Groq · Cerebras · Google AI Studio · OpenRouter · Mistral · NVIDIA NIM · LLM7.io · Ollama · SambaNova · SiliconFlow
      </div>

      <footer className="fx-foot fx-label">
        <span className="fx-slash">//</span> {total} requests replayed · {SPEED}x · recorded{' '}
        {rec.recordedAt.slice(0, 10)}
      </footer>
    </section>
  )
}
