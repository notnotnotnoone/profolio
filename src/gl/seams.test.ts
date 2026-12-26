import { describe, expect, it } from 'vitest'
import type { PanelIndex } from '../deck/deckState'
import type { StripFeel } from '../input/useDeckInput'
import type { Rect } from './uniforms'
import {
  SEAM_AMP_PX,
  findSeams,
  panelBites,
  seamOffset,
  seamWave,
  settled,
  stepSeams,
  touchDrive,
  type Column,
  type Seam,
} from './seams'

const H = 900
/** Abutting columns at the given pixel widths; `open` marks the opaque panel. */
function row(widths: readonly number[], open: PanelIndex | null): Column[] {
  let x = 0
  return widths.map((w, i) => {
    const rect: Rect = [x, 0, w, H]
    x += w
    return { index: i as PanelIndex, rect, open: i === open }
  })
}

/** Run frames at 60fps, moving the middle column's left seam by `dxPerFrame`. */
function run(seams: Seam[], frames: number, dxPerFrame: number, start = 100): { seams: Seam[]; x: number } {
  let x = start
  for (let f = 0; f < frames; f++) {
    x += dxPerFrame
    seams = stepSeams(seams, row([x, 900 - x, 100], 1), 1 / 60, () => 0)
  }
  return { seams, x }
}

describe('findSeams', () => {
  it('finds one seam per abutting pair and records which side is the open panel', () => {
    const s = findSeams(row([100, 800, 100], 1))
    expect(s).toEqual([
      { left: 0, right: 1, x: 100, panel: 'right' },
      { left: 1, right: 2, x: 900, panel: 'left' },
    ])
  })

  it('finds all four seams in the five-column deck and marks the panel sides', () => {
    expect(findSeams(row([70, 720, 70, 70, 70], 1))).toEqual([
      { left: 0, right: 1, x: 70, panel: 'right' },
      { left: 1, right: 2, x: 790, panel: 'left' },
      { left: 2, right: 3, x: 860, panel: 'none' },
      { left: 3, right: 4, x: 930, panel: 'none' },
    ])
  })

  it('marks a seam between two closed strips as strip-to-strip', () => {
    expect(findSeams(row([250, 250, 250, 250], null)).map((s) => s.panel)).toEqual(['none', 'none', 'none'])
  })

  it('finds no seams in the stacked phone layout', () => {
    const stacked: Column[] = [0, 1, 2, 3].map((i) => ({ index: i as PanelIndex, rect: [0, i * 300, 400, 300], open: i === 1 }))
    expect(findSeams(stacked)).toEqual([])
  })
})

describe('stepSeams', () => {
  it('stays settled (amplitude exactly 0) while nothing moves', () => {
    const { seams } = run([], 120, 0)
    expect(seams).toHaveLength(2)
    expect(settled(seams)).toBe(true)
  })

  it('swirls while a seam moves, never past full amplitude', () => {
    const { seams } = run(run([], 1, 0).seams, 12, 20)
    expect(seams[0].amp).toBeGreaterThan(0.5)
    expect(seams[0].amp).toBeLessThanOrEqual(1)
    expect(seams[1].amp).toBe(0) // the far seam did not move
  })

  it('calms back to exactly 0 within a second of the seam stopping', () => {
    const moving = run(run([], 1, 0).seams, 12, 20)
    const { seams } = run(moving.seams, 60, 0, moving.x)
    expect(settled(seams)).toBe(true)
  })

  it('a touch drive alone raises the amplitude of the seams it names', () => {
    let seams = stepSeams([], row([100, 800, 100], 1), 1 / 60, () => 0)
    for (let f = 0; f < 30; f++) seams = stepSeams(seams, row([100, 800, 100], 1), 1 / 60, (s) => (s.left === 1 ? 0.5 : 0))
    expect(seams[0].amp).toBe(0)
    expect(seams[1].amp).toBeCloseTo(0.5, 1)
  })

  it('survives a long frame gap (tab resumed) without a spike', () => {
    let seams = stepSeams([], row([100, 800, 100], 1), 1 / 60, () => 0)
    seams = stepSeams(seams, row([110, 790, 100], 1), 5, () => 0)
    expect(seams[0].amp).toBeLessThan(0.05)
  })
})

describe('a thrown seam bows', () => {
  const thrown = () => {
    let seams = stepSeams([], row([600, 400], null), 0, () => 0)
    for (let i = 1; i <= 8; i++) seams = stepSeams(seams, row([600 - i * 60, 400 + i * 60], null), 1 / 60, () => 0)
    return seams
  }
  const hold = (seams: Seam[], s: number) => {
    const seen: number[] = []
    for (let t = 0; t < s; t += 1 / 60) {
      seams = stepSeams(seams, row([120, 880], null), 1 / 60, () => 0)
      seen.push(seams[0].bend!)
    }
    return { seams, seen }
  }

  it('ahead of itself, deepest where it was struck', () => {
    const [s] = thrown()
    expect(s.bend).toBeLessThan(-20)
    const straight = { ...s, amp: 0 }
    const hit = { at: 300, length: H }
    expect(seamOffset(straight, 300, hit)).toBeCloseTo(s.bend!)
    expect(Math.abs(seamOffset(straight, 850, hit))).toBeLessThan(Math.abs(s.bend!) * 0.6)
  })

  it('sloshes through to the other side when it stops, then lies exactly straight', () => {
    const { seams, seen } = hold(thrown(), 3)
    expect(Math.max(...seen)).toBeGreaterThan(3)
    expect(settled(seams)).toBe(true)
  })
})

