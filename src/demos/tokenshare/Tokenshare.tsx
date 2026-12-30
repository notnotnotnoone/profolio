import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { suiteMotion } from '../../deck/motion'
import { covered } from '../../gl/covered'
import { apportion, PEOPLE, PINS, planWeeks, PLANS, squadWeeks, tally, WEEKS, weekRange, whose, your, yearOf, type Tally } from './data'
import { printFloor } from './floor'
import { advance, cancelAutoplay, isSharing, setLimit, share, startModel, zoom, type Model } from './model'
import { Plain } from './Plain'
import { createRenderer, SAMPLES, type Renderer } from './renderer'
import { camera, hitWeek, newScene, project, retarget, stepScene, WEEK_X, type Camera } from './scene'
import './tokenshare.css'

/** Resolution never goes past this many device px per CSS px. */
const MAX_DPR = 1.5
/** Below this share of full resolution the picture gets visibly soft. */
const MIN_QUALITY = 0.55
/** Still frames before the full-size picture is worth making. */
const SETTLE_FRAMES = 6
/** Ctrl + wheel travel that counts as a pinch. */
const PINCH = 40

/** The autoplay runs once per visit. */
let autoplayed = false
export const resetAutoplay = () => {
  autoplayed = false
}

type Live = {
  model: Model
  /** Set by the picture's effect: the camera of the last frame, or null without a picture. */
  cam: Camera | null
  plain: boolean
  /** Pointer in stage px, or null when away. */
  pointer: [number, number] | null
  /** Week picked from the keyboard. */
  picked: number | null
  /** Something changed that the picture has not been asked about yet. */
  nudge: boolean
}

/** Numbers for the tiles and the headline, from whichever year is on screen. */
function headline(t: Tally, m: Model, z: number) {
  const squad = squadWeeks(t)
  const one = planWeeks(t, m.plan)
  const deleted = squad[PLANS] + (one[PLANS] - squad[PLANS]) * z
  const tiles = PEOPLE.map((_, k) => {
    if (!m.near) return { value: String(squad[k]), unit: 'weeks' }
    if (k === m.plan) return { value: String(one[k]), unit: 'weeks' }
    const limit = m.limits[m.plan][k]
    return limit ? { value: `${Math.round(limit * 100)}%`, unit: '' } : { value: 'Off', unit: '' }
  })
  return { deleted, tiles }
}

function sayText(m: Model): string {
  const on = isSharing(m)
  if (m.near)
    return on
      ? `Friends now fill the gaps in ${your(m.plan)} plan. Drag a friend’s tile to set their weekly limit. Example year.`
      : `Each sheet is one week of ${your(m.plan)} plan. Color is what got used. Clear is what went to waste. Example year.`
  return on
    ? 'TokenShare lets friends use what’s left of your plan, on limits you set. Click a plan to zoom in. Example year.'
    : 'Five friends each pay for an AI plan. Whatever they don’t use is gone at the weekly reset. Example year.'
}

/** The picture in words, for screen readers. */
function summaryText(m: Model, t: Tally): string {
  const on = isSharing(m) ? 'Sharing.' : 'Not sharing.'
  if (!m.near) {
    const n = squadWeeks(t)
    const used = PEOPLE.map((p, k) => `${p.name} ${n[k]}`).join(', ')
    return `Example year. ${on} ${n[PLANS]} of ${PLANS * WEEKS} weeks of AI wasted across five plans. Weeks used: ${used}.`
  }
  const n = planWeeks(t, m.plan)
  const used = PEOPLE.map((p, k) => (n[k] || k === m.plan ? `${p.name} ${n[k]}` : null)).filter(Boolean)
  return `Example year. ${on} ${whose(m.plan)} plan: ${n[PLANS]} of ${WEEKS} weeks wasted. Weeks used: ${used.join(', ')}.`
}

