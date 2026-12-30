/** Everything the story needs to know about one night: what you can order, who works, and what comes back. */

/** What's left of the example plan, in %. */
export const LEFT = 45

export type Look = 'dull' | 'level' | 'pillow' | 'sky' | 'loud' | 'town'
export type OrderId = 'tidy' | 'level' | 'swing' | 'nuts'
export type PageId = 'tidy' | Exclude<Look, 'dull'>

export type Order = {
  name: string
  about: string
  /** % of the plan it uses. */
  cost: number
  /** How you'd say it in a chat. */
  said: string
  /** The idea that survives for this page. */
  idea: string
  /** What you wake up to. More than one means you pick. */
  pages: PageId[]
  wake: [string, string]
  tradeoff: string
  /** What a finished part looks like on the workbench: ground, ink, corners. */
  part: [string, string, string]
  /** What the page under them turns into. */
  ground: string
}

const FREE = 'Purely positive. Nothing was lost.'

export const ORDERS: Record<OrderId, Order> = {
  tidy: {
    name: 'Tidy up', about: 'Fix what’s broken', cost: 10, said: 'fix whatever’s annoying about this page',
    idea: 'Fix the typo and the crooked button', pages: ['tidy'],
    wake: ['A small, clean fix.', 'The typo is gone and everything lines up.'], tradeoff: FREE,
    part: ['#c4c4c4', '#222', '0px'], ground: '#dedede',
  },
  level: {
    name: 'Level up', about: 'Add one good thing', cost: 15, said: 'add one thing worth showing off',
    idea: 'Show how much of the week is left', pages: ['level'],
    wake: ['Something new.', 'The boxes became a chart of your week.'], tradeoff: FREE,
    part: ['#38a862', '#06240f', '3px'], ground: '#e2e2e2',
  },
  swing: {
    name: 'Big swing', about: 'Same page, new look', cost: 25, said: 'make it feel like going to bed',
    idea: 'Make the whole page feel like a bed', pages: ['pillow'],
    wake: ['A new personality.', 'Same page, now half asleep. Squish a pillow.'], tradeoff: 'Trade-off: it looks less serious now.',
    part: ['#ff9ed2', '#5a1840', '26px'], ground: '#cdb6ff',
  },
  nuts: {
    name: 'Go nuts', about: 'Three wild versions', cost: 40, said: 'go nuts. nothing normal please',
    idea: 'Three pages with nothing in common', pages: ['sky', 'loud', 'town'],
    wake: ['Three directions. Pick one.', ''], tradeoff: '',
    part: ['#ffd21f', '#160500', '0px'], ground: '#5b2bff',
  },
}

/** Each wild page speaks for itself. */
export const WILD: Partial<Record<PageId, { name: string; tip: string; tradeoff: string }>> = {
  sky: { name: 'The sky', tip: 'The night passes as you move across it.', tradeoff: 'Trade-off: slower to read in a hurry.' },
  loud: { name: 'The words', tip: 'Move around. The letters make room for you.', tradeoff: 'Trade-off: it’s a lot before coffee.' },
  town: { name: 'The town', tip: 'Every house is a project. Wake them up.', tradeoff: 'Trade-off: says less in words.' },
}

export type Mate = {
  name: string
  color: string
  did: string
  big: string
  /** Where its card floats, in % of the stage. */
  at: [number, number]
  /** Proven, with no downside. */
  safe: boolean
  lost?: string
}

/** The rest of the crew. Real projects, made-up changes. */
export const CREW: Mate[] = [
  { name: 'TokenShare', color: '#ffd84d', did: 'Tests run in half the time', big: '½ time', at: [4, 23], safe: true },
  { name: 'Completionist', color: '#ff9ad5', did: 'A season recap to share', big: 'Recap', at: [39, 15], safe: false, lost: 'one more screen' },
  { name: 'FlexRouter', color: '#7be3a0', did: 'The readme matches the app', big: 'Readme', at: [74, 24], safe: true },
  { name: 'Studio 0', color: '#8fb4ff', did: 'Drafts survive a crash', big: '0 lost', at: [2, 58], safe: true },
  { name: 'LynxHorizon', color: '#ff9a5c', did: 'Starts twice as fast', big: '2×', at: [77, 57], safe: true },
]
export const STEPS = ['Planning', 'Building', 'Testing', 'Checking', 'Done']

/** When each agent worked, for the results screen: start and length in % of the night, and whether it made it in. The last one is this page. */
export const LANES: Array<Array<[number, number, boolean]>> = [
  [[2, 13, false], [17, 9, false], [44, 17, true]],
  [[3, 16, false], [21, 13, true], [54, 32, true]],
  [[2, 24, true], [45, 26, true]],
  [[6, 28, false], [46, 44, true]],
  [[2, 30, true], [44, 24, true]],
  [[1, 33, true], [44, 18, true], [65, 11, false], [78, 12, true]],
]

const LAZY = ['Dark mode', 'Chatbot', 'Settings page', 'Onboarding tour', 'Badges', 'Share buttons', 'Newsletter popup', 'Testimonials']

/** Every idea of the night, with the ones worth doing spread between the lazy ones. */
export function ideas(o: Order): Array<{ text: string; good: boolean }> {
  const all = LAZY.map((text) => ({ text, good: false }))
  const good = [o.idea, CREW[0].did, CREW[1].did, CREW[3].did]
  good.forEach((text, i) => all.splice(1 + i * 3, 0, { text, good: true }))
  return all
}

/** Reasons to say no. The next night's agents are told. */
export const REASONS = ['Too loud', 'Not my style', 'I liked the old one']

/** Minutes after 11 pm. Everyone rests from the first to the second, when the 5-hour limit comes back. */
export const REST = [165, 240] as const
export const MORNING = 480

/** What's left of the plan at a minute of the night. Nothing is used while everyone rests. */
export function leftAt(minute: number, cost: number): number {
  const [from, to] = REST
  const worked = minute < from ? minute : Math.max(from, minute - (to - from))
  return LEFT - (cost * worked) / (MORNING - (to - from))
}

/** 75 -> ['12:15', 'am'] */
export function clockAt(minute: number): [string, 'am' | 'pm'] {
  const h = (23 + Math.floor(minute / 60)) % 24
  return [`${h % 12 || 12}:${String(Math.floor(minute % 60)).padStart(2, '0')}`, h >= 12 ? 'pm' : 'am']
}

/** The agents' own time for a night's work. */
export function workTime(cost: number): string {
  const minutes = Math.round(cost * 13.6)
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}
