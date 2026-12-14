import { describe, it, expect } from 'vitest'
import raw from './recording.json'
import { createReplay, mixedTrafficEnd } from './replay'
import type { Recording } from './types'

const rec = raw as Recording
const last = rec.events[rec.events.length - 1].t

describe('createReplay', () => {
  it('emits every recorded event in order, then loops', () => {
    const r = createReplay(rec)
    const first = r.tick(last + 1)
    expect(first).toEqual(rec.events)
    const again = r.tick(last + 1)
    expect(again.length).toBeGreaterThan(0)
    expect(again[0]).toEqual(rec.events[0])
  })

  it('emits nothing before the first event is due', () => {
    expect(createReplay(rec).tick(10)).toEqual([])
  })

  it('never emits ok for a killed provider and reroutes each of its events', () => {
    const p = 'groq'
    const wouldBe = rec.events.filter(
      (e) => e.provider === p && (e.outcome === 'ok' || e.outcome === 'rerouted'),
    ).length
    const r = createReplay(rec)
    r.kill(p)
    const out = r.tick(last + 1)
    expect(out.some((e) => e.provider === p && e.outcome === 'ok')).toBe(false)
    expect(out.some((e) => e.provider === p && e.outcome === 'rerouted')).toBe(false)
    const rerouted = out.filter((e) => e.outcome === 'rerouted' && e.from === p)
    // recorded reroutes away from groq stay; each would-be groq event adds one more
    const recorded = rec.events.filter((e) => e.outcome === 'rerouted' && e.from === p).length
    expect(rerouted.length).toBe(recorded + wouldBe)
    for (const e of rerouted) expect(e.provider).not.toBe(p)
    expect(r.failovers()).toBe(out.filter((e) => e.outcome === 'rerouted').length)
  })

  it('pairs each synthetic reroute with a fail on the killed provider', () => {
    const r = createReplay(rec)
    r.kill('groq')
    const out = r.tick(last + 1)
    out.forEach((e, i) => {
      if (e.outcome === 'rerouted' && e.from === 'groq') {
        expect(out[i - 1].outcome).toBe('fail')
        expect(out[i - 1].provider).toBe('groq')
      }
    })
  })

  it('draws synthetic latencies from the provider own recorded events', () => {
    const r = createReplay(rec)
    r.kill('mistral')
    const out = r.tick(last + 1)
    const real = new Set(rec.events.filter((e) => e.provider === 'mistral').map((e) => e.ms))
    for (const e of out) if (e.provider === 'mistral') expect(real.has(e.ms)).toBe(true)
  })

  it('revive restores normal behavior', () => {
    const r = createReplay(rec)
    r.kill('groq')
    r.tick(last + 1)
    r.revive('groq')
    const before = r.failovers()
    const out = r.tick(last + 1)
    expect(out.some((e) => e.provider === 'groq' && e.outcome === 'ok')).toBe(true)
    // only the recording's own reroutes are counted again, no synthetic ones
    expect(r.failovers() - before).toBe(rec.events.filter((e) => e.outcome === 'rerouted').length)
  })

  it('counts every reroute, recorded or synthetic', () => {
    const r = createReplay(rec)
    r.tick(last + 1)
    expect(r.failovers()).toBe(rec.events.filter((e) => e.outcome === 'rerouted').length)
  })

  it('loops over [0, end) when given an end', () => {
    const end = 60_000
    const inWindow = rec.events.filter((e) => e.t < end)
    const r = createReplay(rec, 0, end)
    expect(r.tick(end)).toEqual(inWindow)
    // wraps straight back to the start, never reaching events past the end
    expect(r.tick(end)).toEqual(inWindow)
  })
})

describe('mixedTrafficEnd', () => {
  it('cuts the long single-provider tail off the real recording', () => {
    const end = mixedTrafficEnd(rec)
    const tail = rec.events.filter((e) => e.t >= end)
    const final = rec.events[rec.events.length - 1]
    expect(tail.length).toBeGreaterThan(0)
    for (const e of tail) expect([e.provider, e.outcome]).toEqual([final.provider, final.outcome])
    const mixed = rec.events.filter((e) => e.t < end)
    const lastMixed = mixed[mixed.length - 1]
    expect([lastMixed.provider, lastMixed.outcome]).not.toEqual([final.provider, final.outcome])
  })

  it('keeps more than one provider in every 10s of playback at the demo speed', () => {
    const SPEED = 40
    const r = createReplay(rec, 130_000, mixedTrafficEnd(rec))
    for (let s = 0; s < 120; s += 10) {
      const providers = new Set(r.tick(10_000 * SPEED).map((e) => e.provider))
      expect(providers.size, `seconds ${s}-${s + 10}`).toBeGreaterThan(1)
    }
  })
})
