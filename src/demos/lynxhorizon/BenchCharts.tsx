import {
  CDF,
  CDF_STATS,
  FULL_SPLIT,
  FULL_SPLIT_METRICS,
  LOSS,
  MODEL_COLORS,
  SLICE_100,
  STAGES,
  flopsMid,
  metricBarPct,
  metricWinner,
  type ChartId,
  type FullSplitRow,
  type ModelKey,
  type SliceRow,
} from './benchmarks'

/* ========================================================================== */
/* 1. Full held-out split — small multiples in an HTML scorecard               */
/* ========================================================================== */

const formatMetric = (value: number | null, digits: number) =>
  value === null
    ? '—'
    : value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

function FullSplitChart() {
  return (
    <>
      <div className="lx-chart-scroll">
        <table className="lx-score">
          <caption className="lx-sr-only">
            Full held-out split, 5,104 ticks from 111 sessions. Mean absolute error for token, step and ETA,
            median ETA error, and milliseconds per estimate.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="lx-score-model">
                model
              </th>
              {FULL_SPLIT_METRICS.map((m) => (
                <th key={m.key} scope="col">
                  {m.label}
                  {m.log ? <span className="lx-score-th-note"> log</span> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FULL_SPLIT.map((row: FullSplitRow) => {
              const hero = row.key === 'lite'
              return (
                <tr key={row.key} data-hero={hero ? 'true' : undefined}>
                  <th scope="row">
                    <i className="lx-swatch" style={{ background: MODEL_COLORS[row.key] }} aria-hidden="true" />
                    {row.name}
                  </th>
                  {FULL_SPLIT_METRICS.map((m) => {
                    const value = row[m.key]
                    const win = value !== null && value === metricWinner(m)
                    const lookup = m.key === 'latencyMs' && value === 0
                    return (
                      <td key={m.key} data-win={win ? 'true' : undefined}>
                        <span className="lx-score-val">
                          {formatMetric(value, m.digits)}
                          {lookup ? (
                            <sup title="lookup table, no model inference">°</sup>
                          ) : null}
                        </span>
                        <span className="lx-score-bar" aria-hidden="true">
                          <i style={{ width: `${metricBarPct(row, m)}%`, background: MODEL_COLORS[row.key] }} />
                        </span>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="lx-chart-note">
        <b>°</b> lookup table, no model inference (0.0 ms). ms / est: lite and baselines on CPU, flash &amp; pro on
        CUDA. Lowest value per column is cobalt; direct-seconds is an ETA-only ablation.
      </p>
    </>
  )
}

/* ========================================================================== */
/* 2. Inference-compute Pareto frontier (100-row slice)                        */
/* ========================================================================== */

const PARETO_POINTS = SLICE_100.filter((r): r is SliceRow & { flopsLo: number; flopsHi: number } => r.flopsLo !== null && r.flopsHi !== null)

type ParetoKey = 'etaMedian' | 'etaMae'

const PARETO_PANELS: ReadonlyArray<{
  key: ParetoKey
  title: string
  x0: number
  x1: number
  yLo: number
  yHi: number
  ticks: number[]
  tickSide: 'left' | 'right'
}> = [
  { key: 'etaMedian', title: 'median ETA error (s) · lower is better', x0: 48, x1: 322, yLo: 18, yHi: 29, ticks: [20, 22, 24, 26, 28], tickSide: 'left' },
  { key: 'etaMae', title: 'mean ETA error (s) · lower is better', x0: 388, x1: 646, yLo: 78, yHi: 112, ticks: [80, 90, 100, 110], tickSide: 'right' },
]

const PARETO_TOP = 32
const PARETO_BOT = 204
const PARETO_LOG_LO = 9.9
const PARETO_LOG_HI = 14.55

type LabelSpec = { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }

const PARETO_LABELS: Record<ParetoKey, Partial<Record<ModelKey, LabelSpec>>> = {
  etaMedian: {
    lite: { dx: 8, dy: 4, anchor: 'start' },
    flash: { dx: -8, dy: 4, anchor: 'end' },
    pro1: { dx: 8, dy: 4, anchor: 'start' },
    deepseek: { dx: 0, dy: -9, anchor: 'middle' },
    luna: { dx: 0, dy: 16, anchor: 'middle' },
    sonnet: { dx: 0, dy: 17, anchor: 'middle' },
    opus: { dx: -6, dy: -8, anchor: 'end' },
    kimi: { dx: -8, dy: 4, anchor: 'end' },
  },
  etaMae: {
    lite: { dx: 8, dy: 4, anchor: 'start' },
    flash: { dx: -8, dy: -3, anchor: 'end' },
    pro1: { dx: -8, dy: 15, anchor: 'end' },
    luna: { dx: 0, dy: -9, anchor: 'middle' },
    deepseek: { dx: -6, dy: 17, anchor: 'end' },
    sonnet: { dx: 0, dy: 16, anchor: 'middle' },
    kimi: { dx: -8, dy: -4, anchor: 'end' },
    opus: { dx: -8, dy: -7, anchor: 'end' },
  },
}

function paretoSteps(key: ParetoKey) {
  const pts = PARETO_POINTS.filter((r) => !r.partial)
    .map((r) => ({ x: flopsMid(r), y: r[key] }))
    .sort((a, b) => a.x - b.x)
  const front: Array<{ x: number; y: number }> = []
  let best = Infinity
  for (const p of pts) {
    if (p.y < best) {
      front.push(p)
      best = p.y
    }
  }
  return front
}

function ParetoChart() {
  const xFor = (panel: (typeof PARETO_PANELS)[number], flops: number) => {
    const t = (Math.log10(flops) - PARETO_LOG_LO) / (PARETO_LOG_HI - PARETO_LOG_LO)
    return panel.x0 + t * (panel.x1 - panel.x0)
  }
  const yFor = (panel: (typeof PARETO_PANELS)[number], value: number) =>
    PARETO_BOT - ((value - panel.yLo) / (panel.yHi - panel.yLo)) * (PARETO_BOT - PARETO_TOP)

  return (
    <>
      <div className="lx-chart-scroll">
        <svg
          className="lx-chart-svg"
          viewBox="0 0 680 252"
          role="img"
          aria-label="Inference-compute Pareto frontier. On a 100-row slice, FLOPs per query on a log scale versus median and mean ETA error. Lite sits at 1e10 FLOPs with 23.0 seconds median and 97.4 seconds mean error. Flash and pro ep1 extend the median frontier to 20.2 and 19.8 seconds. On mean error only Claude Sonnet 5.5 edges lite, at 94.5 seconds and about 4e13 FLOPs."
        >
          {PARETO_PANELS.map((panel) => {
            const front = paretoSteps(panel.key)
            const frontPath = front
              .map((p, i) => `${i === 0 ? 'M' : 'H'}${xFor(panel, p.x).toFixed(1)} ${i === 0 ? '' : 'V'}${yFor(panel, p.y).toFixed(1)}`)
              .join(' ')
            return (
              <g key={panel.key}>
                <text className="lx-c-title" x={panel.x0} y={15}>
                  {panel.title}
                </text>
                {panel.ticks.map((t) => {
                  const y = yFor(panel, t)
                  return (
                    <g key={t}>
                      <line className="lx-c-grid" x1={panel.x0} x2={panel.x1} y1={y} y2={y} />
                      <text
                        className="lx-c-tick"
                        x={panel.tickSide === 'left' ? panel.x0 - 6 : panel.x1 + 6}
                        y={y + 3}
                        textAnchor={panel.tickSide === 'left' ? 'end' : 'start'}
                      >
                        {t}
                      </text>
                    </g>
                  )
                })}
                {[10, 11, 12, 13, 14].map((dec) => {
                  const x = xFor(panel, 10 ** dec)
                  return (
                    <g key={dec}>
                      <line className="lx-c-grid lx-c-grid--v" x1={x} x2={x} y1={PARETO_TOP} y2={PARETO_BOT} />
                      {dec % 2 === 0 ? (
                        <text className="lx-c-tick" x={x} y={222} textAnchor="middle">
                          {`1e${dec}`}
                        </text>
                      ) : null}
                    </g>
                  )
                })}
                <line className="lx-c-axis" x1={panel.x0} x2={panel.x1} y1={PARETO_BOT} y2={PARETO_BOT} />
                <line className="lx-c-axis" x1={panel.x0} x2={panel.x0} y1={PARETO_TOP} y2={PARETO_BOT} />

                {/* Pareto step line over full 100-row runs */}
                <path className="lx-c-front" d={frontPath} />

                {PARETO_POINTS.map((row) => {
                  const color = MODEL_COLORS[row.key]
                  const xm = xFor(panel, flopsMid(row))
                  const y = yFor(panel, row[panel.key])
                  const ranged = row.flopsHi > row.flopsLo * 1.01
                  const xLo = xFor(panel, row.flopsLo)
                  const xHi = xFor(panel, row.flopsHi)
                  const label = PARETO_LABELS[panel.key][row.key]
                  return (
                    <g key={row.key}>
                      {ranged ? (
                        <>
                          <line x1={xLo} x2={xHi} y1={y} y2={y} stroke={color} strokeWidth={3.2} strokeLinecap="round" opacity={0.9} />
                          <line x1={xLo} x2={xLo} y1={y - 4} y2={y + 4} stroke={color} strokeWidth={1.4} />
                          <line x1={xHi} x2={xHi} y1={y - 4} y2={y + 4} stroke={color} strokeWidth={1.4} />
                        </>
                      ) : null}
                      {row.partial ? (
                        <path
                          d={`M${xm} ${y - 5.4} L${xm + 4.8} ${y} L${xm} ${y + 5.4} L${xm - 4.8} ${y} Z`}
                          fill="var(--lx-card)"
                          stroke={color}
                          strokeWidth={1.8}
                        />
                      ) : ranged ? (
                        <path
                          d={`M${xm} ${y - 5} L${xm + 4.4} ${y} L${xm} ${y + 5} L${xm - 4.4} ${y} Z`}
                          fill={color}
                          stroke="var(--lx-card)"
                          strokeWidth={1}
                        />
                      ) : (
                        <circle cx={xm} cy={y} r={4.4} fill={color} stroke="var(--lx-card)" strokeWidth={1} />
                      )}
                      {label ? (
                        <text
                          className={row.key === 'lite' ? 'lx-c-lab lx-c-lab--hero' : 'lx-c-lab'}
                          x={xm + label.dx}
                          y={y + label.dy}
                          textAnchor={label.anchor}
                        >
                          {row.short}
                        </text>
                      ) : null}
                    </g>
                  )
                })}
              </g>
            )
          })}
          <text className="lx-c-axis-title" x={680 / 2} y={244} textAnchor="middle">
            inference FLOPs per query · 2 × N_active × (T_in + T_out) · log scale
          </text>
        </svg>
      </div>
      <ul className="lx-legend lx-legend--keys">
        <li>
          <i className="lx-key lx-key--front" aria-hidden="true" /> pareto frontier (full runs)
        </li>
        <li>
          <i className="lx-key lx-key--range" aria-hidden="true" /> active-param range (closed models)
        </li>
        <li>
          <i className="lx-key lx-key--partial" aria-hidden="true" /> hollow = partial run (opus n=27)
        </li>
        <li>typical &amp; stats (~0 FLOPs) omitted</li>
      </ul>
    </>
  )
}

/* ========================================================================== */
/* 3. Error by turn stage (100-row slice)                                      */
/* ========================================================================== */

const STAGE_W = 680
const STAGE_TOP = 28
const STAGE_BOT = 206
const STAGE_X0 = 48
const STAGE_X1 = 664
const STAGE_Y_MAX = 8200
const STAGE_TICKS = [0, 2000, 4000, 6000, 8000]

function StageChart() {
  const groupW = (STAGE_X1 - STAGE_X0) / STAGES.length
  const barStep = 12
  const barW = 9.5
  const split = 3.5
  const startOffset = -(10 * barStep + barW + split) / 2
  const yFor = (value: number) => STAGE_BOT - (value / STAGE_Y_MAX) * (STAGE_BOT - STAGE_TOP)

  return (
    <>
      <div className="lx-chart-scroll">
        <svg
          className="lx-chart-svg"
          viewBox="0 0 680 250"
          role="img"
          aria-label="Grouped bars of mean absolute token error by turn stage on the 100-row slice. Cold start n=15, early n=30, mid n=35, late n=20. Error is highest at cold start and falls toward late turns for every model. On early turns, pro ep1 leads local models at 3,789 token MAE; on late turns Sonnet 5.5 and Luna are near 800 while lite is 1,533."
        >
          <defs>
            <pattern id="lx-stage-hatch" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="4.5" height="4.5" fill="#f1e8d8" />
              <line x1="0" y1="0" x2="0" y2="4.5" stroke={MODEL_COLORS.opus} strokeWidth="1.8" />
            </pattern>
          </defs>
          <text className="lx-c-title" x={STAGE_X0} y={15}>
            mean token MAE · lower is better
          </text>
          {STAGE_TICKS.map((t) => {
            const y = yFor(t)
            return (
              <g key={t}>
                <line className="lx-c-grid" x1={STAGE_X0} x2={STAGE_X1} y1={y} y2={y} />
                <text className="lx-c-tick" x={STAGE_X0 - 6} y={y + 3} textAnchor="end">
                  {t === 0 ? '0' : `${t / 1000}k`}
                </text>
              </g>
            )
          })}
          {STAGES.map((stage, g) => {
            const gx0 = STAGE_X0 + g * groupW
            const center = gx0 + groupW / 2
            return (
              <g key={stage.id}>
                {g > 0 ? <line className="lx-c-grid lx-c-grid--v" x1={gx0} x2={gx0} y1={STAGE_TOP} y2={STAGE_BOT} /> : null}
                {SLICE_100.map((row, i) => {
                  const value = row.stage[stage.id]
                  if (value === null) return null
                  const x = center + startOffset + i * barStep + (i >= 6 ? split : 0)
                  const y = yFor(value)
                  return (
                    <rect
                      key={row.key}
                      x={x}
                      y={y}
                      width={barW}
                      height={STAGE_BOT - y}
                      fill={row.partial ? 'url(#lx-stage-hatch)' : MODEL_COLORS[row.key]}
                      stroke={row.partial ? MODEL_COLORS.opus : 'none'}
                      strokeWidth={row.partial ? 1 : 0}
                    />
                  )
                })}
                <text className="lx-c-tick lx-c-tick--stage" x={center} y={226} textAnchor="middle">
                  {stage.label}
                </text>
                <text className="lx-c-tick lx-c-tick--n" x={center} y={240} textAnchor="middle">
                  {`n=${stage.n}`}
                </text>
              </g>
            )
          })}
          <line className="lx-c-axis" x1={STAGE_X0} x2={STAGE_X1} y1={STAGE_BOT} y2={STAGE_BOT} />
          <line className="lx-c-axis" x1={STAGE_X0} x2={STAGE_X0} y1={STAGE_TOP} y2={STAGE_BOT} />
        </svg>
      </div>
      <ul className="lx-legend lx-legend--models" aria-label="Models in the stage chart">
        {SLICE_100.map((row) => (
          <li key={row.key}>
            <i
              className={`lx-swatch${row.partial ? ' lx-swatch--hatch' : ''}`}
              style={row.partial ? { borderColor: MODEL_COLORS[row.key] } : { background: MODEL_COLORS[row.key] }}
              aria-hidden="true"
            />
            {row.name.replace('lynxhorizon-1 ', '')}
            {row.partial ? ' (partial)' : ''}
          </li>
        ))}
      </ul>
    </>
  )
}

/* ========================================================================== */
/* 4. Lite error CDF + quantile band coverage (5,104 held-out ticks)           */
/* ========================================================================== */

const TAIL_W = 680
const TAIL_TOP = 30
const TAIL_BOT = 204
const CDF_X0 = 48
const CDF_X1 = 444
const CDF_LOG_LO = -1
const CDF_LOG_HI = Math.log10(3000)
const COV_X0 = 486
const COV_X1 = 664

function TailChart() {
  const xFor = (seconds: number) => {
    const t = (Math.log10(seconds) - CDF_LOG_LO) / (CDF_LOG_HI - CDF_LOG_LO)
    return CDF_X0 + t * (CDF_X1 - CDF_X0)
  }
  const yFor = (pct: number) => TAIL_BOT - (pct / 100) * (TAIL_BOT - TAIL_TOP)
  const curvePath = CDF.map(([s, pct], i) => `${i === 0 ? 'M' : 'L'}${xFor(s).toFixed(1)} ${yFor(pct).toFixed(1)}`).join(' ')
  const areaPath = `${curvePath} L${CDF_X1} ${TAIL_BOT} L${CDF_X0} ${TAIL_BOT} Z`
  const meanX = xFor(CDF_STATS.mean)

  const marks: ReadonlyArray<{ x: number; y: number; label: string; dx: number; dy: number; anchor: 'start' | 'end' }> = [
    { x: xFor(CDF_STATS.p50), y: yFor(50), label: 'p50 23.8s', dx: -7, dy: -5, anchor: 'end' },
    { x: xFor(CDF_STATS.p75), y: yFor(75), label: 'p75 74.3s', dx: 12, dy: 14, anchor: 'start' },
    { x: xFor(CDF_STATS.p90), y: yFor(90), label: 'p90 226.9s', dx: 7, dy: 14, anchor: 'start' },
  ]
  const covBars: ReadonlyArray<{ cx: number; pct: number; label: string; color: string }> = [
    { cx: COV_X0 + 46, pct: CDF_STATS.etaBand * 100, label: 'ETA band', color: MODEL_COLORS.lite },
    { cx: COV_X0 + 132, pct: CDF_STATS.tokBand * 100, label: 'token band', color: MODEL_COLORS.pro1 },
  ]
  const covY = (pct: number) => TAIL_BOT - (pct / 100) * (TAIL_BOT - TAIL_TOP)

  return (
    <>
      <div className="lx-chart-scroll">
        <svg
          className="lx-chart-svg"
          viewBox="0 0 680 238"
          role="img"
          aria-label="Left: CDF of lynxhorizon-1 lite absolute ETA error on 5,104 held-out ticks, log x. p50 is 23.8 seconds, p75 74.3 seconds, p90 226.9 seconds, mean 93.1 seconds. Right: band coverage bars: ETA band covers 44.1 percent of outcomes and token band 54.5 percent, both below the 60 percent nominal target."
        >
          <text className="lx-c-title" x={CDF_X0} y={15}>
            lite error CDF · 5,104 held-out ticks
          </text>
          {[0, 25, 50, 75, 100].map((t) => {
            const y = yFor(t)
            return (
              <g key={t}>
                <line className="lx-c-grid" x1={CDF_X0} x2={CDF_X1} y1={y} y2={y} />
                <text className="lx-c-tick" x={CDF_X0 - 6} y={y + 3} textAnchor="end">
                  {`${t}%`}
                </text>
              </g>
            )
          })}
          {[1, 10, 100, 1000].map((t) => {
            const x = xFor(t)
            return (
              <g key={t}>
                <line className="lx-c-grid lx-c-grid--v" x1={x} x2={x} y1={TAIL_TOP} y2={TAIL_BOT} />
                <text className="lx-c-tick" x={x} y={222} textAnchor="middle">
                  {`${t}s`}
                </text>
              </g>
            )
          })}
          <line className="lx-c-axis" x1={CDF_X0} x2={CDF_X1} y1={TAIL_BOT} y2={TAIL_BOT} />
          <line className="lx-c-axis" x1={CDF_X0} x2={CDF_X0} y1={TAIL_TOP} y2={TAIL_BOT} />

          <path d={areaPath} fill={MODEL_COLORS.lite} opacity={0.1} />
          <path d={curvePath} fill="none" stroke={MODEL_COLORS.lite} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />

          {marks.map((m) => (
            <g key={m.label}>
              <line className="lx-c-guide" x1={CDF_X0} x2={m.x} y1={m.y} y2={m.y} />
              <line className="lx-c-guide" x1={m.x} x2={m.x} y1={m.y} y2={TAIL_BOT} />
              <circle cx={m.x} cy={m.y} r={3.2} fill={MODEL_COLORS.lite} stroke="var(--lx-card)" strokeWidth={1} />
              <text className="lx-c-lab" x={m.x + m.dx} y={m.y + m.dy} textAnchor={m.anchor}>
                {m.label}
              </text>
            </g>
          ))}

          <line className="lx-c-mean" x1={meanX} x2={meanX} y1={TAIL_TOP} y2={TAIL_BOT} />
          <text className="lx-c-mean-label" x={meanX + 6} y={TAIL_BOT - 30}>
            mean 93.1s
          </text>

          <text className="lx-c-title" x={COV_X0} y={15}>
            band coverage
          </text>
          <line className="lx-c-target" x1={COV_X0} x2={COV_X1} y1={covY(60)} y2={covY(60)} />
          <text className="lx-c-lab" x={COV_X0} y={covY(60) - 5} textAnchor="start">
            60% target
          </text>
          {covBars.map((b) => {
            const y = covY(b.pct)
            return (
              <g key={b.label}>
                <rect x={b.cx - 26} y={y} width={52} height={TAIL_BOT - y} fill={b.color} />
                <text className="lx-c-bar-val" x={b.cx} y={y + 15} textAnchor="middle">
                  {`${b.pct.toFixed(1)}%`}
                </text>
                <text className="lx-c-tick" x={b.cx} y={222} textAnchor="middle">
                  {b.label}
                </text>
              </g>
            )
          })}
          <line className="lx-c-axis" x1={COV_X0} x2={COV_X1} y1={TAIL_BOT} y2={TAIL_BOT} />
        </svg>
      </div>
      <p className="lx-chart-note">
        p10 / p25 / p50 / p75 / p90 / p95: 4.4 / 10.6 / 23.8 / 74.3 / 226.9 / 454.1 s · mean 93.1 s · worst 2,965 s.
      </p>
    </>
  )
}

/* ========================================================================== */
/* 5. lynxhorizon-1 pro training loss                                          */
/* ========================================================================== */

const LOSS_W = 680
const LOSS_TOP = 28
const LOSS_BOT = 194
const LOSS_X0 = 50
const LOSS_X1 = 664
const LOSS_Y_LO = 0.1
const LOSS_Y_HI = 5

function LossChart() {
  const xFor = (step: number) => LOSS_X0 + (step / LOSS.steps) * (LOSS_X1 - LOSS_X0)
  const yFor = (loss: number) => {
    const t = (Math.log10(loss) - Math.log10(LOSS_Y_LO)) / (Math.log10(LOSS_Y_HI) - Math.log10(LOSS_Y_LO))
    return LOSS_BOT - t * (LOSS_BOT - LOSS_TOP)
  }
  const pathFor = (points: ReadonlyArray<readonly [number, number]>) =>
    points.map(([step, loss], i) => `${i === 0 ? 'M' : 'L'}${xFor(step).toFixed(1)} ${yFor(loss).toFixed(1)}`).join(' ')
  const epochX = xFor(LOSS.epochStep)
  const endX = xFor(LOSS.steps - 1)
  const endY = yFor(LOSS.last)

  return (
    <>
      <div className="lx-chart-scroll">
        <svg
          className="lx-chart-svg"
          viewBox="0 0 680 234"
          role="img"
          aria-label="Training loss curve for lynxhorizon-1 pro over 6,434 steps and 2 epochs, log y axis. Loss falls from 3.22 at step 0 to 0.14 at the final step. The epoch 1 to 2 boundary is at step 3,217."
        >
          {[0.1, 0.2, 0.5, 1, 2, 5].map((t) => {
            const y = yFor(t)
            return (
              <g key={t}>
                <line className="lx-c-grid" x1={LOSS_X0} x2={LOSS_X1} y1={y} y2={y} />
                <text className="lx-c-tick" x={LOSS_X0 - 6} y={y + 3} textAnchor="end">
                  {t}
                </text>
              </g>
            )
          })}
          {[0, LOSS.epochStep, LOSS.steps].map((t) => {
            const x = xFor(t)
            return (
              <g key={t}>
                <line className="lx-c-grid lx-c-grid--v" x1={x} x2={x} y1={LOSS_TOP} y2={LOSS_BOT} />
                <text className="lx-c-tick" x={x} y={210} textAnchor={t === 0 ? 'start' : t === LOSS.steps ? 'end' : 'middle'}>
                  {t.toLocaleString('en-US')}
                </text>
              </g>
            )
          })}
          <line className="lx-c-axis" x1={LOSS_X0} x2={LOSS_X1} y1={LOSS_BOT} y2={LOSS_BOT} />
          <line className="lx-c-axis" x1={LOSS_X0} x2={LOSS_X0} y1={LOSS_TOP} y2={LOSS_BOT} />

          <path d={pathFor(LOSS.raw)} fill="none" stroke={MODEL_COLORS.pro1} strokeWidth={0.7} opacity={0.28} strokeLinejoin="round" />
          <path d={pathFor(LOSS.mean)} fill="none" stroke={MODEL_COLORS.pro1} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={LOSS_X0} cy={yFor(LOSS.first)} r={2.8} fill={MODEL_COLORS.pro1} />
          <circle cx={endX} cy={endY} r={2.8} fill={MODEL_COLORS.pro1} />

          <line className="lx-c-epoch" x1={epochX} x2={epochX} y1={LOSS_TOP} y2={LOSS_BOT} />
          <text className="lx-c-lab" x={epochX + 8} y={LOSS_TOP + 10} textAnchor="start">
            epoch 1 → 2
          </text>
          <text className="lx-c-lab lx-c-lab--hero" x={LOSS_X0 + 7} y={yFor(LOSS.first) - 6} textAnchor="start">
            3.22
          </text>
          <text className="lx-c-lab lx-c-lab--hero" x={endX - 6} y={endY + 13} textAnchor="end">
            0.14
          </text>
          <text className="lx-c-axis-title" x={(LOSS_X0 + LOSS_X1) / 2} y={228} textAnchor="middle">
            training step · cross-entropy loss (log scale)
          </text>
        </svg>
      </div>
      <ul className="lx-legend lx-legend--keys">
        <li>
          <i className="lx-key lx-key--raw" aria-hidden="true" /> per-step loss (sampled every 20 steps)
        </li>
        <li>
          <i className="lx-key lx-key--mean" aria-hidden="true" /> 60-step rolling mean
        </li>
        <li>
          <i className="lx-key lx-key--epoch" aria-hidden="true" /> epoch 1 → 2 boundary (step 3,217)
        </li>
        <li>6,434 steps · 2 epochs · rank-16 LoRA on RWKV-7 1.5B</li>
      </ul>
    </>
  )
}

/* ========================================================================== */

export function ChartBody({ id }: { id: ChartId }) {
  switch (id) {
    case 'heldout':
      return <FullSplitChart />
    case 'frontier':
      return <ParetoChart />
    case 'stage':
      return <StageChart />
    case 'tail':
      return <TailChart />
    case 'loss':
      return <LossChart />
  }
}
