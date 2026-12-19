import benchData from './bench-data.json'

/** Every number below is taken from agent-eta's README, technical report (§7) and chart data. */

export type ModelKey =
  | 'typical'
  | 'stats'
  | 'direct'
  | 'lite'
  | 'flash'
  | 'pro1'
  | 'pro2'
  | 'deepseek'
  | 'kimi'
  | 'luna'
  | 'sonnet'
  | 'opus'

/** One fixed colour per entity, shared by every chart (never repainted by rank). */
export const MODEL_COLORS: Record<ModelKey, string> = {
  typical: '#a89e8f',
  stats: '#6f6759',
  direct: '#c0b5a3',
  lite: '#2b50aa',
  flash: '#8a70d6',
  pro1: '#5b45c9',
  pro2: '#3d2fa0',
  deepseek: '#17876b',
  kimi: '#5f8c1f',
  luna: '#c2477a',
  sonnet: '#e4572e',
  opus: '#b3322d',
}

/* ---------- Chart 1: full held-out split (5,104 ticks, 111 sessions) ---------- */

export type FullSplitRow = {
  key: ModelKey
  name: string
  tokenMae: number | null
  stepMae: number | null
  etaMae: number
  etaMedian: number
  latencyMs: number
}

export const FULL_SPLIT: readonly FullSplitRow[] = [
  { key: 'typical', name: 'typical median', tokenMae: 4379.4, stepMae: 6.57, etaMae: 102.0, etaMedian: 27.3, latencyMs: 0 },
  { key: 'stats', name: 'stats only', tokenMae: 4056.3, stepMae: 5.86, etaMae: 93.7, etaMedian: 24.8, latencyMs: 0 },
  { key: 'direct', name: 'direct-seconds', tokenMae: null, stepMae: null, etaMae: 91.3, etaMedian: 25.1, latencyMs: 0 },
  { key: 'lite', name: 'lite', tokenMae: 4027.7, stepMae: 5.74, etaMae: 93.1, etaMedian: 23.8, latencyMs: 50.4 },
  { key: 'flash', name: 'flash', tokenMae: 4512.7, stepMae: 8.15, etaMae: 107.9, etaMedian: 25.0, latencyMs: 1231.6 },
  { key: 'pro2', name: 'pro (ep2)', tokenMae: 4072.6, stepMae: 6.57, etaMae: 96.7, etaMedian: 27.4, latencyMs: 1263.0 },
]

export type FullSplitMetric = {
  key: 'tokenMae' | 'stepMae' | 'etaMae' | 'etaMedian' | 'latencyMs'
  label: string
  digits: number
  /** Latency spans 0 to 1,263 ms; bars use log spacing so 50 ms stays visible. */
  log?: boolean
}

export const FULL_SPLIT_METRICS: readonly FullSplitMetric[] = [
  { key: 'tokenMae', label: 'token MAE', digits: 1 },
  { key: 'stepMae', label: 'step MAE', digits: 2 },
  { key: 'etaMae', label: 'ETA MAE (s)', digits: 1 },
  { key: 'etaMedian', label: 'ETA median (s)', digits: 1 },
  { key: 'latencyMs', label: 'ms / est', digits: 1, log: true },
]

/** Lookup rows have no model inference (0.0 ms); they are not crowned on latency. */
export const metricWinner = (metric: FullSplitMetric): number => {
  const values = FULL_SPLIT.map((r) => r[metric.key]).filter(
    (v): v is number => v !== null && !(metric.key === 'latencyMs' && v === 0),
  )
  return Math.min(...values)
}

export const metricBarPct = (row: FullSplitRow, metric: FullSplitMetric): number => {
  const v = row[metric.key]
  if (v === null) return 0
  if (metric.log) {
    const max = 1263.0
    if (v === 0) return 0
    return Math.min(100, Math.max(6, ((Math.log10(v) - 0.7) / (Math.log10(max) - 0.7)) * 100))
  }
  const max = Math.max(...FULL_SPLIT.map((r) => r[metric.key] ?? 0))
  return max > 0 ? Math.max(2, (v / max) * 100) : 0
}