/** Who used what in one week (in % of it), or in one plan's year (in weeks). */
function cardRows(m: Model, t: Tally, year: Float32Array, r: number, week: number) {
  const full = m.near ? 100 : WEEKS
  const parts = m.near
    ? PEOPLE.map((_, k) => year[(r * WEEKS + week) * PLANS + k] * 100)
    : t.used[r]
  const n = apportion([...parts, full - parts.reduce((a, b) => a + b, 0)], full)
  const unit = m.near ? '%' : ' wk'
  const order = [r, ...PEOPLE.map((_, k) => k).filter((k) => k !== r)]
  return {
    title: m.near ? weekRange(week) : `${whose(r)} plan`,
    rows: order.filter((k) => n[k] || k === r).map((k) => ({ who: k, text: `${n[k]}${unit}` })),
    deleted: `${n[PLANS]}${unit}`,
  }
}

/** TokenShare's stage: five plans, a year each, and what changes when they are shared. */
export function Tokenshare() {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const big = useRef<HTMLSpanElement>(null)
  const values = useRef<Array<HTMLElement | null>>([])
  const card = useRef<HTMLDivElement>(null)
  const pins = useRef<Array<HTMLDivElement | null>>([])
  const back = useRef<HTMLButtonElement>(null)
  const zoomers = useRef<Array<HTMLButtonElement | null>>([])
  const [model, setModel] = useState(() => startModel(!autoplayed))
  const [plain, setPlain] = useState(false)
  const [slowStart, setSlowStart] = useState(false)
  const [week, setWeek] = useState(0)
  const live = useRef<Live>({ model, cam: null, plain: false, pointer: null, picked: null, nudge: true })

  const year = useMemo(() => yearOf(model.limits), [model.limits])
  const totals = useMemo(() => tally(year), [year])
  const flat = plain || slowStart

  /** Every change goes through here, so the frame loop and React never disagree. */
  const apply = (next: Model) => {
    if (next.auto === 2) autoplayed = true
    if (next === live.current.model) return
    live.current.model = next
    live.current.nudge = true
    setModel(next)
  }
  const applyRef = useRef(apply)
  applyRef.current = apply

  const act = (change: (m: Model) => Model) => apply(change(cancelAutoplay(live.current.model)))

  const goTo = (plan: number | null) => {
    const from = live.current.model.plan
    // A tile's button goes away as its plan is entered: carry the keyboard with it.
    const held = root.current?.contains(document.activeElement)
    live.current.picked = null
    act((m) => zoom(m, plan))
    if (held) requestAnimationFrame(() => (plan === null ? zoomers.current[from] : back.current)?.focus({ preventScroll: true }))
  }
  const goRef = useRef(goTo)
  goRef.current = goTo

  const write = (deleted: number, tiles: ReturnType<typeof headline>['tiles']) => {
    const text = String(Math.max(0, Math.round(deleted)))
    if (big.current && big.current.textContent !== text) big.current.textContent = text
    tiles.forEach((tile, k) => {
      const el = values.current[k]
      if (!el) return
      const [value, unit] = el.children
      if (value.textContent !== tile.value) value.textContent = tile.value
      if (unit.textContent !== tile.unit) unit.textContent = tile.unit
    })
  }
  const writeRef = useRef(write)
  writeRef.current = write
  const latest = useRef({ totals, year })
  latest.current = { totals, year }

  // Without a picture counting toward them (and before the first one), the numbers are simply the new ones.
  useLayoutEffect(() => {
    if (live.current.cam) return
    const h = headline(totals, model, model.near ? 1 : 0)
    write(h.deleted, h.tiles)
  })

  useEffect(() => {
    const box = root.current!
    const host = stage.current!
    const scene = newScene()
    let canvas: HTMLCanvasElement | null = null
    let renderer: Renderer | null = null
    let raf = 0
    let last = 0
    let age = 0
    let failed = false
    let shown = false
    let gone = false
    let waiting = 0
    let still = 0
    let quality = 1
    let frameMs = 1000 / 60
    let onScreen = typeof IntersectionObserver !== 'function'
    let retargeted: Model['limits'] | null = null
    let cardKey = ''
    let width = 0
    let height = 0
    let dirty = true

    const measure = () => {
      width = host.offsetWidth
      height = host.offsetHeight
      dirty = true
    }
    const ratio = (q: number) => Math.min(window.devicePixelRatio || 1, MAX_DPR) * q

    const fallBack = () => {
      failed = true
      canvas?.removeEventListener('webglcontextlost', fallBack)
      renderer?.dispose()
      renderer = null
      canvas?.remove()
      live.current.cam = null
      live.current.plain = true
      if (card.current) card.current.dataset.on = 'false'
      pins.current.forEach((p) => p && (p.style.opacity = '0'))
      setPlain(true)
    }

    const print = () => {
      if (!renderer || gone) return
      try {
        renderer.floor(printFloor())
        dirty = true
      } catch (err) {
        console.warn('[tokenshare] floor print off:', err)
      }
    }

    const start = () => {
      try {
        canvas = document.createElement('canvas')
        canvas.setAttribute('aria-hidden', 'true')
        // A canvas with nothing drawn on it yet is black: keep it out of sight until the first picture.
        canvas.style.visibility = 'hidden'
        renderer = createRenderer(canvas)
        canvas.addEventListener('webglcontextlost', fallBack)
        host.prepend(canvas)
        measure()
        print()
        // Again once Geist has arrived.
        void document.fonts?.load('600 40px Geist').then(print, () => {})
      } catch (err) {
        console.warn('[tokenshare] picture off:', err)
        fallBack()
      }
    }

    const reveal = () => {
      if (shown) return
      shown = true
      canvas!.style.visibility = ''
      setSlowStart(false)
    }

    /** Pointer, card, pins and numbers: everything that rides on the picture. */
    const overlay = (cam: Camera, m: Model, hot: readonly [number, number] | null) => {
      const k = card.current
      if (k) {
        k.dataset.on = String(!!hot)
        host.style.cursor = hot && !m.near ? 'zoom-in' : ''
        if (hot) {
          const [r, i] = hot
          const data = cardRows(m, latest.current.totals, latest.current.year, r, i)
          const key = JSON.stringify(data)
          if (key !== cardKey) {
            cardKey = key
            k.replaceChildren(
              el('h4', data.title),
              ...data.rows.map((row) => {
                const p = el('p', PEOPLE[row.who].name)
                p.prepend(el('i'))
                p.append(el('b', row.text))
                p.style.setProperty('--c', PEOPLE[row.who].color)
                return p
              }),
              el('p', 'Wasted', el('b', data.deleted)),
            )
          }
          const at = m.near ? project(cam, [WEEK_X[i], cam.HT, cam.RZ[r]]) : (live.current.pointer ?? [0, 0])
          const x = Math.max(8, Math.min(cam.width - 194, at[0] + 26))
          const y = Math.max(8, Math.min(cam.height - k.offsetHeight - 104, at[1] - 60))
          k.style.transform = `translate(${x}px,${y}px)`
        }
      }
      const showPins = m.near && m.plan === 0 && scene.z > 0.93 && !hot
      pins.current.forEach((p, j) => {
        if (!p) return
        const at = project(cam, [WEEK_X[PINS[j][0]], cam.HT, cam.RZ[0]])
        p.style.transform = `translate(${at[0]}px,${at[1] - 74}px)`
        p.style.opacity = showPins ? '1' : '0'
      })
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const raw = last ? now - last : 0
      last = now
      if (!renderer && !failed) start()
      try {
        const busy = suiteMotion.busy
        // While the deck is being thrown this is under a cover, or leaving: one picture is enough.
        if (busy && (shown || failed)) return
        const dt = Math.min(0.033, Math.max(0, raw / 1000))

        // The autoplay is timed by the clock, and only once there is something to look at.
        if (!busy && !covered.now && (shown || failed)) {
          const m = live.current.model
          if (m.auto !== 2 || m.ramp) {
            const seen = Math.min(0.1, raw / 1000)
            age += seen
            applyRef.current(advance(m, seen, age))
          }
        }
        if (failed || !renderer) return

        const m = live.current.model
        if (retargeted !== m.limits) {
          retargeted = m.limits
          // Not the memoised year: React may not have rendered this change yet.
          retarget(scene, yearOf(m.limits), m.stagger)
        }
        if (!renderer.ready()) {
          // Compiling the shader takes a moment: show the plain version meanwhile.
          waiting += dt
          if (waiting > 1.5) setSlowStart(true)
          return
        }
        if (busy) {
          // The one still picture: everything standing, nothing moving.
          scene.rise = 1
          scene.cur.set(scene.tgt)
          scene.z = m.near ? 1 : 0
        }

        const p = live.current.pointer
        const tiltX = p && width ? p[0] / width - 0.5 : 0
        const tiltY = p && height ? p[1] / height - 0.5 : 0
        let cam = camera(scene, m.plan, width, height)
        const picked = m.near ? live.current.picked : null
        const settledZoom = Math.abs(scene.z - (m.near ? 1 : 0)) <= 0.05
        const hot: [number, number] | null =
          picked !== null ? [m.plan, picked] : p && settledZoom ? hitWeek(cam, p[0], p[1], m.near, m.plan) : null
        let moving = stepScene(scene, { near: m.near, plan: m.plan, hot, pointer: [tiltX, tiltY] }, dt)
        if (live.current.nudge) moving += 1
        live.current.nudge = false
        cam = camera(scene, m.plan, width, height)
        live.current.cam = cam
        overlay(cam, m, hot)

        const changed = dirty || moving > 0.012
        dirty = false
        // Numbers count along with the picture, and land exactly on the new ones.
        const settled = !changed
        if (settled) scene.cur.set(scene.tgt)
        const h = headline(tally(scene.cur), m, Math.max(0, Math.min(1, settled ? (m.near ? 1 : 0) : scene.z)))
        writeRef.current(h.deleted * scene.rise, h.tiles)

        still = changed ? 0 : still + 1
        if (!changed && (still < SETTLE_FRAMES || renderer.samples() >= SAMPLES)) return
        // A machine that can't hold the frame rate while things move gets a smaller picture.
        if (changed && shown && raw > 0 && raw < 200) {
          frameMs += (raw - frameMs) * 0.1
          if (frameMs > 19 && quality > MIN_QUALITY) {
            quality = Math.max(MIN_QUALITY, quality - 0.15)
            frameMs = 1000 / 60
          }
        }
        renderer.draw(cam, scene.texels, ratio(changed ? quality : 1), changed)
        reveal()
      } catch (err) {
        console.warn('[tokenshare] picture off:', err)
        fallBack()
      }
    }

    const wake = () => {
      if (onScreen && !document.hidden) {
        if (raf) return
        last = 0
        dirty = true
        raf = requestAnimationFrame(frame)
      } else {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    // A trackpad pinch (or ctrl + wheel) zooms; a plain scroll is left alone.
    let pinch = 0
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      e.stopPropagation()
      pinch = Math.max(-60, Math.min(60, pinch - e.deltaY))
      const m = live.current.model
      const p = live.current.pointer
      if (pinch > PINCH && !m.near) {
        const under = live.current.cam && p ? hitWeek(live.current.cam, p[0], p[1], false, 0) : null
        goRef.current(under ? under[0] : 0)
        pinch = 0
      } else if (pinch < -PINCH && m.near) {
        goRef.current(null)
        pinch = 0
      } else applyRef.current(cancelAutoplay(m))
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !live.current.model.near || !onScreen) return
      const t = e.target as Node
      if (t !== document.body && !box.closest('.panel')?.contains(t)) return
      e.preventDefault()
      goRef.current(null)
    }

    measure()
    const sizes =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            measure()
            // Resizing clears the canvas, so draw again at once rather than show a black frame.
            if (shown && renderer) renderer.draw(camera(scene, live.current.model.plan, width, height), scene.texels, ratio(quality), true)
          })
        : null
    sizes?.observe(host)
    const seen =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            (looks) => {
              onScreen = looks[looks.length - 1].intersectionRatio >= 0.3
              wake()
            },
            { threshold: [0, 0.3] },
          )
        : null
    seen?.observe(host)
    document.addEventListener('visibilitychange', wake)
    box.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    wake()

    return () => {
      gone = true
      cancelAnimationFrame(raf)
      sizes?.disconnect()
      seen?.disconnect()
      document.removeEventListener('visibilitychange', wake)
      box.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      canvas?.removeEventListener('webglcontextlost', fallBack)
      renderer?.dispose()
      renderer = null
      canvas?.remove()
      live.current.cam = null
    }
  }, [])

  const sharing = isSharing(model)
  const point = (e: { clientX: number; clientY: number; currentTarget: Element }) => {
    const r = e.currentTarget.getBoundingClientRect()
    live.current.pointer = [e.clientX - r.left, e.clientY - r.top]
    live.current.picked = null
  }
  const away = () => {
    live.current.pointer = null
  }

  return (
    <div
      ref={root}
      className="tks"
      data-near={model.near || undefined}
      data-plain={flat || undefined}
      onPointerDownCapture={() => apply(cancelAutoplay(live.current.model))}
      onKeyDownCapture={() => apply(cancelAutoplay(live.current.model))}
    >
      <div
        ref={stage}
        className="tks-stage"
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={away}
        onClick={(e) => {
          const cam = live.current.cam
          if (!cam || model.near) return
          const r = e.currentTarget.getBoundingClientRect()
          const hit = hitWeek(cam, e.clientX - r.left, e.clientY - r.top, false, 0)
          if (hit) goTo(hit[0])
        }}
      >
        {flat && <Plain near={model.near} plan={model.plan} year={year} tally={totals} onZoom={goTo} />}
      </div>

      <div className="tks-head" aria-hidden="true">
        <span ref={big} className="tks-number" />
        <p>
          {model.near ? `weeks of ${your(model.plan)}` : 'weeks of AI'}
          <br />
          {model.near ? 'plan wasted' : 'wasted'}
        </p>
      </div>
      <p className="tks-say">{sayText(model)}</p>
      <p className="sr-only" aria-live="polite">
        {summaryText(model, totals)}
      </p>

      <button ref={back} type="button" className="tks-back" onClick={() => goTo(null)}>
        All five plans
      </button>

      {PINS.map(([i, title, what], j) => (
        <div key={i} ref={(el) => void (pins.current[j] = el)} className="tks-pin" aria-hidden="true">
          <b>{title}</b>
          <br />
          {what}
        </div>
      ))}
      <div ref={card} className="tks-card" aria-hidden="true" data-on="false" />

      {model.near && (
        <label className="tks-week">
          <span>{`Week ${week + 1}: ${weekRange(week)}`}</span>
          <input
            type="range"
            min={1}
            max={WEEKS}
            value={week + 1}
            aria-label={`Browse ${your(model.plan)} weeks`}
            aria-valuetext={weekText(model, year, week)}
            onFocus={() => {
              live.current.picked = week
              live.current.nudge = true
            }}
            onBlur={() => {
              live.current.picked = null
              live.current.nudge = true
            }}
            onChange={(e) => {
              const i = Number(e.target.value) - 1
              setWeek(i)
              live.current.picked = i
              live.current.nudge = true
            }}
          />
        </label>
      )}

      <div className="tks-bar">
        {PEOPLE.map((p, k) => {
          const own = model.near && k === model.plan
          const limit = model.near ? model.limits[model.plan][k] : 0
          const style = { '--c': p.color, '--v': model.near && !own ? limit / 0.5 : 1 } as CSSProperties
          return (
            <div key={p.name} className="tks-tile" data-own={own || undefined} style={style}>
              <u />
              <span>{p.name}</span>
              <b ref={(el) => void (values.current[k] = el)}>
                <span />
                <small />
              </b>
              {!model.near && (
                <button ref={(el) => void (zoomers.current[k] = el)} type="button" aria-label={`Zoom in to ${your(k)} plan`} onClick={() => goTo(k)} />
              )}
              {model.near && !own && (
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={Math.round(limit * 100)}
                  aria-label={`${whose(k)} weekly limit on ${your(model.plan)} plan, percent`}
                  onChange={(e) => act((m) => setLimit(m, k, Number(e.target.value) / 100))}
                />
              )}
            </div>
          )
        })}
        <button type="button" className="tks-share" onClick={() => act((m) => share(m, !isSharing(m)))}>
          {sharing ? 'Stop sharing' : 'Share'}
        </button>
      </div>
    </div>
  )
}

function el(tag: string, text?: string, child?: Node): HTMLElement {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (child) node.append(child)
  return node
}

function weekText(m: Model, year: Float32Array, week: number): string {
  const parts = PEOPLE.map((_, k) => year[(m.plan * WEEKS + week) * PLANS + k] * 100)
  const n = apportion([...parts, 100 - parts.reduce((a, b) => a + b, 0)], 100)
  const used = PEOPLE.map((p, k) => (n[k] || k === m.plan ? `${p.name} ${n[k]}%` : null)).filter(Boolean)
  return `${weekRange(week)}. ${used.join(', ')}, wasted ${n[PLANS]}%.`
}
