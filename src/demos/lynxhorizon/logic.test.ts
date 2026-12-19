import { describe, expect, it } from 'vitest'
import sessionRaw from './session.json'
import {
  advancePlay,
  derive,
  DONE_HOLD_MS,
  fastMultiplier,
  formatClock,
  formatTokens,
  HELD_OUT,
  HELD_OUT_LINE,
  remainingAt,
  REPORT_URL,
  reseedPlay,
  STEP_MS,
  type Prediction,
  type Session,
} from './logic'

const session = sessionRaw as unknown as Session

const lite0: Prediction = {
  eta_seconds: 56,
  eta_range: [27, 134],
  remaining_tokens: 2865,
  remaining_steps: 6,
  est_cost_usd: 0.0287,
  status: 'starting',
  reason: 'scouting prompt, no tool calls yet',
  live_tok_per_s: 70,
  live_tool_s: 2.5,
  speed_note: '~1.9x faster on fast-tier',
}

describe('recorded session data', () => {
  it('holds six real decision ticks plus a completion tick, all three modes', () => {
    expect(session.lines).toEqual([6, 12, 16, 21, 28, 29])
    expect(session.ticks).toHaveLength(7)
    expect(session.ticks.slice(0, 6).every((t) => !t.done)).toBe(true)
    expect(session.ticks[6].done).toBe(true)
    for (const t of session.ticks) expect(Object.keys(t.modes).sort()).toEqual(['flash', 'lite', 'pro'])
  })

  it('keeps the real recorded ETAs for every mode', () => {
    expect(session.ticks.slice(0, 6).map((t) => t.modes.lite.eta_seconds)).toEqual([56, 62, 65, 67, 64, 67])
    expect(session.ticks.slice(0, 6).map((t) => t.modes.flash.eta_seconds)).toEqual([24, 26, 31, 35, 33, 32])
    expect(session.ticks.slice(0, 6).map((t) => t.modes.pro.eta_seconds)).toEqual([210, 76, 98, 81, 53, 310])
  })

  it('the last lite tick matches the README headline output', () => {
    const last = session.ticks[5].modes.lite
    expect(last).toMatchObject({
      eta_seconds: 67,
      eta_range: [33, 139],
      remaining_tokens: 2088,
      remaining_steps: 6,
      status: 'fixing errors',
      live_tok_per_s: 50.2,
      live_tool_s: 4.52,
    })
  })

  it('the completion tick is zeroed for every mode', () => {
    for (const mode of ['lite', 'flash', 'pro'] as const) {
      const p = session.ticks[6].modes[mode]
      expect(p.eta_seconds).toBe(0)
      expect(p.eta_range).toEqual([0, 0])
      expect(p.remaining_tokens).toBe(0)
      expect(p.remaining_steps).toBe(0)
      expect(p.status).toBe('done')
    }
  })
})

describe('derive', () => {
  it('measured speed keeps the engine ETA, band, and live rates', () => {
    const d = derive(lite0, 'measured')
    expect(d).toMatchObject({
      done: false,
      eta: 56,
      low: 27,
      high: 134,
      tokens: 2865,
      steps: 6,
      cost: 0.0287,
      tokPerS: 70,
      toolS: 2.5,
      factor: 1,
    })
  })

  it('fast-tier multiplies tok/s using the recorded speed note and recomputes ETA', () => {
    const d = derive(lite0, 'fast')
    expect(fastMultiplier(lite0)).toBe(1.9)
    // 2865 / (70 * 1.9) + 6 * 2.5 = 21.54 + 15 = 36.54 -> 37
    expect(d.eta).toBe(37)
    expect(d.tokPerS).toBeCloseTo(133, 9)
    expect(d.toolS).toBe(2.5)
    expect(d.low).toBe(Math.round(27 * (37 / 56)))
    expect(d.high).toBe(Math.round(134 * (37 / 56)))
    expect(d.tokens).toBe(2865)
    expect(d.factor).toBe(1.9)
  })

  it('falls back to measured numbers when there is no speed note', () => {
    const noNote = { ...lite0, speed_note: undefined }
    expect(fastMultiplier(noNote)).toBe(1)
    const d = derive(noNote, 'fast')
    expect(d.eta).toBe(56)
    expect(d.low).toBe(27)
    expect(d.high).toBe(134)
  })

  it('done predictions are zeros with no rates', () => {
    const done: Prediction = {
      eta_seconds: 0,
      eta_range: [0, 0],
      remaining_tokens: 0,
      remaining_steps: 0,
      est_cost_usd: 0,
      status: 'done',
      reason: 'turn complete',
    }
    const d = derive(done, 'fast')
    expect(d).toMatchObject({ done: true, eta: 0, low: 0, high: 0, tokens: 0, steps: 0, cost: 0, tokPerS: null, toolS: null, factor: 1 })
  })
})

