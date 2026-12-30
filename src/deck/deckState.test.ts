import { describe, it, expect } from 'vitest'
import { deckReducer, columnWidths, INITIAL, PANEL_COUNT, type DeckState } from './deckState'

describe('deckState', () => {
  it('starts in boot with five equal columns', () => {
    expect(INITIAL).toEqual({ phase: 'boot', open: 2 })
    expect(PANEL_COUNT).toBe(5)
    expect(columnWidths(INITIAL)).toEqual([20, 20, 20, 20, 20])
  })

  it('BOOT_DONE opens the Token Suite at 7/7/72/7/7', () => {
    const s = deckReducer(INITIAL, { type: 'BOOT_DONE' })
    expect(s).toEqual({ phase: 'open', open: 2 })
    expect(columnWidths(s)).toEqual([7, 7, 72, 7, 7])
  })

  it('widths follow the open index', () => {
    expect(columnWidths({ phase: 'open', open: 0 })).toEqual([72, 7, 7, 7, 7])
    expect(columnWidths({ phase: 'open', open: 2 })).toEqual([7, 7, 72, 7, 7])
    expect(columnWidths({ phase: 'open', open: 4 })).toEqual([7, 7, 7, 7, 72])
  })

  it('every open layout adds up to 100%', () => {
    for (const open of [0, 1, 2, 3, 4] as const) {
      expect(columnWidths({ phase: 'open', open }).reduce((a, b) => a + b, 0)).toBe(100)
    }
  })

  it('OPEN during boot wins over the opening', () => {
    expect(deckReducer(INITIAL, { type: 'OPEN', index: 4 })).toEqual({ phase: 'open', open: 4 })
  })

  it('NEXT and PREV clamp at the ends', () => {
    const last: DeckState = { phase: 'open', open: 4 }
    const first: DeckState = { phase: 'open', open: 0 }
    expect(deckReducer(last, { type: 'NEXT' })).toEqual(last)
    expect(deckReducer(first, { type: 'PREV' })).toEqual(first)
    expect(deckReducer(first, { type: 'NEXT' })).toEqual({ phase: 'open', open: 1 })
    expect(deckReducer(last, { type: 'PREV' })).toEqual({ phase: 'open', open: 3 })
  })

  it('REPLAY returns to boot with the Token Suite', () => {
    expect(deckReducer({ phase: 'open', open: 3 }, { type: 'REPLAY' })).toEqual({ phase: 'boot', open: 2 })
  })
})
