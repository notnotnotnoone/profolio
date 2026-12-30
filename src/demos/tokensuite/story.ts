/** What happens in the Token Suite's picture, and the words that go with it. No drawing in here. */

/** Seconds from pressing an app's button to its place being finished. */
export const POWER_UP = 5.6
/** The opening: your own week uses some of the plan, and your friends run out of theirs. */
const SPEND_FROM = 1.7
const SPEND_TO = 4.1
const UNUSED = 64
/** How much of the plan each app puts to use. */
const SHARE = 18

export const APPS = [
  { name: 'TokenShare', does: 'Lend them your plan', place: 'Your friends' },
  { name: 'TokenSolve', does: 'Put AI on it', place: 'A hard math problem' },
  { name: 'TokenBuild', does: 'Have AI finish them', place: 'Your own projects' },
] as const

export type Story = {
  /** Seconds since the picture first showed. */
  clock: number
  on: [boolean, boolean, boolean]
  /** How far along each app is, 0 to 1. */
  done: [number, number, number]
}

export const newStory = (): Story => ({ clock: 0, on: [false, false, false], done: [0, 0, 0] })

export function step(s: Story, dt: number): void {
  s.clock += dt
  for (let i = 0; i < 3; i++) if (s.on[i]) s.done[i] = Math.min(1, s.done[i] + dt / POWER_UP)
}

/** Pressing a button skips whatever is left of the opening. */
export function press(s: Story, app: number): void {
  s.clock = Math.max(s.clock, SPEND_TO)
  s.on[app] = true
}

export function startOver(s: Story): void {
  Object.assign(s, newStory(), { clock: SPEND_TO + 0.1 })
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from))
  return t * t * (3 - 2 * t)
}

/** Percent of the plan still unused. */
export const level = (s: Story): number =>
  100 - (100 - UNUSED) * smooth(SPEND_FROM, SPEND_TO, s.clock) - SHARE * (s.done[0] + s.done[1] + s.done[2])

/** When each friend is back on, as progress through TokenShare. */
export const friendAt = (i: number) => 0.2 + i * 0.17
/** How much a friend has left on their own plan, 1 to 0. */
export const ownPlan = (s: Story, i: number) => clamp(1 - (s.clock - 1.4 - i * 0.8) / 1.2)

/** TokenSolve's two failed tries, the third that holds, and the check that proves it. */
export const TRY = { start: 0.2, fail1: 0.42, again: 0.47, fail2: 0.66, third: 0.72, check: 0.83, solved: 0.93 } as const

/** When piece `piece` of project `app` leaves the floor, as progress through TokenBuild. */
export const pieceAt = (app: number, piece: number) => 0.2 + app * 0.24 + piece * 0.04
export const PIECE_TIME = 0.075
const projectDone = (app: number) => pieceAt(app, 4) + PIECE_TIME

export type Words = { percent: number; line: [string, string]; status: [string, string, string]; over: boolean }

export function wordsFor(s: Story): Words {
  const any = s.on.some(Boolean)
  const over = s.done.every((d) => d >= 1)
  const line: [string, string] = over
    ? ['goes to waste.', `It was ${UNUSED}%.`]
    : any
      ? ['of your AI plan', 'still unused']
      : s.clock < SPEND_FROM
        ? ['of the AI plan', 'you pay for']
        : s.clock < SPEND_TO
          ? ['left. You’re done', 'for the week']
          : ['of your AI plan, unused.', 'On Sunday it’s gone.']

  const [share, solve, build] = s.done
  const back = [0, 1, 2].filter((i) => share > friendAt(i) + 0.04).length
  const friends =
    back === 3 ? 'Back on, using your plan'
    : back ? `${back} of 3 back on`
    : s.on[0] ? 'Connecting'
    : s.clock < 2.4 ? 'On their own plans'
    : s.clock < 4.2 ? 'Running out'
    : 'Out of AI for the week'
  const problem =
    solve > TRY.solved ? 'Solved and checked'
    : solve > TRY.check ? 'Checking every step'
    : solve > TRY.third ? 'This one is holding'
    : solve > TRY.fail2 ? 'Second try failed'
    : solve > TRY.again ? 'Trying again'
    : solve > TRY.fail1 ? 'First try failed'
    : solve > TRY.start ? 'AI is trying it'
    : 'Nobody has solved it'
  const built = [0, 1, 2].filter((k) => build >= projectDone(k)).length
  const projects = built === 3 ? 'All three finished' : s.on[2] ? `${built} of 3 finished` : 'Never finished'

  return { percent: Math.round(level(s)), line, status: [friends, problem, projects], over }
}
