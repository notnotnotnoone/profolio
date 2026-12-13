export type PanelIndex = 0 | 1 | 2
export type DeckState = { phase: 'boot' | 'open'; open: PanelIndex }
export type DeckAction =
  | { type: 'BOOT_DONE' }
  | { type: 'OPEN'; index: PanelIndex }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'REPLAY' }

export const INITIAL: DeckState = { phase: 'boot', open: 1 }

export function deckReducer(s: DeckState, a: DeckAction): DeckState {
  switch (a.type) {
    case 'BOOT_DONE':
      return { phase: 'open', open: s.open }
    case 'OPEN':
      return { phase: 'open', open: a.index }
    case 'NEXT':
      return { phase: 'open', open: Math.min(2, s.open + 1) as PanelIndex }
    case 'PREV':
      return { phase: 'open', open: Math.max(0, s.open - 1) as PanelIndex }
    case 'REPLAY':
      return INITIAL
  }
}

export function columnWidths(s: DeckState): [number, number, number] {
  if (s.phase === 'boot') return [33.333, 33.333, 33.333]
  return [0, 1, 2].map((i) => (i === s.open ? 80 : 10)) as [number, number, number]
}