describe('seamWave and seamOffset', () => {
  it('the wave stays within -1..1', () => {
    for (let y = 0; y < 2000; y += 7) for (let ph = 0; ph < 30; ph += 1.3) expect(Math.abs(seamWave(y, ph))).toBeLessThanOrEqual(1)
  })

  const seam = (panel: Seam['panel'], amp: number): Seam => ({ left: 0, right: 1, x: 100, panel, amp, phase: 2.1 })

  it('is zero at rest, so the edge is a straight line', () => {
    for (let y = 0; y < H; y += 10) expect(seamOffset(seam('none', 0), y)).toBe(0)
  })

  it('between two strips it swings both ways, within the amplitude', () => {
    const offs = Array.from({ length: 90 }, (_, k) => seamOffset(seam('none', 1), k * 10))
    expect(Math.min(...offs)).toBeLessThan(0)
    expect(Math.max(...offs)).toBeGreaterThan(0)
    offs.forEach((o) => expect(Math.abs(o)).toBeLessThanOrEqual(SEAM_AMP_PX))
  })

  it('next to the panel it only ever bites into the panel (the panel cannot grow past its box)', () => {
    for (let y = 0; y < H; y += 10) {
      const intoRight = seamOffset(seam('right', 1), y)
      expect(intoRight).toBeGreaterThanOrEqual(0)
      expect(intoRight).toBeLessThanOrEqual(SEAM_AMP_PX)
      const intoLeft = seamOffset(seam('left', 1), y)
      expect(intoLeft).toBeLessThanOrEqual(0)
      expect(intoLeft).toBeGreaterThanOrEqual(-SEAM_AMP_PX)
    }
  })
})

describe('panelBites', () => {
  const cols = row([100, 800, 100], 1)
  const seams = (amp: number): Seam[] => findSeams(cols).map((s) => ({ ...s, amp, phase: 1 }))

  it('is empty when settled, so nothing is painted over the panel', () => {
    expect(panelBites(cols[1], seams(0), 1)).toEqual([])
  })

  it('bites only into the panel, within the amplitude, in whole device pixels', () => {
    for (const dpr of [1, 1.5, 2]) {
      const rects = panelBites(cols[1], seams(1), dpr)
      expect(rects.length).toBeGreaterThan(0)
      const left = rects.filter(([x]) => x < 500 * dpr)
      const right = rects.filter(([x]) => x >= 500 * dpr)
      expect(left.length).toBeGreaterThan(0)
      expect(right.length).toBeGreaterThan(0)
      left.forEach(([x, , w]) => {
        expect(x).toBe(Math.round(100 * dpr)) // starts at the seam, reaches into the panel
        expect(w).toBeLessThanOrEqual(Math.ceil(SEAM_AMP_PX * dpr))
      })
      right.forEach(([x, , w]) => {
        expect(x + w).toBe(Math.round(900 * dpr))
        expect(w).toBeLessThanOrEqual(Math.ceil(SEAM_AMP_PX * dpr))
      })
      rects.flat().forEach((v) => expect(Number.isInteger(v)).toBe(true))
      rects.forEach(([, y, , h]) => {
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y + h).toBeLessThanOrEqual(Math.round(H * dpr))
      })
    }
  })

  it('bites into a leaving panel too, which a strip can bow over', () => {
    const [s] = stepSeams([], row([400, 600], null), 0, () => 0)
    const bowed: Seam = { ...s, bend: 40 }
    const cols = row([400, 600], null)
    expect(panelBites(cols[1], [bowed], 1)).toEqual([])
    const bites = panelBites({ ...cols[1], leaving: true }, [bowed], 1)
    expect(bites.length).toBeGreaterThan(0)
    bites.forEach(([x, , w]) => expect(x >= 400 && x + w <= 440).toBe(true))
  })

  it('ignores seams between two strips', () => {
    const strips = row([333, 333, 334], null)
    const s = findSeams(strips).map((x) => ({ ...x, amp: 1, phase: 1 }))
    expect(panelBites(strips[1], s, 1)).toEqual([])
  })
})

describe('touchDrive', () => {
  const s = { left: 1, right: 2 } as Seam
  const feel = (f: Partial<StripFeel>): StripFeel => ({ strip: null, mode: 'idle', progress: 0, x: 0, y: 0, ...f })

  it('is 0 when idle or when the touched strip is not on this seam', () => {
    expect(touchDrive(feel({}), 0, s)).toBe(0)
    expect(touchDrive(feel({ strip: 0, mode: 'bog', progress: 1 }), 0, s)).toBe(0)
  })

  it('a bog stirs its seams gently, in step with how far it has sunk', () => {
    const half = touchDrive(feel({ strip: 2, mode: 'bog', progress: 0.5 }), 0, s)
    const full = touchDrive(feel({ strip: 2, mode: 'bog', progress: 1 }), 0, s)
    expect(half).toBeGreaterThan(0)
    expect(full).toBeGreaterThan(half)
    expect(full).toBeLessThan(1)
  })

  it('a splash kicks hard and dies away over its run', () => {
    expect(touchDrive(feel({ strip: 1, mode: 'splash', progress: 1 }), 0, s)).toBe(1)
    expect(touchDrive(feel({ strip: 1, mode: 'splash', progress: 1 }), 1, s)).toBe(0)
  })
})
