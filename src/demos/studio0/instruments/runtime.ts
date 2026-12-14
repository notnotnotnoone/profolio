import type { CasEntry, Item, Quest, Strand } from './types'

// ---- shared rAF loop ----
type FrameFn = (dt: number, t: number) => void
const fns = new Set<FrameFn>()
let raf = 0
let last = 0

function tick(now: number) {
  raf = requestAnimationFrame(tick)
  let dt = (now - last) / 1000
  last = now
  if (dt <= 0) return
  if (dt > 0.25) dt = 1 / 60
  const t = now / 1000
  dt = Math.min(dt, 0.1)
  for (const fn of [...fns]) {
    try {
      fn(dt, t)
    } catch {
      /* keep loop running */
    }
  }
  if (!fns.size) {
    cancelAnimationFrame(raf)
    raf = 0
  }
}

export function onFrame(fn: FrameFn): () => void {
  fns.add(fn)
  if (!raf) {
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }
  return () => {
    fns.delete(fn)
    if (!fns.size && raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
}

// ---- CSS token lookup scoped to .s0 root when present ----
const FALLBACK_TOKENS: Record<string, string> = {
  '--paper': '#f7fbfd',
  '--plastic': '#ffffff',
  '--plastic-edge': '#d3e2ea',
  '--ink': '#12263a',
  '--ink-soft': '#4d6579',
  '--flash': '#ffffff',
  '--shadow-soft': 'rgba(30, 90, 140, 0.22)',
  '--spec-1': '#2e7bff',
  '--spec-2': '#3ba8ff',
  '--spec-3': '#1fd1e8',
  '--spec-4': '#18c9a8',
  '--spec-5': '#3ed46b',
  '--spec-6': '#9be23c',
  '--spec-7': '#ffd23f',
  '--spec-8': '#ff9f2e',
  '--c-tasks': '#ff9f2e',
  '--c-decks': '#3ba8ff',
  '--c-cas': '#3ed46b',
}

export function token(name: string, el?: HTMLElement | null): string {
  const target = el ?? document.querySelector<HTMLElement>('.s0') ?? document.documentElement
  const v = getComputedStyle(target).getPropertyValue(name).trim()
  return v || FALLBACK_TOKENS[name] || ''
}

// ---- lightweight safe audio/fx stubs ----
export const audio = {
  unlock() {},
  click() {},
  tick() {},
  shred() {},
  jamGrind() {},
  magYank() {},
  camRattle() {},
  camLock(_all?: boolean) {},
  pressClick(_heavy?: number) {},
  pressStrain(_ms: number) {
    return { stop() {}, cancel() {} }
  },
  pressSlamPing() {},
  conveyorEject() {},
  detentSnap() {},
  detentCharge(_ms: number) {
    return { stop() {}, cancel() {} }
  },
  liquidDrop() {},
}

export const fx = {
  sparks(_x: number, _y: number, _n?: number, _c?: string) {},
  shake(_amp?: number) {},
}

// ---- date & task logic helpers ----
const p2 = (n: number) => String(n).padStart(2, '0')
export const isoToday = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
}

export function shiftIso(daysOffset: number): string {
  const d = new Date()
  d.setDate(d.getDate() + daysOffset)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
}

const isoOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
const dayNum = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86400000
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function unlocked(item: Quest, nodeId: string): boolean {
  const n = item.nodes.find((x) => x.id === nodeId)
  if (!n) return false
  return n.after.every((a) => {
    const p = item.nodes.find((x) => x.id === a)
    return !p || p.done
  })
}

export function streak(days: string[], today: string): number {
  const set = new Set(days)
  let d = dayNum(today)
  const iso = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10)
  if (!set.has(iso(d))) d -= 1
  let n = 0
  while (set.has(iso(d))) {
    n++
    d -= 1
  }
  return n
}

