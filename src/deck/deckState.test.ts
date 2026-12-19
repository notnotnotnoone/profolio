import { describe, it, expect } from 'vitest'
import { deckReducer, columnWidths, INITIAL, PANEL_COUNT, type DeckState } from './deckState'

describe('deckState', () => {
  it('starts in boot with four equal columns', () => {
    expect(INITIAL).toEqual({ phase: 'boot', open: 1 })
    expect(PANEL_COUNT).toBe(4)
    expect(columnWidths(INITIAL)).toEqual([25, 25, 25, 25])
  })

  it('BOOT_DONE opens studio0 at 8/76/8/8', () => {
    const s = deckReducer(INITIAL, { type: 'BOOT_DONE' })
    expect(s).toEqual({ phase: 'open', open: 1 })
    expect(columnWidths(s)).toEqual([8, 76, 8, 8])
  })

  it('widths follow the open index', () => {
    expect(columnWidths({ phase: 'open', open: 0 })).toEqual([76, 8, 8, 8])
    expect(columnWidths({ phase: 'open', open: 2 })).toEqual([8, 8, 76, 8])
    expect(columnWidths({ phase: 'open', open: 3 })).toEqual([8, 8, 8, 76])
  })

  it('every open layout adds up to 100%', () => {
    for (const open of [0, 1, 2, 3] as const) {
      expect(columnWidths({ phase: 'open', open }).reduce((a, b) => a + b, 0)).toBe(100)
    }
  })

  it('OPEN during boot wins over the opening', () => {
    expect(deckReducer(INITIAL, { type: 'OPEN', index: 2 })).toEqual({ phase: 'open', open: 2 })
  })

  it('NEXT and PREV clamp at the ends', () => {
    const last: DeckState = { phase: 'open', open: 3 }
    const first: DeckState = { phase: 'open', open: 0 }
    expect(deckReducer(last, { type: 'NEXT' })).toEqual(last)
    expect(deckReducer(first, { type: 'PREV' })).toEqual(first)
    expect(deckReducer(first, { type: 'NEXT' })).toEqual({ phase: 'open', open: 1 })
    expect(deckReducer(last, { type: 'PREV' })).toEqual({ phase: 'open', open: 2 })
  })

  it('REPLAY returns to boot with studio0', () => {
    expect(deckReducer({ phase: 'open', open: 3 }, { type: 'REPLAY' })).toEqual({ phase: 'boot', open: 1 })
  })
})
