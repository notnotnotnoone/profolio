/** Each project's look at poster scale: the colour that floods the page, and the type set on it. */
import { ARCHIVE, FLAGSHIPS, type ProjectId } from '../data/projects'
import { COPY } from '../panel/copy'
import { THEMES } from '../panel/themes'

/** The site's own colour. Every flagship palette holds an orange; this is the one they share. */
export const ORANGE = '#ff4d1c'
export const PAPER = '#f6f3ec'
export const INK = '#1b1a17'

export type World = {
  /** Page flood behind the sheet, and the tone its wallpaper name is printed in. */
  flood: string
  tone: string
  /** Text on the sheet itself. */
  ink: string
  font: string
  hookFont: string
  name: string
  hook: string
}

const at = (i: number, flood: string, tone: string, ink: string, weight: number, hookFont?: string): World => {
  const p = FLAGSHIPS[i]
  const theme = THEMES[p.id as keyof typeof THEMES]
  return {
    flood,
    tone,
    ink,
    font: `${weight} 100px ${theme.vars['--font-display']}`,
    hookFont: hookFont ?? `${weight} 100px ${theme.vars['--font-display']}`,
    name: p.name,
    hook: COPY[theme.id].hook,
  }
}

export const WORLDS: readonly World[] = [
  at(0, '#10b981', '#0b9a6b', '#f2fbf7', 600),
  at(1, '#6fbcff', '#a4d6ff', '#12263a', 900, `700 100px ${THEMES.studio0.vars['--font-body']}`),
  at(2, '#ff5fa2', '#ff3d8f', '#17161a', 600),
  at(3, '#ff9f1c', '#e98500', '#f4f1e8', 800),
  at(4, '#2b50aa', '#1f3f90', '#ffffff', 400),
]

/** Flood and ink for each archive project's stop. All pairs clear 4.5:1. */
export const ARCHIVE_LOOK: Partial<Record<ProjectId, { flood: string; ink: string; accent: string }>> = {
  brain: { flood: '#b79cff', ink: '#17112b', accent: '#17112b' },
  reshuffle: { flood: '#4de5c7', ink: '#0b0d14', accent: '#0b0d14' },
  audiostream: { flood: '#14161a', ink: '#f0f1f4', accent: '#ff8a4c' },
  coma: { flood: '#131b2e', ink: '#dce9ff', accent: '#f2a65a' },
  ytphone: { flood: '#ff3b30', ink: '#0c0c0c', accent: '#0c0c0c' },
  synced: { flood: '#e8edf3', ink: '#10151c', accent: '#1d5fd6' },
  roadmap: { flood: '#fbbf24', ink: '#1f2937', accent: '#1f2937' },
  farmtofridge: { flood: '#8fdcff', ink: '#111a72', accent: '#111a72' },
  stash: { flood: '#1a1613', ink: '#f3e9d8', accent: '#d9a441' },
  projectos: { flood: '#1e60d8', ink: '#ffffff', accent: '#ffffff' },
  agora: { flood: '#8c2f39', ink: '#f2ebdd', accent: '#f2c94c' },
}

export const lookOf = (id: ProjectId) => ARCHIVE_LOOK[id] ?? { flood: PAPER, ink: INK, accent: INK }

export const ALL_PROJECTS = [...FLAGSHIPS, ...ARCHIVE]
