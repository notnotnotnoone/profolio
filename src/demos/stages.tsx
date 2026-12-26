import { lazy, Suspense, type ReactNode } from 'react'
import type { Theme } from '../panel/themes'
import { CompletionistDemo } from './completionist/CompletionistDemo'
import { CompletionistPitchExtra } from './completionist/CompletionistPitchExtra'
import { FlexrouterPicture } from './flexrouter/FlexrouterPicture'
import { ObjectTypesList } from './studio0/ObjectTypesList'
import { PitchTexture } from '../panel/PitchTexture'
import { Studio0PitchBackdrop } from './studio0/Studio0PitchBackdrop'
import { LynxhorizonClay } from './lynxhorizon/LynxhorizonClay'
import { Roadmap } from './completionist/Roadmap'
import { Tokenshare } from './tokenshare/Tokenshare'

const Studio0Demo = lazy(() => import('./studio0/Studio0Demo').then((m) => ({ default: m.Studio0Demo }))) // preloaded during the opening (PRELOADERS)

/** A demo that takes the whole panel body in place of the pitch and stage. */
export const BODIES: Partial<Record<Theme['id'], ReactNode>> = {
  flexrouter: <FlexrouterPicture />,
  lynxhorizon: <LynxhorizonClay />,
  tokenshare: <Tokenshare />,
}

/** One playable stage per flagship. */
export const STAGES: Partial<Record<Theme['id'], ReactNode>> = {
  studio0: <Suspense fallback={<div />}><Studio0Demo /></Suspense>,
  completionist: <CompletionistDemo />,
}

/** Extra panel content (Completionist roadmap only). */
export const EXTRAS: Partial<Record<Theme['id'], ReactNode>> = {
  completionist: <Roadmap />,
}

/** Live texture behind the left-column pitch. */
export const PITCH_BACKDROPS: Partial<Record<Theme['id'], ReactNode>> = {
  studio0: <Studio0PitchBackdrop />,
  completionist: <PitchTexture kind={3} />,
}

/** Extra content under the left-column pitch paragraph. */
export const PITCH_EXTRAS: Partial<Record<Theme['id'], ReactNode>> = {
  studio0: <ObjectTypesList />,
  completionist: <CompletionistPitchExtra />,
}
