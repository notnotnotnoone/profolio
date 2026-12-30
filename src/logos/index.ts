import type { ProjectId } from '../data/projects'
import type { LogoProps } from './Mark'
import { Agora } from './Agora'
import { Audiostream } from './Audiostream'
import { Brain } from './Brain'
import { Coma } from './Coma'
import { Completionist } from './Completionist'
import { FarmToFridge } from './FarmToFridge'
import { Flexrouter } from './Flexrouter'
import { Lynxhorizon } from './Lynxhorizon'
import { Projectos } from './Projectos'
import { Reshuffle } from './Reshuffle'
import { Roadmap } from './Roadmap'
import { Stash } from './Stash'
import { Studio0 } from './Studio0'
import { Synced } from './Synced'
import { TokenBuild } from './TokenBuild'
import { Tokenshare } from './Tokenshare'
import { TokenSolve } from './TokenSolve'
import { TokenSuite } from './TokenSuite'
import { Ytphone } from './Ytphone'

export const LOGOS: Record<ProjectId, (p: LogoProps) => JSX.Element> = {
  flexrouter: Flexrouter,
  studio0: Studio0,
  tokensuite: TokenSuite,
  tokenshare: Tokenshare,
  tokensolve: TokenSolve,
  tokenbuild: TokenBuild,
  completionist: Completionist,
  lynxhorizon: Lynxhorizon,
  brain: Brain,
  audiostream: Audiostream,
  reshuffle: Reshuffle,
  coma: Coma,
  ytphone: Ytphone,
  synced: Synced,
  roadmap: Roadmap,
  farmtofridge: FarmToFridge,
  stash: Stash,
  agora: Agora,
  projectos: Projectos,
}
