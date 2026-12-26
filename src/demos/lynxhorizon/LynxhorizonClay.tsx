import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { deckMotion } from '../../deck/motion'
import { LOGOS } from '../../logos'
import { COPY } from '../../panel/copy'
import { SAMPLES, type Renderer } from './renderer'
import { computeText, LYNXPACE_URL, MODELS, missText, REPORT_URL } from './scale'
import { newScene, pose, stepScene, type View } from './scene'
import { pick, START, TABS, tick, touch, type Mode } from './tabs'
import { EXAMPLE, formatEta, trip } from './timeline'
import { giveBack, takePicture } from './warm'
import './clay.css'

const SAY: ReactNode[] = [
  'lynxhorizon-1 reads the log your agent already writes and predicts how much work is left. This is lite, the smallest of three. It runs on a laptop CPU.',
  'Volume is compute per guess. Kimi burns about 29,000 times what lynxhorizon lite does.',
  'Height is the typical miss, in seconds. lynxhorizon lite keeps up with almost none of the compute.',
  <>
    <a href={LYNXPACE_URL} target="_blank" rel="noreferrer">
      Lynxpace
    </a>{' '}
    is the app that runs lynxhorizon. It puts a live countdown in your terminal while Claude Code, Codex and others work.
    <code>npx lynxpace --demo</code>
  </>,
]

/** The numbers in the picture, as text. */
const NUMBERS = [
  null,
  `Estimated compute per guess. ${MODELS.map((m) => `${m.long}: ${computeText(m.compute)}`).join('. ')}.`,
  `Median miss on the 100-row test. ${MODELS.map((m) => `${m.name}: ${missText(m.miss)}`).join('. ')}.`,
  `${EXAMPLE}: starts at 2m 45s, the tests fail and add 24 seconds, then it finishes.`,
]

/** Below this quality the picture gets visibly soft. */
const MIN_QUALITY = 0.55
/** Frames without movement before the full-size picture is worth making: a drag pauses for one or two. */
const SETTLE_FRAMES = 6

