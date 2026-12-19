export type Mode = 'lite' | 'flash' | 'pro'
export type Speed = 'measured' | 'fast'

export type Prediction = {
  eta_seconds: number
  eta_range: [number, number]
  remaining_tokens: number
  remaining_steps: number
  est_cost_usd: number
  status: string
  reason: string
  live_tok_per_s?: number
  live_tool_s?: number
  speed_note?: string
}

export type Tick = {
  line: number
  done: boolean
  modes: Record<Mode, Prediction>
}

export type Session = {
  source: string
  lines: number[]
  ticks: Tick[]
}

export type Play = { index: number; elapsed: number }

/** How long each recorded decision stays on screen before the next line prefix is loaded. */
export const STEP_MS = 4200
/** How long the completed state rests before the sample session loops. */
export const DONE_HOLD_MS = 2200
/** Clock granularity: the countdown and bar only redraw a few times a second. */
export const UI_TICK_MS = 250

export const MODES: ReadonlyArray<{ id: Mode; name: string; note: string }> = [
  { id: 'lite', name: 'lite', note: 'XGBoost · CPU' },
  { id: 'flash', name: 'flash', note: 'RWKV-7 0.4B' },
  { id: 'pro', name: 'pro', note: 'RWKV-7 1.5B' },
]

/** Full held-out split: 5,104 examples from 111 sessions, split by session (agent-eta README). */
export const HELD_OUT = [
  { id: 'lite', tokenMae: 4027.7, etaMae: 93.1, medianEta: 23.8 },
  { id: 'flash', tokenMae: 4512.7, etaMae: 107.9, medianEta: 25.0 },
  { id: 'pro', tokenMae: 4072.6, etaMae: 96.7, medianEta: 27.4 },
] as const

export const HELD_OUT_LINE =
  '5,104 held-out ticks · token MAE: lite 4,028 / flash 4,513 / pro 4,073 — the bigger RWKV models didn’t beat lite.'

export const REPORT_URL = 'https://github.com/notnotnotnoone/agent-eta/blob/main/docs/whitepaper.md'

/** The local terminal HUD this model was built for. */
export const LYNXPACE_URL = 'https://github.com/zefa77/lynxpace'

/** The sample session's own `speed_note`, e.g. "~2.5x faster on fast-tier" -> 2.5. */
export function fastMultiplier(p: Prediction): number {
  const m = /~(\d+(?:\.\d+)?)x faster on fast-tier/.exec(p.speed_note ?? '')
  return m ? Number(m[1]) : 1
}

/**
 * Applies the runtime conversion to one recorded prediction:
 *   ETA = remaining_tokens / live_tok_per_s + remaining_steps * live_tool_s
 * Measured speed keeps the engine's own rounded ETA and band. Fast-tier multiplies
 * generation speed by the recorded factor (tool wait is unchanged) and rescales the band.
 */
export function derive(p: Prediction, speed: Speed) {
  const done = p.status === 'done'
  if (done) {
    return {
      done: true,
      eta: 0,
      low: 0,
      high: 0,
      tokens: 0,
      steps: 0,
      cost: 0,
      status: 'done',
      reason: p.reason,
      tokPerS: null as number | null,
      toolS: null as number | null,
      factor: 1,
    }
  }
  const factor = speed === 'fast' ? fastMultiplier(p) : 1
  const baseTok = p.live_tok_per_s ?? 0
  const toolS = p.live_tool_s ?? 0
  const tokPerS = baseTok > 0 ? baseTok * factor : 0
  let eta = p.eta_seconds
  let low = p.eta_range[0]
  let high = p.eta_range[1]
  if (factor !== 1) {
    eta = Math.max(0, Math.round(tokPerS > 0 ? p.remaining_tokens / tokPerS + p.remaining_steps * toolS : p.eta_seconds))
    const ratio = p.eta_seconds > 0 ? eta / p.eta_seconds : 1
    low = Math.round(p.eta_range[0] * ratio)
    high = Math.round(p.eta_range[1] * ratio)
  }
  return {
    done: false,
    eta,
    low,
    high,
    tokens: p.remaining_tokens,
    steps: p.remaining_steps,
    cost: p.est_cost_usd,
    status: p.status,
    reason: p.reason,
    tokPerS: tokPerS > 0 ? tokPerS : null,
    toolS: p.live_tool_s ?? null,
    factor,
  }
}

export function remainingAt(eta: number, elapsedMs: number): number {
  return Math.max(0, Math.ceil(eta - elapsedMs / 1000))
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function formatUsd(value: number): string {
  return `$${value.toFixed(4)}`
}

export function formatTokens(value: number): string {
  return value.toLocaleString('en-US')
}

/** One clock step of the auto-loop: count down within a decision, then advance or wrap. */
export function advancePlay(play: Play, ticks: readonly Tick[], dtMs: number): Play {
  const tick = ticks[play.index]
  const limit = tick.done ? DONE_HOLD_MS : STEP_MS
  const next = play.elapsed + dtMs
  if (next >= limit) return { index: (play.index + 1) % ticks.length, elapsed: 0 }
  return { index: play.index, elapsed: next }
}

/** Switching mode or speed re-seeds the current decision and restarts its countdown. */
export function reseedPlay(play: Play, ticks: readonly Tick[]): Play {
  return { index: ticks[play.index]?.done ? 0 : play.index, elapsed: 0 }
}