/* ---------- Charts 2 & 3: 100-row stratified slice vs frontier CLIs ---------- */

export type Stage = 'cold_start' | 'early' | 'mid' | 'late'

export const STAGES: ReadonlyArray<{ id: Stage; label: string; n: number }> = [
  { id: 'cold_start', label: 'cold start', n: 15 },
  { id: 'early', label: 'early', n: 30 },
  { id: 'mid', label: 'mid', n: 35 },
  { id: 'late', label: 'late', n: 20 },
]

export type SliceRow = {
  key: ModelKey
  name: string
  short: string
  group: 'local' | 'frontier'
  n: number
  partial?: boolean
  tokenMae: number
  etaMae: number
  etaMedian: number
  /** Approximate inference FLOPs per query; null for the ~0-FLOP lookups. */
  flopsLo: number | null
  flopsHi: number | null
  stage: Record<Stage, number | null>
}

export const SLICE_100: readonly SliceRow[] = [
  { key: 'typical', name: 'typical median', short: 'typical', group: 'local', n: 100, tokenMae: 4125, etaMae: 107.1, etaMedian: 26.7, flopsLo: null, flopsHi: null, stage: { cold_start: 6920, early: 4784, mid: 4249, late: 821 } },
  { key: 'stats', name: 'stats only', short: 'stats', group: 'local', n: 100, tokenMae: 3863, etaMae: 101.3, etaMedian: 25.9, flopsLo: null, flopsHi: null, stage: { cold_start: 6806, early: 4580, mid: 2923, late: 2225 } },
  { key: 'lite', name: 'lynxhorizon-1 lite', short: 'lite', group: 'local', n: 100, tokenMae: 3699, etaMae: 97.4, etaMedian: 23.0, flopsLo: 1.0e10, flopsHi: 1.0e10, stage: { cold_start: 6452, early: 4476, mid: 3091, late: 1533 } },
  { key: 'flash', name: 'lynxhorizon-1 flash', short: 'flash', group: 'local', n: 100, tokenMae: 4220, etaMae: 105.0, etaMedian: 20.2, flopsLo: 2.656e11, flopsHi: 2.656e11, stage: { cold_start: 7142, early: 5072, mid: 3802, late: 1483 } },
  { key: 'pro1', name: 'lynxhorizon-1 pro ep1', short: 'pro ep1', group: 'local', n: 100, tokenMae: 3461, etaMae: 97.5, etaMedian: 19.8, flopsLo: 9.96e11, flopsHi: 9.96e11, stage: { cold_start: 6070, early: 3789, mid: 3047, late: 1735 } },
  { key: 'pro2', name: 'lynxhorizon-1 pro ep2', short: 'pro ep2', group: 'local', n: 100, tokenMae: 4114, etaMae: 109.9, etaMedian: 33.6, flopsLo: 9.96e11, flopsHi: 9.96e11, stage: { cold_start: 6525, early: 4038, mid: 4342, late: 2022 } },
  { key: 'deepseek', name: 'deepseek-v4.1-flash', short: 'deepseek', group: 'frontier', n: 100, tokenMae: 3370, etaMae: 97.4, etaMedian: 27.1, flopsLo: 1.359e13, flopsHi: 1.359e13, stage: { cold_start: 4962, early: 4537, mid: 2179, late: 2507 } },
  { key: 'kimi', name: 'kimi-k3.1-pro', short: 'kimi', group: 'frontier', n: 100, tokenMae: 3440, etaMae: 99.6, etaMedian: 27.3, flopsLo: 2.893e14, flopsHi: 2.893e14, stage: { cold_start: 5275, early: 4110, mid: 3242, late: 1407 } },
  { key: 'luna', name: 'gpt-6-luna', short: 'luna', group: 'frontier', n: 100, tokenMae: 3842, etaMae: 100.2, etaMedian: 25.8, flopsLo: 8.29e12, flopsHi: 3.109e13, stage: { cold_start: 7292, early: 4868, mid: 3223, late: 801 } },
  { key: 'sonnet', name: 'claude-sonnet-5.5', short: 'sonnet', group: 'frontier', n: 100, tokenMae: 3407, etaMae: 94.5, etaMedian: 22.7, flopsLo: 2.341e13, flopsHi: 7.802e13, stage: { cold_start: 5850, early: 4052, mid: 3298, late: 800 } },
  { key: 'opus', name: 'claude-opus-5.5', short: 'opus*', group: 'frontier', n: 27, partial: true, tokenMae: 3981, etaMae: 81.5, etaMedian: 23.1, flopsLo: 1.015e14, flopsHi: 3.044e14, stage: { cold_start: 3706, early: 4324, mid: null, late: null } },
]