export function readout(item: Item, now: Date): string {
  const today = isoOf(now)
  switch (item.kind) {
    case 'countdown': {
      if (item.due === today) return 'TODAY'
      if (item.due < today) return `LATE ${dayNum(today) - dayNum(item.due)}D`
      const [y, m, d] = item.due.split('-').map(Number)
      let end: Date
      if (item.time && /^\d{1,2}:\d{2}$/.test(item.time)) {
        const [hh, mm] = item.time.split(':').map(Number)
        end = new Date(y, m - 1, d, hh, mm)
      } else {
        end = new Date(y, m - 1, d + 1)
      }
      const hours = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 3600000))
      const days = Math.floor(hours / 24)
      return days > 0 ? `${days}D ${hours % 24}H` : `${hours}H`
    }
    case 'run':
      return `${item.at}/${item.to} ${item.unit}`
    case 'steps':
      return `${item.steps.filter((s) => s.done).length}/${item.steps.length}`
    case 'bring':
      return `${item.things.filter((t) => t.got).length}/${item.things.length}`
    case 'focus':
      return `${Math.floor(item.spent)}/${item.minutes} MIN`
    case 'drill':
      return `${item.cards.filter((c) => c.right >= 1).length}/${item.cards.length}`
    case 'habit':
      return `STREAK ${streak(item.days, today)}`
    case 'waiting':
      return `${Math.max(0, dayNum(today) - dayNum(item.since))}D WAITING`
    case 'quest':
      return `${item.nodes.filter((n) => n.done).length}/${item.nodes.length}`
    default:
      return ''
  }
}

export type Act =
  | { t: 'complete' }
  | { t: 'reopen' }
  | { t: 'step'; i: number }
  | { t: 'bump'; by: number }
  | { t: 'thing'; i: number }
  | { t: 'checkIn'; date: string }
  | { t: 'uncheck'; date: string }
  | { t: 'unblock' }
  | { t: 'node'; id: string }
  | { t: 'card'; i: number; right: boolean }
  | { t: 'focusStart'; at: number }
  | { t: 'focusPause'; at: number }

export function applyAct(item: Item, act: Act, today: string): Item {
  switch (act.t) {
    case 'complete':
      return { ...item, done: true, doneAt: today }
    case 'reopen': {
      const { done: _d, doneAt: _a, ...rest } = item
      return rest as Item
    }
    case 'step': {
      if (item.kind !== 'steps') return item
      const steps = item.steps.map((s, i) => (i === act.i ? { ...s, done: !s.done } : s))
      return { ...item, steps, done: steps.length > 0 && steps.every((s) => s.done) }
    }
    case 'bump': {
      if (item.kind !== 'run') return item
      const at = clamp(item.at + act.by, 0, item.to)
      return { ...item, at }
    }
    case 'thing': {
      if (item.kind !== 'bring') return item
      const things = item.things.map((t, i) => (i === act.i ? { ...t, got: !t.got } : t))
      return { ...item, things }
    }
    case 'checkIn': {
      if (item.kind !== 'habit' || item.days.includes(act.date)) return item
      return { ...item, days: [...item.days, act.date].sort() }
    }
    case 'uncheck': {
      if (item.kind !== 'habit' || !item.days.includes(act.date)) return item
      return { ...item, days: item.days.filter((d) => d !== act.date) }
    }
    case 'unblock': {
      if (item.kind !== 'waiting') return item
      return { id: item.id, title: item.title, kind: 'ping', folderColor: item.folderColor, created: item.created }
    }
    case 'node': {
      if (item.kind !== 'quest' || !unlocked(item, act.id)) return item
      const nodes = item.nodes.map((n) => (n.id === act.id ? { ...n, done: !n.done } : n))
      return { ...item, nodes }
    }
    case 'card': {
      if (item.kind !== 'drill') return item
      const cards = item.cards.map((c, i) =>
        i === act.i ? (act.right ? { ...c, right: c.right + 1, seen: c.seen + 1 } : { ...c, right: 0, seen: c.seen + 1 }) : c,
      )
      return { ...item, cards }
    }
    case 'focusStart': {
      if (item.kind !== 'focus' || item.done || item.startedAt != null) return item
      return { ...item, startedAt: act.at }
    }
    case 'focusPause': {
      if (item.kind !== 'focus' || item.startedAt == null) return item
      const elapsed = Math.max(0, (act.at - item.startedAt) / 60000)
      const spent = Math.min(item.minutes, item.spent + Math.min(elapsed, item.minutes - item.spent))
      const { startedAt: _s, ...rest } = item
      return { ...rest, spent }
    }
  }
}

