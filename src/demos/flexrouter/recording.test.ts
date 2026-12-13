import { describe, it, expect } from 'vitest'
import recording from './recording.json'

type Recording = {
  recordedAt: string
  providers: string[]
  events: Array<{
    t: number
    provider: string
    model: string
    outcome: 'ok' | 'fail' | 'rerouted'
    from?: string
    ms: number
  }>
}
const rec = recording as Recording

describe('flexrouter recording', () => {
  it('has enough providers and events', () => {
    expect(rec.providers.length).toBeGreaterThanOrEqual(3)
    expect(rec.events.length).toBeGreaterThanOrEqual(200)
  })
  it('contains a real failure and a reroute', () => {
    expect(rec.events.some((e) => e.outcome === 'fail')).toBe(true)
    expect(rec.events.some((e) => e.outcome === 'rerouted' && !!e.from)).toBe(true)
  })
  it('is sorted by t', () => {
    for (let i = 1; i < rec.events.length; i++) {
      expect(rec.events[i].t).toBeGreaterThanOrEqual(rec.events[i - 1].t)
    }
  })
  it('only references listed providers', () => {
    for (const e of rec.events) expect(rec.providers).toContain(e.provider)
  })
})
