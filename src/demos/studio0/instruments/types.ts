export type Kind =
  | 'countdown'
  | 'steps'
  | 'run'
  | 'focus'
  | 'drill'
  | 'ping'
  | 'bring'
  | 'habit'
  | 'waiting'
  | 'quest'

export const KINDS: Kind[] = [
  'countdown',
  'steps',
  'run',
  'focus',
  'drill',
  'ping',
  'bring',
  'habit',
  'waiting',
  'quest',
]

export type Base = {
  id: string
  title: string
  kind: Kind
  folderColor: string
  created: string
  done?: boolean
  doneAt?: string
}

export type Countdown = { kind: 'countdown'; due: string; time?: string }
export type Steps = { kind: 'steps'; steps: { label: string; done: boolean }[] }
export type Run = { kind: 'run'; unit: string; from: number; to: number; at: number }
export type Focus = { kind: 'focus'; minutes: number; spent: number; startedAt?: number }
export type Drill = { kind: 'drill'; cards: { q: string; a: string; right: number; seen: number }[] }
export type Ping = { kind: 'ping' }
export type Bring = { kind: 'bring'; things: { label: string; got: boolean }[] }
export type Habit = { kind: 'habit'; days: string[] }
export type Waiting = { kind: 'waiting'; on: string; since: string; pokedAt?: string }
export type Quest = {
  kind: 'quest'
  nodes: { id: string; label: string; done: boolean; after: string[] }[]
}

export type Item = Base &
  (Countdown | Steps | Run | Focus | Drill | Ping | Bring | Habit | Waiting | Quest)

export type Strand = 'C' | 'A' | 'S'

export type CasEntry = {
  id: string
  title: string
  strand: Strand
  hours: number
  log: { date: string; hours: number }[]
}