export function buildDemoItems(): Item[] {
  const today = isoToday()
  return [
    {
      id: 'demo-run',
      title: 'Calc problem set 6',
      kind: 'run',
      folderColor: '--spec-8',
      created: today,
      unit: 'Q',
      from: 1,
      to: 20,
      at: 7,
    },
    {
      id: 'demo-countdown',
      title: 'Derivatives quiz',
      kind: 'countdown',
      folderColor: '--spec-8',
      created: shiftIso(-2),
      due: shiftIso(2),
      time: '14:00',
    },
    {
      id: 'demo-habit',
      title: 'Practice French vocab 15m',
      kind: 'habit',
      folderColor: '--spec-7',
      created: shiftIso(-14),
      days: Array.from({ length: 11 }, (_, i) => shiftIso(-(11 - i))),
    },
    {
      id: 'demo-steps',
      title: 'Bio lab writeup',
      kind: 'steps',
      folderColor: '--spec-2',
      created: today,
      steps: [
        { label: 'Hypothesis', done: true },
        { label: 'Data', done: true },
        { label: 'Graphs', done: false },
        { label: 'Discussion', done: false },
      ],
    },
    {
      id: 'demo-drill',
      title: 'Cell biology flashcards',
      kind: 'drill',
      folderColor: '--spec-2',
      created: today,
      cards: [
        { q: "Which organelle makes most of the cell's ATP?", a: 'Mitochondria', right: 0, seen: 0 },
        { q: 'Where does photosynthesis happen?', a: 'Chloroplasts', right: 0, seen: 0 },
        { q: 'What controls what enters and leaves the cell?', a: 'Cell membrane', right: 0, seen: 0 },
      ],
    },
    {
      id: 'demo-bring',
      title: 'Pack for Robotics meet',
      kind: 'bring',
      folderColor: '--spec-2',
      created: today,
      things: [
        { label: 'Safety goggles', got: true },
        { label: 'Battery pack', got: false },
        { label: 'Allen keys', got: false },
        { label: 'Notebook', got: false },
      ],
    },
    {
      id: 'demo-focus',
      title: 'Deep focus: Calculus proofs',
      kind: 'focus',
      folderColor: '--spec-8',
      created: today,
      minutes: 25,
      spent: 6,
    },
    {
      id: 'demo-quest',
      title: 'Build weather station',
      kind: 'quest',
      folderColor: '--spec-7',
      created: today,
      nodes: [
        { id: 'n1', label: 'Wire BME280 sensor', done: true, after: [] },
        { id: 'n2', label: 'Flash firmware', done: false, after: ['n1'] },
        { id: 'n3', label: 'Mount shield', done: false, after: ['n2'] },
      ],
    },
    {
      id: 'demo-waiting',
      title: 'Lab rubric',
      kind: 'waiting',
      folderColor: '--spec-7',
      created: shiftIso(-4),
      on: 'Sam',
      since: shiftIso(-4),
    },
    {
      id: 'demo-ping',
      title: 'Email counselor rec form',
      kind: 'ping',
      folderColor: '--spec-5',
      created: today,
    },
  ]
}

export function buildDemoCas(): CasEntry[] {
  return [
    { id: 'cas-c', title: 'AI Club Leadership', strand: 'C', hours: 14, log: [] },
    { id: 'cas-a', title: 'Robotics build season', strand: 'A', hours: 18, log: [] },
    { id: 'cas-s', title: 'Food bank shift', strand: 'S', hours: 9, log: [] },
  ]
}

export function strandColor(strand: Strand): string {
  return strand === 'C' ? 'var(--spec-8)' : strand === 'A' ? 'var(--spec-2)' : 'var(--spec-6)'
}
