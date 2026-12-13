import { describe, it, expect } from 'vitest'
import { deckReducer, columnWidths, INITIAL, type DeckState } from './deckState'

describe('deckState', () => {
  it('starts in boot with three equal columns', () => {
    expect(INITIAL).toEqual({ phase: 'boot', open: 1 })
    expect(columnWidths(INITIAL)).toEqual([33.333, 33.333, 33.333])
  })

  it('BOOT_DONE opens studio0 at 10/80/10', () => {
    const s = deckReducer(INITIAL, { type: 'BOOT_DONE' })
    expect(s).toEqual({ phase: 'open', open: 1 })
    expect(columnWidths(s)).toEqual([10, 80, 10])
  })

  it('widths follow the open index', () => {
    expect(columnWidths({ phase: 'open', open: 0 })).toEqual([80, 10, 10])
    expect(columnWidths({ phase: 'open', open: 2 })).toEqual([10, 10, 80])
  })

  it('OPEN during boot wins over the opening', () => {
    expect(deckReducer(INITIAL, { type: 'OPEN', index: 2 })).toEqual({ phase: 'open', open: 2 })
  })

  it('NEXT and PREV clamp at the ends', () => {
    const last: DeckState = { phase: 'open', open: 2 }
    const first: DeckState = { phase: 'open', open: 0 }
    expect(deckReducer(last, { type: 'NEXT' })).toEqual(last)
    expect(deckReducer(first, { type: 'PREV' })).toEqual(first)
    expect(deckReducer(first, { type: 'NEXT' })).toEqual({ phase: 'open', open: 1 })
    expect(deckReducer(last, { type: 'PREV' })).toEqual({ phase: 'open', open: 1 })
  })

  it('REPLAY returns to boot with studio0', () => {
    expect(deckReducer({ phase: 'open', open: 2 }, { type: 'REPLAY' })).toEqual({ phase: 'boot', open: 1 })
  })
})
