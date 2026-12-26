/** The four models on the panel: estimated compute per guess (lite = 1) and median miss on the 100-row test. */
export const MODELS = [
  { name: 'lynxhorizon', long: 'lynxhorizon lite', compute: 1, miss: 23.0 },
  { name: 'DeepSeek', long: 'DeepSeek', compute: 1359, miss: 27.1 },
  { name: 'Sonnet 5.5', long: 'Sonnet 5.5', compute: 4274, miss: 22.7 },
  { name: 'Kimi K3.1 Pro', long: 'Kimi K3.1 Pro', compute: 28930, miss: 27.3 },
] as const

/** Lynx scale so that its volume equals a unit sphere: one unit of compute. */
export const LYNX_SCALE = 1.071

/** A lump's volume is its compute, in units of the unit sphere. */
export const lumpRadius = (compute: number) => Math.cbrt(compute)

/** A column's height from the floor is its miss: one world unit per second. */
export const columnHeight = (miss: number) => miss

export const computeText = (compute: number) => `${compute.toLocaleString('en-US')}×`
export const missText = (miss: number) => `${miss.toFixed(1)}s`

export const REPORT_URL = 'https://github.com/notnotnotnoone/agent-eta/blob/main/docs/whitepaper.md'
/** The app that runs the model. */
export const LYNXPACE_URL = 'https://github.com/zefa77/lynxpace'
