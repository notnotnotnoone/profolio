import type { ProjectId } from '../data/projects'

/** How the rest of the page asks for one of the suite's apps: goes down to its deck and opens it there. */
export const suiteDoor: { open: (id: ProjectId) => void } = { open: () => {} }
