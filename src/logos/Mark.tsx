import type { ReactNode } from 'react'
import { ARCHIVE, FLAGSHIPS, type Palette, type ProjectId } from '../data/projects'

export type LogoProps = { size?: number }

const ALL = [...FLAGSHIPS, ...ARCHIVE]

export function projectInfo(id: ProjectId): { name: string; palette: Palette } {
  const p = ALL.find((x) => x.id === id)
  if (!p) throw new Error(`unknown project ${id}`)
  return { name: p.name, palette: p.palette }
}

/** Shared 48x48 frame so every logo is accessible; the drawing inside is each project's own. */
export function Mark({ id, size = 40, children }: { id: ProjectId; size?: number; children: (c: Palette) => ReactNode }) {
  const { name, palette } = projectInfo(id)
  return (
    <svg role="img" aria-label={name} width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      {children(palette)}
    </svg>
  )
}
