import { describe, expect, it } from 'vitest'
import { columnHeight, computeText, LYNX_SCALE, lumpRadius, missText, MODELS } from './scale'
import { newScene, pose, stepScene } from './scene'
import { AUTO_S, pick, START, tick, touch } from './tabs'
import { EXAMPLE, FAILED, formatEta, LOOP_S, trip } from './timeline'

describe('scale', () => {
  it('a lump holds as much volume as its compute, in units of the unit sphere', () => {
    for (const m of MODELS) expect(lumpRadius(m.compute) ** 3).toBeCloseTo(m.compute, 6)
  })

  it('the lynx is scaled to hold one unit', () => {
    expect(LYNX_SCALE).toBeGreaterThan(1)
    expect(LYNX_SCALE).toBeLessThan(1.15)
    expect(MODELS[0].compute).toBe(1)
  })

  it('column height is the miss itself, so it starts from zero', () => {
    expect(columnHeight(0)).toBe(0)
    expect(MODELS.map((m) => columnHeight(m.miss))).toEqual([23.0, 27.1, 22.7, 27.3])
  })

  it('writes the numbers as the panel shows them', () => {
    expect(MODELS.map((m) => computeText(m.compute))).toEqual(['1×', '1,359×', '4,274×', '28,930×'])
    expect(MODELS.map((m) => missText(m.miss))).toEqual(['23.0s', '27.1s', '22.7s', '27.3s'])
  })
})

describe('the example countdown', () => {
  it('counts down, gains 24s when the tests fail and slides back, then finishes', () => {
    expect(trip(0)).toEqual({ progress: 0, eta: 165, note: EXAMPLE })
    expect(trip(5.499).eta).toBeCloseTo(90, 0)
    const before = trip(5.499)
    const after = trip(6.3)
    expect(after.eta).toBeCloseTo(114)
    expect(after.progress).toBeLessThan(before.progress)
    expect(trip(6).note).toBe(FAILED)
    expect(trip(8.59).note).toBe(FAILED)
    expect(trip(9).note).toBe(EXAMPLE)
    expect(trip(14)).toEqual({ progress: 1, eta: 0, note: EXAMPLE })
  })

  it('loops, returning to the start without a jump', () => {
    expect(trip(LOOP_S - 1e-6).progress).toBeCloseTo(0, 3)
    expect(trip(LOOP_S + 2)).toEqual(trip(2))
  })

  it('formats the time left', () => {
    expect([formatEta(165), formatEta(60), formatEta(59.4), formatEta(0.4)]).toEqual(['2m 45s', '1m 00s', '59s', 'Done'])
  })
})

describe('tabs', () => {
  it('moves from the first tab to the second once, after 4.5s', () => {
    const almost = tick(START, AUTO_S)
    expect(almost.mode).toBe(0)
    const moved = tick(almost, 0.01)
    expect(moved.mode).toBe(1)
    expect(tick(moved, 100)).toBe(moved)
  })

  it('stays where the visitor is once they have interacted', () => {
    expect(tick(touch(START), 100).mode).toBe(0)
    const back = pick(pick(START, 2), 0)
    expect(tick(back, 100).mode).toBe(0)
  })
})

describe('scene', () => {
  const view = { width: 1040, height: 700, stageX: 364, stacked: false }
  const settle = (mode: 0 | 1 | 2 | 3, seconds = 12) => {
    const s = newScene()
    for (let t = 0; t < seconds; t += 1 / 60) stepScene(s, mode, 1 / 60, () => 1)
    return s
  }

  it('comes to rest, so the picture can stop being drawn', () => {
    for (const mode of [0, 1, 2] as const) {
      const s = settle(mode)
      s.nextBlink = 2
      expect(stepScene(s, mode, 1 / 60)).toBeLessThan(0.004)
    }
  })

  it('never rests while the countdown runs', () => {
    expect(stepScene(settle(3), 3, 1 / 60)).toBeGreaterThan(0.004)
  })

  it('shows three lumps to scale on the second tab, and four columns to scale on the third', () => {
    const lumps = pose(settle(1), view)
    ;[1, 2, 3].forEach((i) => expect(lumps.uniforms.shape[i * 4] ** 3).toBeCloseTo(MODELS[i].compute, -1))
    expect(lumps.labels.map((l) => l.value)).toEqual(['1×', '1,359×', '4,274×', '28,930×'])
    const columns = pose(settle(2), view)
    MODELS.forEach((m, i) => expect(columns.uniforms.shape[i * 4 + 1] * 2).toBeCloseTo(m.miss, 1))
    expect(columns.labels.every((l) => l.column && l.opacity > 0.99)).toBe(true)
  })

  it('keeps every visible label inside the stage', () => {
    for (const mode of [1, 2] as const)
      for (const l of pose(settle(mode), view).labels) {
        expect(l.x).toBeGreaterThan(0)
        expect(l.x).toBeLessThan(view.width - view.stageX)
        expect(l.y).toBeGreaterThan(0)
        expect(l.y).toBeLessThan(view.height)
      }
  })
})