describe('formatting', () => {
  it('formats the clock as m:ss', () => {
    expect(formatClock(56)).toBe('0:56')
    expect(formatClock(67)).toBe('1:07')
    expect(formatClock(310)).toBe('5:10')
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(-4)).toBe('0:00')
  })

  it('formats tokens with separators', () => {
    expect(formatTokens(2865)).toBe('2,865')
    expect(formatTokens(10500)).toBe('10,500')
    expect(formatTokens(6)).toBe('6')
  })

  it('counts the remaining seconds down from the current ETA', () => {
    expect(remainingAt(56, 0)).toBe(56)
    expect(remainingAt(56, 500)).toBe(56)
    expect(remainingAt(56, 1000)).toBe(55)
    expect(remainingAt(56, 12_000)).toBe(44)
    expect(remainingAt(56, 60_000)).toBe(0)
  })

  it('states the held-out result on the 5,104-tick split and links the report', () => {
    expect(HELD_OUT).toEqual([
      { id: 'lite', tokenMae: 4027.7, etaMae: 93.1, medianEta: 23.8 },
      { id: 'flash', tokenMae: 4512.7, etaMae: 107.9, medianEta: 25.0 },
      { id: 'pro', tokenMae: 4072.6, etaMae: 96.7, medianEta: 27.4 },
    ])
    expect(HELD_OUT_LINE).toContain('5,104 held-out ticks')
    expect(HELD_OUT_LINE).toContain('lite 4,028 / flash 4,513 / pro 4,073')
    expect(HELD_OUT_LINE).toContain('didn’t beat lite')
    expect(REPORT_URL).toBe('https://github.com/notnotnotnoone/agent-eta/blob/main/docs/whitepaper.md')
  })
})

describe('auto-loop playback', () => {
  const ticks = session.ticks

  it('counts down inside a decision, then advances and resets elapsed', () => {
    expect(advancePlay({ index: 0, elapsed: 0 }, ticks, 500)).toEqual({ index: 0, elapsed: 500 })
    expect(advancePlay({ index: 0, elapsed: STEP_MS - 500 }, ticks, 250)).toEqual({ index: 0, elapsed: STEP_MS - 250 })
    expect(advancePlay({ index: 0, elapsed: STEP_MS - 250 }, ticks, 250)).toEqual({ index: 1, elapsed: 0 })
  })

  it('holds the done state, then loops back to the first decision', () => {
    const done = ticks.length - 1
    expect(advancePlay({ index: done, elapsed: DONE_HOLD_MS - 500 }, ticks, 250)).toEqual({ index: done, elapsed: DONE_HOLD_MS - 250 })
    expect(advancePlay({ index: done, elapsed: DONE_HOLD_MS - 250 }, ticks, 250)).toEqual({ index: 0, elapsed: 0 })
  })

  it('reseed restarts the countdown on the same decision, or restarts the loop if done', () => {
    expect(reseedPlay({ index: 3, elapsed: 1800 }, ticks)).toEqual({ index: 3, elapsed: 0 })
    expect(reseedPlay({ index: 6, elapsed: 1000 }, ticks)).toEqual({ index: 0, elapsed: 0 })
  })
})
