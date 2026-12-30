import { FLAGSHIPS, SUITE, type Project } from '../data/projects'
import { groundFirst, paletteUniform } from './uniforms'

/** What a strip wears: one of the textures in patterns.glsl, in its project's colours. */
export type StripLook = { kind: number; palette: Float32Array }

const look = (p: Project, kind: number): StripLook => ({ kind, palette: paletteUniform(groundFirst(p.palette)) })

export const FLAGSHIP_LOOKS = FLAGSHIPS.map(look)
/** TokenShare keeps the calendar; TokenSolve is a brick wall, TokenBuild windows at night. */
const SUITE_KINDS = [2, 5, 6]
export const SUITE_LOOKS = SUITE.map((p, i) => look(p, SUITE_KINDS[i]))