export const STAGE_ROWS = SLICE_100

export const flopsMid = (row: Pick<SliceRow, 'flopsLo' | 'flopsHi'>): number => {
  const lo = row.flopsLo ?? 0
  const hi = row.flopsHi ?? lo
  return Math.sqrt(lo * hi)
}

const STAGE_MAX = 8200

/** Grouped-bar height in percent of the plot for one stage value. */
export const stageBarPct = (value: number | null): number => {
  if (value === null) return 0
  return Math.min(100, (value / STAGE_MAX) * 100)
}

/* ---------- Chart 4: error CDF and band coverage (lite, 5,104 ticks) ---------- */

export const CDF = benchData.cdf as unknown as ReadonlyArray<readonly [number, number]>

export const CDF_STATS = {
  n: 5104,
  mean: 93.1,
  p10: 4.38,
  p25: 10.62,
  p50: 23.81,
  p75: 74.27,
  p90: 226.88,
  p95: 454.06,
  worst: 2965.46,
  etaBand: 0.4414,
  tokBand: 0.5451,
  target: 0.6,
} as const

/* ---------- Chart 5: lynxhorizon-1 pro training loss ---------- */

export const LOSS = {
  steps: 6434,
  epochStep: 3217,
  first: 3.21875,
  last: 0.1435546875,
  raw: benchData.loss.raw as unknown as ReadonlyArray<readonly [number, number]>,
  mean: benchData.loss.mean as unknown as ReadonlyArray<readonly [number, number]>,
} as const

/* ---------- Gallery copy ---------- */

export type ChartId = 'heldout' | 'frontier' | 'stage' | 'tail' | 'loss'

export type ChartMeta = {
  id: ChartId
  tab: string
  title: string
  caption: string
  stat: string
}