/** lynxhorizon's whole panel body: the sidebar and the stage, over one clay world. */
export function LynxhorizonClay() {
  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const labels = useRef<Array<HTMLDivElement | null>>([])
  const countdown = useRef<HTMLDivElement>(null)
  const plainEta = useRef<HTMLElement>(null)
  const plainNote = useRef<HTMLSpanElement>(null)
  const plainBar = useRef<HTMLElement>(null)
  const tabs = useRef(START)
  const scene = useRef(newScene())
  const redraw = useRef(true)
  const drag = useRef<[number, number] | null>(null)
  const [mode, setMode] = useState<Mode>(0)
  const [plain, setPlain] = useState(false)
  const [slowStart, setSlowStart] = useState(false)

  useEffect(() => {
    const box = root.current!
    const stageEl = stage.current!
    let canvas: HTMLCanvasElement | null = null
    let renderer: Renderer | null = null
    let view: View | null = null
    let dpr = 0
    let raf = 0
    let last = 0
    let dirty = 2
    let quality = 1
    let frameMs = 1000 / 60
    let drawn = false
    let failed = false
    let shown = false
    let waiting = 0
    let still = 0
    let onScreen = typeof IntersectionObserver !== 'function'

    const measure = () => {
      const stacked = stageEl.offsetTop > 0
      const top = stacked ? stageEl.offsetTop : 0
      const width = box.offsetWidth
      const height = box.offsetHeight - top
      if (!width || height <= 0) return
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      view = { width, height, stacked, stageX: stacked ? 0 : stageEl.offsetLeft }
      if (canvas) {
        canvas.style.top = `${top}px`
        canvas.style.height = `${height}px`
      }
      renderer?.resize(width, height, dpr)
      dirty = 2
      drawn = false
    }

    const fallBack = () => {
      failed = true
      canvas?.removeEventListener('webglcontextlost', fallBack)
      renderer?.dispose()
      renderer = null
      canvas?.remove()
      setPlain(true)
    }

    /** One picture: the clay, then the labels standing on it. */
    const draw = (q: number, restart: boolean) => {
      if (!renderer?.ready()) return
      if (dpr !== Math.min(window.devicePixelRatio || 1, 2)) measure()
      if (!view) return
      const p = pose(scene.current, view)
      renderer.draw(p.uniforms, q, restart)
      drawn = true
      if (!shown) {
        shown = true
        canvas!.style.visibility = ''
        setSlowStart(false)
      }
      p.labels.forEach((l, i) => {
        const el = labels.current[i]
        if (!el) return
        const kind = l.column ? 'column' : 'lump'
        if (el.dataset.kind !== kind) {
          el.dataset.kind = kind
          el.firstElementChild!.textContent = l.value
          el.lastElementChild!.textContent = l.name
        }
        // Where the panel is narrow a long name wraps inside its own column.
        el.style.maxWidth = l.column && view!.stacked ? `${Math.floor(p.columnGap) - 4}px` : ''
        el.style.opacity = String(l.opacity)
        el.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-50%,${l.below ? '9px' : '-50%'})`
      })
      const big = countdown.current!
      const value = formatEta(p.countdown.eta)
      if (big.firstElementChild!.textContent !== value) big.firstElementChild!.textContent = value
      if (big.lastElementChild!.textContent !== p.countdown.note) big.lastElementChild!.textContent = p.countdown.note
      big.style.opacity = String(p.countdown.opacity)
      big.style.transform = `translate(${p.countdown.x.toFixed(1)}px,${p.countdown.y.toFixed(1)}px) translate(-50%,-50%)`
    }

    const writePlain = () => {
      if (!plainEta.current) return
      const run = trip(scene.current.run)
      const value = formatEta(run.eta)
      if (plainEta.current.textContent !== value) plainEta.current.textContent = value
      if (plainNote.current!.textContent !== run.note) plainNote.current!.textContent = run.note
      plainBar.current!.style.transform = `scaleX(${run.progress.toFixed(3)})`
    }

    /** On the first frame in view: takes the warmed renderer if there is one (see warm.ts). */
    const start = () => {
      try {
        const picture = takePicture()
        canvas = picture.canvas
        renderer = picture.renderer
        canvas.setAttribute('aria-hidden', 'true')
        // A canvas with nothing drawn on it yet is black: keep it out of sight until the first picture.
        canvas.style.visibility = 'hidden'
        host.current!.append(canvas)
        canvas.addEventListener('webglcontextlost', fallBack)
        measure()
        renderer.resize(view?.width ?? 1, view?.height ?? 1, dpr || 1)
      } catch (err) {
        console.warn('[lynxhorizon] picture off:', err)
        fallBack()
      }
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const raw = last ? now - last : 0
      last = now
      if (!renderer && !failed) start()
      try {
        // While the deck is being thrown this is under a cover, or leaving: one picture is enough.
        if (deckMotion.busy) {
          if (!drawn) draw(1, true)
          return
        }
        const dt = Math.min(0.04, Math.max(0, raw / 1000))
        // The automatic move is timed by the clock, and only once there is something to look at.
        const next = shown || failed ? tick(tabs.current, Math.min(0.25, raw / 1000)) : tabs.current
        if (next.mode !== tabs.current.mode) setMode(next.mode)
        tabs.current = next
        let moving = stepScene(scene.current, next.mode, dt)
        if (redraw.current) moving += 1
        redraw.current = false
        if (!renderer) return writePlain()
        if (!renderer.ready()) {
          // A first visit compiles the shader for a few seconds: show the plain version meanwhile.
          waiting += dt
          if (waiting > 0.6) setSlowStart(true)
          return writePlain()
        }
        if (moving > 0.004) dirty = 2
        const changed = dirty > 0
        if (changed) dirty--
        still = changed ? 0 : still + 1
        if (!changed && (still < SETTLE_FRAMES || renderer.samples() >= SAMPLES || renderer.samples() === 0)) return
        // A machine that can't hold the frame rate while things move gets a smaller picture.
        if (changed && raw > 0 && raw < 200) {
          frameMs += (raw - frameMs) * 0.1
          if (frameMs > 19 && quality > MIN_QUALITY) {
            quality = Math.max(MIN_QUALITY, quality - 0.15)
            frameMs = 1000 / 60
          }
        }
        draw(changed ? quality : 1, changed)
      } catch (err) {
        console.warn('[lynxhorizon] picture off:', err)
        fallBack()
      }
    }

    const wake = () => {
      if (onScreen && !document.hidden) {
        if (raf) return
        last = 0
        dirty = 2
        raf = requestAnimationFrame(frame)
      } else {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    measure()

    // Resizing clears the canvas, so draw again at once rather than show a black frame.
    const resized = () => {
      measure()
      if (shown) draw(quality, true)
    }
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(resized) : null
    sizes?.observe(box)
    sizes?.observe(stageEl)
    const seen =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            ([e]) => {
              onScreen = e.intersectionRatio >= 0.3
              wake()
            },
            { threshold: [0, 0.3] },
          )
        : null
    seen?.observe(stageEl)
    document.addEventListener('visibilitychange', wake)
    wake()

    return () => {
      cancelAnimationFrame(raf)
      sizes?.disconnect()
      seen?.disconnect()
      document.removeEventListener('visibilitychange', wake)
      canvas?.removeEventListener('webglcontextlost', fallBack)
      if (renderer && !shown) giveBack({ canvas: canvas!, renderer })
      else renderer?.dispose()
      canvas?.remove()
    }
  }, [])

  const choose = (next: Mode) => {
    tabs.current = pick(tabs.current, next)
    if (next === 3) scene.current.run = 0
    scene.current.yawTo = 0
    redraw.current = true
    setMode(next)
  }

  const onPointerDown = (e: ReactPointerEvent) => {
    drag.current = [e.clientX, scene.current.yawTo]
    tabs.current = touch(tabs.current)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: ReactPointerEvent) => {
    const s = scene.current
    if (drag.current) s.yawTo = Math.max(-0.7, Math.min(0.7, drag.current[1] - (e.clientX - drag.current[0]) * 0.004))
    const r = e.currentTarget.getBoundingClientRect()
    s.lookTo = [((e.clientX - r.left) / r.width - 0.5) * 1.1, ((e.clientY - r.top) / r.height - 0.5) * 0.4]
  }
  const rest = () => {
    scene.current.lookTo = [0, 0]
  }
  const onPointerUp = (e: ReactPointerEvent) => {
    drag.current = null
    // A finger leaves no cursor behind to look at.
    if (e.pointerType !== 'mouse') rest()
  }

  return (
    <div ref={root} className="lxc" data-mode={mode} data-plain={plain || slowStart || undefined}>
      <div ref={host} className="lxc-canvas" />
      <div className="lxc-side">
        <p className="panel-hook">{COPY.lynxhorizon.hook}</p>
        <div className="lxc-tabs" role="group" aria-label="What to look at">
          {TABS.map((name, i) => (
            <button key={name} type="button" aria-pressed={mode === i} onClick={() => choose(i as Mode)}>
              {name}
            </button>
          ))}
        </div>
        <div className="lxc-say" aria-live="polite">
          <p>{SAY[mode]}</p>
          {NUMBERS[mode] && <p className="sr-only">{NUMBERS[mode]}</p>}
        </div>
        <p className="lxc-foot">
          Compute is estimated. Full method in the{' '}
          <a href={REPORT_URL} target="_blank" rel="noreferrer">
            technical report
          </a>
          .
        </p>
      </div>
      {/* Sideways drags turn the clay, so they don't also switch panels; vertical ones still scroll. */}
      <div
        ref={stage}
        className="lxc-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={rest}
        onTouchStart={(e) => e.stopPropagation()}
      >
        <div className="lxc-labels" aria-hidden="true">
          {MODELS.map((m, i) => (
            <div key={m.name} ref={(el) => void (labels.current[i] = el)} className="lxc-label">
              <b />
              <span />
            </div>
          ))}
          <div ref={countdown} className="lxc-label lxc-label--big">
            <b />
            <span />
          </div>
        </div>
        {(plain || slowStart) && <Plain mode={mode} eta={plainEta} note={plainNote} bar={plainBar} />}
      </div>
    </div>
  )
}

type PlainProps = {
  mode: Mode
  eta: React.RefObject<HTMLElement>
  note: React.RefObject<HTMLSpanElement>
  bar: React.RefObject<HTMLElement>
}

/** Without WebGL: the same comparisons, to the same scale, in plain HTML. */
function Plain({ mode, eta, note, bar }: PlainProps) {
  const Logo = LOGOS.lynxhorizon
  const most = Math.max(...MODELS.map((m) => m.compute))
  const worst = Math.max(...MODELS.map((m) => m.miss))
  return (
    <div className="lxc-plain" aria-hidden="true">
      {mode === 0 && (
        <div className="lxc-plain-model">
          <Logo size={120} />
          <b>lynxhorizon lite</b>
          <span>The smallest of three. Runs on a laptop CPU.</span>
        </div>
      )}
      {mode === 1 && (
        <ul className="lxc-plain-bars">
          {MODELS.map((m) => (
            <li key={m.name}>
              <span>{m.long}</span>
              <b>{computeText(m.compute)}</b>
              <i style={{ width: `${(m.compute / most) * 100}%` }} />
            </li>
          ))}
        </ul>
      )}
      {mode === 2 && (
        <ul className="lxc-plain-columns">
          {MODELS.map((m) => (
            <li key={m.name}>
              <b>{missText(m.miss)}</b>
              <i style={{ height: `${(m.miss / worst) * 70}%` }} />
              <span>{m.name}</span>
            </li>
          ))}
        </ul>
      )}
      {mode === 3 && (
        <div className="lxc-plain-run">
          <b ref={eta}>{formatEta(trip(0).eta)}</b>
          <span ref={note}>{EXAMPLE}</span>
          <div>
            <i ref={bar} />
          </div>
        </div>
      )}
    </div>
  )
}
