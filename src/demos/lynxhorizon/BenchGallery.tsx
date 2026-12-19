import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { CHARTS, STAT_ROTATE_MS, TECH_STATS } from './benchmarks'
import { ChartBody } from './BenchCharts'

export type BenchGalleryProps = {
  index: number
  onChange: (next: number) => void
}

/** Cycles through all five benchmark charts with tabs, arrows or ← / → on the tabs, plus a rotating stat ticker. */
export function BenchGallery({ index, onChange }: BenchGalleryProps) {
  const [statIndex, setStatIndex] = useState(0)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const count = CHARTS.length
  const active = CHARTS[index]
  const stat = TECH_STATS[statIndex]

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return
      setStatIndex((i) => (i + 1) % TECH_STATS.length)
    }, STAT_ROTATE_MS)
    return () => window.clearInterval(id)
  }, [])

  const cycle = (delta: number) => onChange((index + delta + count) % count)

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null
    if (e.key === 'ArrowRight') next = (index + 1) % count
    else if (e.key === 'ArrowLeft') next = (index - 1 + count) % count
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = count - 1
    if (next === null) return
    e.preventDefault()
    e.stopPropagation()
    onChange(next)
    tabRefs.current[next]?.focus()
  }

  return (
    <div className="lx-bench">
      <div className="lx-fig-tabs" role="tablist" aria-label="Benchmark charts" onKeyDown={onTabKey}>
        {CHARTS.map((chart, i) => (
          <button
            key={chart.id}
            id={`lx-tab-${chart.id}`}
            ref={(el) => {
              tabRefs.current[i] = el
            }}
            type="button"
            role="tab"
            className="lx-fig-tab"
            aria-selected={i === index}
            aria-controls="lx-chart-panel"
            tabIndex={i === index ? 0 : -1}
            onClick={() => onChange(i)}
          >
            <span className="lx-fig-tab-no" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span>{chart.tab}</span>
          </button>
        ))}
      </div>

      <article
        className="lx-fig-card"
        id="lx-chart-panel"
        role="tabpanel"
        aria-labelledby={`lx-tab-${active.id}`}
        tabIndex={0}
      >
        <div className="lx-fig-bar">
          <p className="lx-fig-bar-label">
            chart {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')} · {active.tab}
          </p>
          <div className="lx-fig-nav" role="group" aria-label="Cycle benchmark charts">
            <button type="button" className="lx-fig-arrow" aria-label="Previous chart" onClick={() => cycle(-1)}>
              ←
            </button>
            <span className="lx-fig-count" aria-live="polite">
              {String(index + 1).padStart(2, '0')}/{String(count).padStart(2, '0')}
            </span>
            <button type="button" className="lx-fig-arrow" aria-label="Next chart" onClick={() => cycle(1)}>
              →
            </button>
          </div>
        </div>

        <div className="lx-fig-body" key={active.id}>
          <ChartBody id={active.id} />
        </div>

        <div className="lx-fig-notes">
          <p className="lx-fig-caption">{active.caption}</p>
          <p className="lx-fig-stat">
            <span className="lx-fig-stat-tag" aria-hidden="true">
              †
            </span>
            <span>{active.stat}</span>
          </p>
        </div>
      </article>

      <aside className="lx-ticker" aria-label="Fun technical stats">
        <span className="lx-ticker-tag">
          fun stat {String(statIndex + 1).padStart(2, '0')}/{TECH_STATS.length}
        </span>
        <p className="lx-ticker-text" key={statIndex}>
          <b>{stat.label}</b> — {stat.text}
        </p>
        <button
          type="button"
          className="lx-ticker-next"
          onClick={() => setStatIndex((i) => (i + 1) % TECH_STATS.length)}
        >
          next ↻
        </button>
      </aside>
    </div>
  )
}
