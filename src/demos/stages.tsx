import type { ReactNode } from 'react'
import type { Theme } from '../panel/themes'
import { CompletionistDemo } from './completionist/CompletionistDemo'
import { lazy, Suspense } from 'react'
const Studio0Demo = lazy(() => import('./studio0/Studio0Demo').then((m) => ({ default: m.Studio0Demo }))) // preloaded during the opening (PRELOADERS)

/** One playable stage per flagship. Demo tasks replace their placeholder here. */
const placeholder = (label: string) => <div className="stage-placeholder">{label} demo</div>

export const STAGES: Record<Theme['id'], ReactNode> = {
  flexrouter: placeholder('flexrouter'),
  studio0: <Suspense fallback={<div />}><Studio0Demo /></Suspense>,
  completionist: <CompletionistDemo />,
}

/** Extra panel content (Completionist roadmap only). */
export const EXTRAS: Partial<Record<Theme['id'], ReactNode>> = {}
