import type { ReactNode } from 'react'
import { ARCHIVE, FLAGSHIPS, SUITE, type Palette, type ProjectId } from '../data/projects'
import { groundFirst, paletteUniform } from '../gl/uniforms'

export type LogoProps = { size?: number }

const ALL = [...FLAGSHIPS, ...SUITE, ...ARCHIVE]

export function projectInfo(id: ProjectId): { name: string; palette: Palette } {
  const p = ALL.find((x) => x.id === id)
  if (!p) throw new Error(`unknown project ${id}`)
  return { name: p.name, palette: p.palette }
}

const DARK = '#1b1a17'
const LIGHT = '#f6f3ec'

/** Ink that reads on the project's keycap ground, for a mark drawn in currentColor that is printed as a bare image. */
function keycapInk(palette: Palette): string {
  const [r, g, b] = paletteUniform(groundFirst(palette))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? DARK : LIGHT
}

/**
 * Shared 48x48 frame so every logo is accessible; the drawing inside is each project's own.
 * A `mono` mark is drawn in currentColor, so it takes the ink of whatever page ground it sits on.
 * Serialised alone as a keycap image there is no page to inherit from: only then (`svg:root`) it falls back to keycap ink.
 */
export function Mark({ id, size = 40, mono, children }: { id: ProjectId; size?: number; mono?: boolean; children: (c: Palette) => ReactNode }) {
  const { name, palette } = projectInfo(id)
  return (
    <svg role="img" aria-label={name} width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      {mono && <style>{`svg:root{color:${keycapInk(palette)}}`}</style>}
      {children(palette)}
    </svg>
  )
}