export const CHARTS: readonly ChartMeta[] = [
  {
    id: 'heldout',
    tab: 'held-out',
    title: 'The bigger model lost.',
    caption:
      'Full held-out split · 5,104 ticks, 111 sessions, split by session. Mean absolute error, lower is better. Lite wins tokens, steps and median ETA; bars are zero-based (latency is log-spaced).',
    stat: 'Pro used ~100× the compute of lite and still lost on tokens: 4,073 vs 4,028 token MAE. Flash takes 1,231.6 ms per estimate; lite 50.4 ms.',
  },
  {
    id: 'frontier',
    tab: 'FLOPs frontier',
    title: 'Accuracy per FLOP.',
    caption:
      '100-row slice vs frontier CLIs on official harnesses. FLOPs per query = 2 × N_active × (T_in + T_out), log scale; bars are estimated active-parameter ranges.',
    stat: 'Kimi K3.1 Pro spends ~29,000× lite’s FLOPs for a worse median error: 27.3 s vs 23.0 s. Sonnet 5.5 edges lite on mean error by 2.9 s — noise at n=100.',
  },
  {
    id: 'stage',
    tab: 'by turn stage',
    title: 'Early turns hurt most.',
    caption:
      'Mean absolute token error by turn stage on the 100-row slice: cold start n=15, early n=30, mid n=35, late n=20. *Opus 5.5 is partial (n=27, cold start + early only), so no mid or late bars.',
    stat: 'Pro ep1 leads local models on early turns (3,789 vs lite’s 4,476). By late turns Sonnet 5.5 and Luna fall to ~800; lite sits at 1,533.',
  },
  {
    id: 'tail',
    tab: 'error tail',
    title: 'Sharp median, long tail.',
    caption:
      'lynxhorizon-1 lite absolute ETA error across 5,104 held-out ticks (log x). Half land within 23.8 s, yet the mean is 93.1 s — a few long spirals drag it right. Bands miss the 60% target.',
    stat: 'p50 23.8 s, p90 226.9 s, worst held-out miss 2,965 s (~49 min). ETA bands catch 44.1% of outcomes; token bands 54.5%.',
  },
  {
    id: 'loss',
    tab: 'training loss',
    title: 'Loss: 3.22 → 0.14.',
    caption:
      'lynxhorizon-1 pro (RWKV-7 1.5B, rank-16 LoRA) cross-entropy over 6,434 steps and 2 epochs, log y. Faint: per-step loss (sampled); bold: 60-step mean; dashed: epoch 1 → 2 at step 3,217.',
    stat: 'Loss fell from 3.22 to 0.14 across 6,434 steps — and held-out token MAE (4,073) still lost to lite’s 4,028.',
  },
]

/* ---------- Fun technical stats (rotating ticker) ---------- */

export const STAT_ROTATE_MS = 5200

export type TechStat = { label: string; text: string }

export const TECH_STATS: readonly TechStat[] = [
  {
    label: 'compute gap',
    text: 'lite asks ~1e10 FLOPs per query; Kimi K3.1 Pro asks ~2.9e14 — ~29,000× more for a worse median ETA.',
  },
  {
    label: 'latency',
    text: 'lite estimates in 50.4 ms on CPU; pro needs 1,263 ms on GPU. 25× slower, with a worse token MAE.',
  },
  {
    label: 'download size',
    text: 'lite: ~4 MB model (+ ~130 MB embedder on first run). flash: ~0.9 GB. pro: ~3.1 GB of RWKV-7 weights.',
  },
  {
    label: 'heavy tail',
    text: 'Half of held-out ticks land within 23.8 s; the 93.1 s mean is dragged by the tail (p90 226.9 s, worst 2,965 s).',
  },
  {
    label: 'band honesty',
    text: 'Bands cover 44.1% of ETA outcomes and 54.5% of token outcomes — shy of the 60% target. The report says so.',
  },
  {
    label: 'trace budget',
    text: 'Each estimate compresses the session to a bounded summary: 312 uncached trace tokens in, whole-file dumps out.',
  },
  {
    label: 'how it counts',
    text: 'No direct seconds: ETA = remaining_tokens / live_tok_per_s + remaining_steps × live_tool_s.',
  },
  {
    label: 'step error',
    text: 'Lite also wins step MAE: 5.74 steps vs 6.57 for pro (1.5B) and 8.15 for flash (0.4B).',
  },
  {
    label: 'model shapes',
    text: 'flash: 24 layers, 1,024 dim, 4k ctx. pro: 24 layers, 2,048 dim, 8k ctx. Rank-16 LoRA, bf16, merged to .pth.',
  },
  {
    label: 'held-out split',
    text: '5,104 held-out ticks from 111 sessions, split by session. ~77% of test ticks came from one developer’s logs.',
  },
  {
    label: 'design choice',
    text: 'The direct-seconds ablation scores 91.3 s mean ETA error vs lite’s 93.1 s — yet work-then-convert still wins on transfer.',
  },
]
