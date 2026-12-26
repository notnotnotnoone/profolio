/**
 * The story the flexrouter picture tells, as plain functions of time: which beat is on, what the
 * button says, which provider is failing and where the red front is. Time only advances while the
 * picture is being watched, so nothing here owns a timer.
 */

/** 0: one free provider. 1: it cuts you off. 2: flexrouter keeps backups ready. */
export type Beat = 0 | 1 | 2
export type Timeline = { beat: Beat; from: Beat; ms: number }
export type Action = 'add' | 'replay' | null
export type NameState = 'on' | 'off' | 'down'
export type Failure = {
  provider: number
  /** How red its strand is, 0..1. */
  red: number
  /** How much of the picture it still holds, 0..1. */
  share: number
  /** Its name is struck through. */
  down: boolean
}

export const COPY_BY_BEAT: ReadonlyArray<readonly [headline: string, line: string]> = [
  ['Your app runs on free AI.', 'One provider answers every request.'],
  ['Then it cuts you off.', '429 means “too many requests”. The AI in your app stops working.'],
  ['flexrouter keeps backups ready.', 'When one goes down, another answers. You still pay $0.'],
]

export const BEAT0_MS = 3000
export const ADD_AFTER_MS = 1300
export const REPLAY_AFTER_MS = 5000
export const FIRST_FAILURE_MS = 2800
/** One failure runs for this long, then the next one waits out the rest of the period. */
export const FAILURE_MS = 5200
export const FAILURE_PERIOD_MS = 7000
/** Indexes into the provider list: mistral, googleai, llm7. */
export const FAILURE_ORDER = [3, 0, 2]
/** The provider that answers everything before flexrouter: groq. */
export const SOLO_PROVIDER = 1
/** How fast the front crosses, in stage widths per second. */
const WIPE_SPEED = 1.15

export const START: Timeline = { beat: 0, from: 0, ms: 0 }

const enter = (tl: Timeline, beat: Beat): Timeline => ({ beat, from: tl.beat, ms: 0 })

export function advance(tl: Timeline, ms: number): Timeline {
  if (tl.beat === 0 && tl.ms + ms >= BEAT0_MS) return enter(tl, 1)
  return { ...tl, ms: tl.ms + ms }
}

export function action(tl: Timeline): Action {
  if (tl.beat === 1 && tl.ms >= ADD_AFTER_MS) return 'add'
  if (tl.beat === 2 && tl.ms >= REPLAY_AFTER_MS) return 'replay'
  return null
}

/** The button: "Add flexrouter" fixes it, "Replay" starts over. */
export function press(tl: Timeline): Timeline {
  const now = action(tl)
  return now === 'add' ? enter(tl, 2) : now === 'replay' ? enter(tl, 0) : tl
}

const ease = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

export function failure(tl: Timeline): Failure | null {
  if (tl.beat !== 2 || tl.ms < FIRST_FAILURE_MS) return null
  const since = tl.ms - FIRST_FAILURE_MS
  const s = (since % FAILURE_PERIOD_MS) / 1000
  if (s > FAILURE_MS / 1000) return null
  return {
    provider: FAILURE_ORDER[Math.floor(since / FAILURE_PERIOD_MS) % FAILURE_ORDER.length],
    red: s < 3.8 ? ease(s / 0.3) : 0,
    share: 1 - ease(s - 1.1) + ease((s - 4) / 1.1),
    down: s < 4,
  }
}

export function nameState(beat: Beat, provider: number, failed: number | null): NameState {
  if (beat === 2) return failed === provider ? 'down' : 'on'
  if (provider !== SOLO_PROVIDER) return 'off'
  return beat === 1 ? 'down' : 'on'
}

/**
 * The front that changes the picture from the previous beat to this one. `position` is in stage
 * widths from the stage's left edge and `end` is where it has left the picture, strands included.
 */
export function wipe(tl: Timeline, end: number): { position: number; dir: 1 | -1; kick: number } {
  const s = tl.ms / 1000
  if (tl.beat === 1) return { position: Math.max(end - 0.2, 1.12 - WIPE_SPEED * s), dir: -1, kick: Math.exp(-3.2 * s) }
  if (tl.beat === 2) return { position: Math.min(1.3, end + WIPE_SPEED * s), dir: 1, kick: 0 }
  return { position: 2, dir: 1, kick: 0 }
}
