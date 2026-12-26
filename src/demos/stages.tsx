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
import { FlexrouterNotes, LynxhorizonNotes, TokenshareNotes } from './PitchNotes'
import { Tokenshare } from './tokenshare/Tokenshare'

const Studio0Demo = lazy(() => import('./studio0/Studio0Demo').then((m) => ({ default: m.Studio0Demo }))) // preloaded during the opening (PRELOADERS)

/** One playable stage per flagship. */
export const STAGES: Record<Theme['id'], ReactNode> = {
  flexrouter: <FlexrouterPicture />,
  studio0: <Suspense fallback={<div />}><Studio0Demo /></Suspense>,
  tokenshare: <Tokenshare />,
  completionist: <CompletionistDemo />,
  lynxhorizon: <LynxhorizonClay />,
}

/** Extra panel content (Completionist roadmap only). */
export const EXTRAS: Partial<Record<Theme['id'], ReactNode>> = {
  completionist: <Roadmap />,
}

/** Live texture behind the left-column pitch. */
export const PITCH_BACKDROPS: Record<Theme['id'], ReactNode> = {
  flexrouter: <PitchTexture kind={0} />,
  studio0: <Studio0PitchBackdrop />,
  tokenshare: <PitchTexture kind={2} />,
  completionist: <PitchTexture kind={3} />,
  lynxhorizon: <PitchTexture kind={4} />,
}

/** Extra content under the left-column pitch paragraph. */
export const PITCH_EXTRAS: Record<Theme['id'], ReactNode> = {
  flexrouter: <FlexrouterNotes />,
  studio0: <ObjectTypesList />,
  tokenshare: <TokenshareNotes />,
  completionist: <CompletionistPitchExtra />,
  lynxhorizon: <LynxhorizonNotes />,
}
