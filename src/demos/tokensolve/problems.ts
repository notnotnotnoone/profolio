/** How much of the plan goes into math: one brick is 1%. */
export type Share = 10 | 25 | 45

/** What is left of the example plan. */
export const LEFT = 45

export const SHARES: Array<[Share, string, string]> = [
  [10, '10%', 'A quick try'],
  [25, '25%', 'A good run'],
  [45, `All ${LEFT}%`, 'You’d lose it anyway'],
]

type Base = {
  name: string
  asks: string
  /** For each share: chance it's solved, chance it needs more budget. The rest needs new math. */
  odds: Record<Share, [number, number]>
  /** How thick its wall is. */
  rows: number
  /** The piece it claims first, in the big words. */
  piece: [string, string, string]
  /** What the first try counts up to. */
  count: [number, string, string, string]
}
export type Solved = Base & {
  ends: 'solved'
  /** What the fresh agent suggests. */
  help: string
  all: number
  unit: string
  /** This ending really happened. */
  real?: boolean
  /** Spelled in bricks at the end. */
  spells: [string, string]
  pr: string
  lines: number
  code: string[]
  took: string
  merged: string
}
export type Wall = Base & { ends: 'wall' }
export type Problem = Solved | Wall

export const PROOF = 'https://github.com/lefttosolve2/open-math-agents/pull/388403'

/** The one with the real ending: every path can lead here. */
export const REAL: Solved = {
  name: '561 and 6601',
  asks: 'Are they the only two numbers of their kind?',
  odds: { 10: [8, 60], 25: [18, 50], 45: [31, 37] },
  rows: 3,
  ends: 'solved',
  piece: ['5 primes', 'One piece of it, claimed', 'so no one else doubles up.'],
  count: [1, 'B', 'numbers checked.', 'Only those two fit.'],
  help: 'Reuse the proof for 6 primes',
  all: 64,
  unit: 'cases',
  real: true,
  spells: ['NOTNOTNOT', 'NOONE'],
  pr: 'Pull request #388403',
  lines: 802,
  code: ['-- Credit: @notnotnotnoone', 'theorem OMA.solution : …H1 := by', '  intro n h hcard hp', '  by_contra bad'],
  took: 'Passed in 10 min',
  merged: 'Merged 1 h 49 min after sending',
}

/** All three are real open problems on LeftToSolve. The odds and the runs are examples. */
export const PROBLEMS: Problem[] = [
  REAL,
  {
    name: 'Tree labels',
    asks: 'Number any tree so every branch gets a different gap.',
    odds: { 10: [4, 51], 25: [10, 45], 45: [19, 36] },
    rows: 6,
    ends: 'solved',
    piece: ['1 piece', 'One kind of tree, claimed', 'so no one else doubles up.'],
    count: [3.4, 'M', 'trees checked.', 'None break the rule.'],
    help: 'Start from the middle branch',
    all: 5,
    unit: 'pieces',
    spells: ['YOUR', 'NAME'],
    pr: 'Pull request',
    lines: 310,
    code: ['-- Credit: @you', 'theorem tree_piece : …H2 := by', '  intro T h', '  by_contra bad'],
    took: 'Passed',
    merged: 'Merged',
  },
  {
    name: 'A399998',
    asks: 'How fast does a list that counts on itself grow?',
    odds: { 10: [1, 2], 25: [1, 2], 45: [2, 1] },
    rows: 11,
    ends: 'wall',
    piece: ['The limit', 'The whole question, claimed', 'so no one else doubles up.'],
    count: [3.4, 'M', 'terms checked.', 'All of them fit.'],
  },
]

/** The odds bar's three parts, in %. */
export function chances(p: Problem, share: Share): [number, number, number] {
  const [solved, budget] = p.odds[share]
  return [solved, budget, 100 - solved - budget]
}

/** The row of the wall where the budget runs out, or null when it lasts. A small one ends early, a middling one a brick short. */
export function runsOut(share: number, second: boolean): number | null {
  if (second) return share < 20 ? 3 : null
  return share < 20 ? 1 : share < 40 ? 3 : null
}
