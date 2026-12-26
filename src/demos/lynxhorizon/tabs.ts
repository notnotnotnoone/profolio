export const TABS = ['What it does', 'What a guess costs', 'How far off it is', 'Lynxpace, the app'] as const

export type Mode = 0 | 1 | 2 | 3

/** The one automatic move: from the first tab to the second, after this long in view. */
export const AUTO_S = 4.5

export type Tabs = { mode: Mode; touched: boolean; waited: number }

export const START: Tabs = { mode: 0, touched: false, waited: 0 }

export const pick = (tabs: Tabs, mode: Mode): Tabs => ({ ...tabs, mode, touched: true })

export const touch = (tabs: Tabs): Tabs => (tabs.touched ? tabs : { ...tabs, touched: true })

export function tick(tabs: Tabs, dt: number): Tabs {
  if (tabs.touched || tabs.mode !== 0) return tabs
  const waited = tabs.waited + dt
  return waited > AUTO_S ? { ...tabs, mode: 1, waited } : { ...tabs, waited }
}
