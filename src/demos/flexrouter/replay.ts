import type { Recording, RecordedEvent } from './types'

export type Replay = {
  /** Events due in this step. Loops at the end of the recording. */
  tick(dtMs: number): RecordedEvent[]
  kill(provider: string): void
  revive(provider: string): void
  failovers(): number
}

/**
 * Where the recording's mixed traffic ends: the time of the first event in the
 * trailing run that is all one provider with one outcome (the recording ends
 * with a long groq-only stretch after the other providers ran dry). Looping
 * over [0, this) keeps the demo's traffic mixed without inventing anything.
 */
export function mixedTrafficEnd(rec: Recording): number {
  const ev = rec.events
  if (ev.length === 0) return 1
  const final = ev[ev.length - 1]
  let i = ev.length - 1
  while (i > 0 && ev[i - 1].provider === final.provider && ev[i - 1].outcome === final.outcome) i--
  return i === 0 ? final.t + 1000 : ev[i].t
}

/**
 * Replays a recording. While a provider is killed, every event that would have
 * landed on it becomes a `fail` on that provider followed by a `rerouted` event
 * on a live one. The live target is the provider with the most recorded
 * successes, and latencies come from real recorded events for the provider
 * concerned, so nothing here is invented.
 */
export function createReplay(rec: Recording, startAtMs = 0, endAtMs?: number): Replay {
  // Playback loops over [0, endAtMs) when given; latency and model pools below still use the whole recording.
  const events = endAtMs === undefined ? rec.events : rec.events.filter((e) => e.t < endAtMs)
  const loopLength = endAtMs ?? (events.length ? events[events.length - 1].t + 1000 : 1)
  const killed = new Set<string>()
  let clock = events.length ? startAtMs % loopLength : 0
  let next = events.findIndex((e) => e.t >= clock)
  if (next < 0) next = 0
  let reroutes = 0

  const latencies = new Map<string, number[]>()
  const models = new Map<string, string[]>()
  const okCount = new Map<string, number>()
  for (const p of rec.providers) {
    latencies.set(p, [])
    models.set(p, [])
    okCount.set(p, 0)
  }
  for (const e of rec.events) {
    latencies.get(e.provider)?.push(e.ms)
    if (e.outcome === 'ok') {
      okCount.set(e.provider, (okCount.get(e.provider) ?? 0) + 1)
      const m = models.get(e.provider)!
      if (!m.includes(e.model)) m.push(e.model)
    }
  }
  const draws = new Map<string, number>()
  const draw = <T>(pool: T[] | undefined, key: string, fallback: T): T => {
    if (!pool || pool.length === 0) return fallback
    const n = draws.get(key) ?? 0
    draws.set(key, n + 1)
    return pool[n % pool.length]
  }

  const target = (from: string): string | null => {
    let best: string | null = null
    for (const p of rec.providers) {
      if (p === from || killed.has(p)) continue
      if (best === null || (okCount.get(p) ?? 0) > (okCount.get(best) ?? 0)) best = p
    }
    return best
  }

  const emit = (e: RecordedEvent, out: RecordedEvent[]) => {
    const landsOnKilled = killed.has(e.provider) && e.outcome !== 'fail'
    if (!landsOnKilled) {
      out.push(e)
      if (e.outcome === 'rerouted') reroutes++
      return
    }
    out.push({
      t: e.t,
      provider: e.provider,
      model: draw(models.get(e.provider), `m:${e.provider}`, e.model),
      outcome: 'fail',
      ms: draw(latencies.get(e.provider), `l:${e.provider}`, e.ms),
    })
    const to = target(e.provider)
    if (!to) return
    out.push({
      t: e.t,
      provider: to,
      model: draw(models.get(to), `m:${to}`, e.model),
      outcome: 'rerouted',
      from: e.provider,
      ms: draw(latencies.get(to), `l:${to}`, e.ms),
    })
    reroutes++
  }

  return {
    tick(dtMs) {
      const out: RecordedEvent[] = []
      if (events.length === 0) return out
      let remaining = Math.max(0, dtMs)
      // Step segment by segment so a large dt wraps cleanly around the loop.
      while (remaining > 0) {
        const room = loopLength - clock
        const step = Math.min(remaining, room)
        clock += step
        remaining -= step
        while (next < events.length && events[next].t <= clock) emit(events[next++], out)
        if (clock >= loopLength) {
          clock = 0
          next = 0
        }
      }
      return out
    },
    kill: (p) => void killed.add(p),
    revive: (p) => void killed.delete(p),
    failovers: () => reroutes,
  }
}
