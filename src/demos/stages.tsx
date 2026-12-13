import type { ReactNode } from 'react'
import type { Theme } from '../panel/themes'
import { CompletionistDemo } from './completionist/CompletionistDemo'
import { FlexrouterDemo } from './flexrouter/FlexrouterDemo'
import { Roadmap } from './completionist/Roadmap'

/** One playable stage per flagship. Demo tasks replace their placeholder here. */
const placeholder = (label: string) => <div className="stage-placeholder">{label} demo</div>

export const STAGES: Record<Theme['id'], ReactNode> = {
  flexrouter: <FlexrouterDemo />,
  studio0: placeholder('STUDIO/0'),
  completionist: <CompletionistDemo />,
}

/** Extra panel content (Completionist roadmap only). */
export const EXTRAS: Partial<Record<Theme['id'], ReactNode>> = {
  completionist: <Roadmap />,
}
