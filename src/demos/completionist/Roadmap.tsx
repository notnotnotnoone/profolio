import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import raw from './roadmap.json'
import { consumeWheel } from './roadmapScroll'
import './roadmap.css'

type Release = { version: string; status: string; title: string; date?: string; highways: string[]; tasks: number }
const data = raw as { highways: Array<{ id: string; title: string }>; releases: Release[] }

const LEFT = 90
const WIDTH = { sign: 168, dot: 28 }
const FIRST = data.releases[0]?.version
const isSign = (v: string) => v === FIRST || v.endsWith('.0')
const isPatch = (r: Release) => !isSign(r.version)

type Stop = { r: Release; x: number; w: number }

function layout(): { stops: Stop[]; total: number } {
  let x = LEFT
  const stops = data.releases.map((r) => {
    const w = isPatch(r) ? WIDTH.dot : WIDTH.sign
    const s = { r, x, w }
    x += w
    return s
  })
  return { stops, total: x + LEFT }
}

const TICKER =
  'ROADWORK AHEAD · 2.2.0 NEXT · 3.0.0 BROWSER LANE OPENS · LEFT LANE CLOSED · MERGE RIGHT · '

export function Roadmap() {
  const rootRef = useRef<HTMLDivElement>(null)
  const { stops, total } = useMemo(layout, [])
  const [pos, setPos] = useState(0)
  const [max, setMax] = useState(0)
  const [dragging, setDragging] = useState(false)
  const posRef = useRef(0)
  const maxRef = useRef(0)
  const drag = useRef<{ x: number; start: number; id: number } | null>(null)

  const move = useCallback((next: number) => {
    posRef.current = next
    setPos(next)
  }, [])

  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const measure = () => {
      maxRef.current = Math.max(0, total - el.clientWidth)
      setMax(maxRef.current)
      if (posRef.current > maxRef.current) move(maxRef.current)
    }
    measure()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [total, move])

  // Native non-passive listener so preventDefault works; the page only scrolls on once the road ends.
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const res = consumeWheel(posRef.current, maxRef.current, e.deltaX, e.deltaY)
      if (res.consumed) {
        e.preventDefault()
        e.stopPropagation()
        move(res.pos)
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [move])

  // Pause the ticker while the tab is hidden.
  useEffect(() => {
    const sync = () => rootRef.current?.toggleAttribute('data-paused', document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    drag.current = { x: e.clientX, start: posRef.current, id: e.pointerId }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setDragging(true)
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    move(Math.min(maxRef.current, Math.max(0, d.start - (e.clientX - d.x))))
  }
  function endDrag(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === e.pointerId) drag.current = null
    setDragging(false)
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.key === 'ArrowRight' ? 160 : e.key === 'ArrowLeft' ? -160 : e.key === 'Home' ? -Infinity : e.key === 'End' ? Infinity : 0
    if (!step) return
    e.preventDefault()
    e.stopPropagation()
    move(Math.min(maxRef.current, Math.max(0, posRef.current + step)))
  }

  return (
    <div
      ref={rootRef}
      className={`roadmap${dragging ? ' roadmap--drag' : ''}`}
      data-scroll-owner
      role="group"
      tabIndex={0}
      aria-label="Completionist release roadmap. Scroll, drag or use arrow keys to travel along the highway."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
    >
      <i className="rivet rivet--tl" aria-hidden="true" />
      <i className="rivet rivet--tr" aria-hidden="true" />
      <i className="rivet rivet--bl" aria-hidden="true" />
      <i className="rivet rivet--br" aria-hidden="true" />
      <div className="roadmap-track" style={{ width: total, transform: `translateX(${-pos}px)` }}>
        <div className="roadmap-road" aria-hidden="true" />
        {stops.map(({ r, x, w }) =>
          isPatch(r) ? (
            <span key={r.version} className="roadmap-dot" data-status={r.status} style={{ left: x + w / 2 }} title={`${r.version} · ${r.title}`} />
          ) : (
            <figure key={r.version} className="roadmap-exit" data-status={r.status} style={{ left: x, width: w - 12 }}>
              <span className="roadmap-post" aria-hidden="true" />
              <figcaption>
                <b>EXIT {r.version}</b>
                <span>{r.title}</span>
                <em>
                  {r.highways.map((h) => (
                    <i key={h} className={`lane lane--${h}`} title={data.highways.find((x) => x.id === h)?.title} />
                  ))}
                </em>
              </figcaption>
            </figure>
          ),
        )}
      </div>
      <div className="roadmap-ticker" aria-hidden="true">
        <div>
          <span>{TICKER.repeat(4)}</span>
          <span>{TICKER.repeat(4)}</span>
        </div>
      </div>
      <span className="roadmap-hint" aria-hidden="true">{max > 0 && pos < max ? 'drag / scroll →' : 'end of road'}</span>
    </div>
  )
}
