export const PANEL_COUNT = 5
export type PanelIndex = 0 | 1 | 2 | 3 | 4
export const PANEL_INDICES: readonly PanelIndex[] = Array.from({ length: PANEL_COUNT }, (_, i) => i as PanelIndex)
export type DeckState = { phase: 'boot' | 'open'; open: PanelIndex }
export type DeckAction =
  | { type: 'BOOT_DONE' }
  | { type: 'OPEN'; index: PanelIndex }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'REPLAY' }

export const INITIAL: DeckState = { phase: 'boot', open: 1 }

/** Row widths (%): each closed strip takes CLOSED_WIDTH, the open panel the rest. Boot splits evenly. */
export const CLOSED_WIDTH = 7
export const openWidth = (count: number) => 100 - (count - 1) * CLOSED_WIDTH
export const OPEN_WIDTH = openWidth(PANEL_COUNT)
export const BOOT_WIDTH = 100 / PANEL_COUNT

export const deckReducer = reducerFor(PANEL_COUNT)

/** The rules for a deck of this many panels. */
export function reducerFor(count: number) {
  return (s: DeckState, a: DeckAction): DeckState => step(s, a, count)
}

function step(s: DeckState, a: DeckAction, count: number): DeckState {
  switch (a.type) {
    case 'BOOT_DONE':
      return { phase: 'open', open: s.open }
    case 'OPEN':
      return { phase: 'open', open: a.index }
    case 'NEXT':
      return { phase: 'open', open: Math.min(count - 1, s.open + 1) as PanelIndex }
    case 'PREV':
      return { phase: 'open', open: Math.max(0, s.open - 1) as PanelIndex }
    case 'REPLAY':
      return INITIAL
  }
}

export function columnWidths(s: DeckState, count = PANEL_COUNT): number[] {
  const all = PANEL_INDICES.slice(0, count)
  if (s.phase === 'boot') return all.map(() => 100 / count)
  return all.map((i) => (i === s.open ? openWidth(count) : CLOSED_WIDTH))
}
