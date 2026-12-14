import type { ProjectId } from '../data/projects'
import type { LogoProps } from './Mark'
import { Agora } from './Agora'
import { AiSync } from './AiSync'
import { Clamshell } from './Clamshell'
import { Clausbook } from './Clausbook'
import { Completionist } from './Completionist'
import { Flexrouter } from './Flexrouter'
import { RoadmapGen } from './RoadmapGen'
import { SmarterShuffle } from './SmarterShuffle'
import { Stash } from './Stash'
import { Studio0 } from './Studio0'
import { Ytphone } from './Ytphone'

export const LOGOS: Record<ProjectId, (p: LogoProps) => JSX.Element> = {
  flexrouter: Flexrouter,
  studio0: Studio0,
  completionist: Completionist,
  clamshell: Clamshell,
  'smarter-shuffle': SmarterShuffle,
  agora: Agora,
  stash: Stash,
  'ai-sync': AiSync,
  'roadmap-gen': RoadmapGen,
  ytphone: Ytphone,
  clausbook: Clausbook,
}
