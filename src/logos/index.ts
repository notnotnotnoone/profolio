import type { ProjectId } from '../data/projects'
import type { LogoProps } from './Mark'
import { Agora } from './Agora'
import { Coma } from './Coma'
import { Completionist } from './Completionist'
import { Flexrouter } from './Flexrouter'
import { Lynxhorizon } from './Lynxhorizon'
import { Reshuffle } from './Reshuffle'
import { Roadmap } from './Roadmap'
import { Stash } from './Stash'
import { Studio0 } from './Studio0'
import { Synced } from './Synced'
import { Ytphone } from './Ytphone'

export const LOGOS: Record<ProjectId, (p: LogoProps) => JSX.Element> = {
  flexrouter: Flexrouter,
  studio0: Studio0,
  completionist: Completionist,
  lynxhorizon: Lynxhorizon,
  reshuffle: Reshuffle,
  coma: Coma,
  ytphone: Ytphone,
  synced: Synced,
  roadmap: Roadmap,
  stash: Stash,
  agora: Agora,
}
