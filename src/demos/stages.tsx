import { lazy, Suspense, type ReactNode } from 'react'
import type { Theme } from '../panel/themes'
import { CompletionistDemo } from './completionist/CompletionistDemo'
import { CompletionistPitchExtra } from './completionist/CompletionistPitchExtra'
import { FlexrouterDemo } from './flexrouter/FlexrouterDemo'
import { FreeTierProviders } from './flexrouter/FreeTierProviders'
import { ObjectTypesList } from './studio0/ObjectTypesList'
import { PitchTexture } from '../panel/PitchTexture'
import { Studio0PitchBackdrop } from './studio0/Studio0PitchBackdrop'
import { LynxhorizonDemo } from './lynxhorizon/LynxhorizonDemo'
import { LynxpaceNote } from './lynxhorizon/LynxpaceNote'
import { Roadmap } from './completionist/Roadmap'

const Studio0Demo = lazy(() => import('./studio0/Studio0Demo').then((m) => ({ default: m.Studio0Demo }))) // preloaded during the opening (PRELOADERS)

/** One playable stage per flagship. */
export const STAGES: Record<Theme['id'], ReactNode> = {
  flexrouter: <FlexrouterDemo />,
  studio0: <Suspense fallback={<div />}><Studio0Demo /></Suspense>,
  completionist: <CompletionistDemo />,
  lynxhorizon: <LynxhorizonDemo />,
}

/** Extra panel content (Completionist roadmap only). */
export const EXTRAS: Partial<Record<Theme['id'], ReactNode>> = {
  completionist: <Roadmap />,
}

/** Live texture behind the left-column pitch. */
export const PITCH_BACKDROPS: Partial<Record<Theme['id'], ReactNode>> = {
  flexrouter: <PitchTexture kind={0} />,
  studio0: <Studio0PitchBackdrop />,
  completionist: <PitchTexture kind={2} />,
  lynxhorizon: <PitchTexture kind={3} />,
}

/** Extra content under the left-column pitch paragraph. */
export const PITCH_EXTRAS: Partial<Record<Theme['id'], ReactNode>> = {
  flexrouter: <FreeTierProviders />,
  studio0: <ObjectTypesList />,
  completionist: <CompletionistPitchExtra />,
  lynxhorizon: <LynxpaceNote />,
}
