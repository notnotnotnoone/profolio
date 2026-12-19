export const PANEL_COUNT = 4
export type PanelIndex = 0 | 1 | 2 | 3
export const PANEL_INDICES: readonly PanelIndex[] = [0, 1, 2, 3]
export type DeckState = { phase: 'boot' | 'open'; open: PanelIndex }
export type DeckAction =
  | { type: 'BOOT_DONE' }
  | { type: 'OPEN'; index: PanelIndex }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'REPLAY' }

export const INITIAL: DeckState = { phase: 'boot', open: 1 }

/** Row widths: the open panel takes 76%, each closed strip 8%. Boot splits evenly. */
export const OPEN_WIDTH = 76
export const CLOSED_WIDTH = 8
export const BOOT_WIDTH = 100 / PANEL_COUNT

export function deckReducer(s: DeckState, a: DeckAction): DeckState {
  switch (a.type) {
    case 'BOOT_DONE':
      return { phase: 'open', open: s.open }
    case 'OPEN':
      return { phase: 'open', open: a.index }
    case 'NEXT':
      return { phase: 'open', open: Math.min(PANEL_COUNT - 1, s.open + 1) as PanelIndex }
    case 'PREV':
      return { phase: 'open', open: Math.max(0, s.open - 1) as PanelIndex }
    case 'REPLAY':
      return INITIAL
  }
}

export function columnWidths(s: DeckState): number[] {
  if (s.phase === 'boot') return PANEL_INDICES.map(() => BOOT_WIDTH)
  return PANEL_INDICES.map((i) => (i === s.open ? OPEN_WIDTH : CLOSED_WIDTH))
}
