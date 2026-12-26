import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { deckMotion } from '../../deck/motion'
import { COPY } from '../../panel/copy'
import { ensureFontsLink } from '../../panel/fonts'
import { THEMES } from '../../panel/themes'
import { action, advance, COPY_BY_BEAT, failure, nameState, press, START, wipe, type Action, type Beat } from './beats'
import { digitRows } from './digits'
import { OTHER_SERVICES, PROVIDERS } from './providers'
import recording from './recording.json'
import { createRenderer, type Renderer } from './renderer'
import type { Recording } from './types'
import './picture.css'

const FONTS = ["600 66px 'Geist Mono'", "800 66px 'Geist Mono'", "600 66px 'Geist'"]
/** A font that never answers must not hold the story back. */
const FONT_WAIT_MS = 2500

async function loadFonts(): Promise<void> {
  if (!document.fonts) return
  const loaded = ensureFontsLink(THEMES.flexrouter.fontsHref!).then(() => Promise.all(FONTS.map((f) => document.fonts.load(f))))
  await Promise.race([loaded.catch(() => undefined), new Promise((r) => setTimeout(r, FONT_WAIT_MS))])
}

/** Position of `el` inside `root`, ignoring transforms (the panel is stretched while the deck moves). */
function offsetIn(el: HTMLElement, root: HTMLElement) {
  let x = 0
  let y = 0
  for (let n: HTMLElement | null = el; n && n !== root; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft
    y += n.offsetTop
  }
  return { x, y }
}

type Shown = { beat: Beat; action: Action; failed: number | null }
const FIRST: Shown = { beat: 0, action: null, failed: null }

/** flexrouter's whole panel body: the sidebar and the stage, under one picture made of digits. */
export function FlexrouterPicture() {
  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const names = useRef<Array<HTMLSpanElement | null>>([])
  const limits = useRef<Array<HTMLSpanElement | null>>([])
  const timeline = useRef(START)
  const [shown, setShown] = useState(FIRST)
  const [plain, setPlain] = useState(false)

  const show = () => {
    const tl = timeline.current
    const fail = failure(tl)
    const next: Shown = { beat: tl.beat, action: action(tl), failed: fail?.down ? fail.provider : null }
    setShown((was) => (was.beat === next.beat && was.action === next.action && was.failed === next.failed ? was : next))
  }

  useEffect(() => {
    const box = root.current!
    const stageEl = stage.current!
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    host.current!.append(canvas)

    let renderer: Renderer | null = null
    let ready = false
    let dead = false
    let raf = 0
    let last = 0
    let time = 20
    let dpr = 0
    let end = -0.12
    let drawn = false
    let onScreen = typeof IntersectionObserver !== 'function'

    const fallBack = () => {
      renderer?.dispose()
      renderer = null
      canvas.remove()
      setPlain(true)
    }

    const measure = () => {
      const width = canvas.offsetWidth
      const height = canvas.offsetHeight
      if (!renderer || !width || !height) return
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      const stageX = stageEl.offsetLeft
      end = stageX ? -stageX / (width - stageX) - 0.05 : -0.12
      renderer.resize({
        width,
        height,
        dpr,
        stageX,
        names: names.current.map((el) => {
          const at = offsetIn(el!, box)
          return { x: at.x + el!.offsetWidth, y: (at.y + el!.offsetHeight / 2) / height }
        }),
        textRight: Math.max(...limits.current.map((el) => offsetIn(el!, box).x + el!.offsetWidth)),
      })
      drawn = false
    }

    const draw = () => {
      if (!renderer) return
      if (dpr !== Math.min(window.devicePixelRatio || 1, 2)) measure()
      const tl = timeline.current
      const front = wipe(tl, end)
      const fail = failure(tl)
      renderer.draw({
        time,
        wipe: front.position,
        wipeDir: front.dir,
        kick: front.kick,
        state: tl.beat,
        prevState: tl.from,
        weights: PROVIDERS.map((_, i) => (fail?.provider === i ? fail.share : 1)),
        red: PROVIDERS.map((_, i) => (fail?.provider === i ? fail.red : 0)),
      })
      drawn = true
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = last ? Math.min(100, Math.max(0, now - last)) : 0
      last = now
      // While the deck is being thrown this is under a cover, or leaving: one picture is enough.
      if (deckMotion.busy) {
        if (!drawn) draw()
        return
      }
      time += dt / 1000
      timeline.current = advance(timeline.current, dt)
      show()
      draw()
    }

    const wake = () => {
      if (ready && onScreen && !document.hidden) {
        if (raf) return
        last = 0
        raf = requestAnimationFrame(tick)
      } else {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(() => (measure(), draw())) : null
    const seen =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            ([e]) => {
              onScreen = e.intersectionRatio >= 0.5
              wake()
            },
            { threshold: 0.5 },
          )
        : null
    const fontArrived = () => renderer?.repaint()

    void loadFonts().then(() => {
      if (dead) return
      try {
        renderer = createRenderer(canvas, digitRows(recording as Recording, PROVIDERS.map((p) => p.id)), PROVIDERS.map((p) => p.color))
        measure()
      } catch (err) {
        console.warn('[flexrouter] picture off:', err)
        fallBack()
      }
      canvas.addEventListener('webglcontextlost', fallBack)
      for (const el of [box, ...names.current, ...limits.current]) sizes?.observe(el!)
      seen?.observe(stageEl)
      document.fonts?.addEventListener?.('loadingdone', fontArrived)
      document.addEventListener('visibilitychange', wake)
      ready = true
      wake()
    })

    return () => {
      dead = true
      cancelAnimationFrame(raf)
      sizes?.disconnect()
      seen?.disconnect()
      document.fonts?.removeEventListener?.('loadingdone', fontArrived)
      document.removeEventListener('visibilitychange', wake)
      canvas.removeEventListener('webglcontextlost', fallBack)
      renderer?.dispose()
      canvas.remove()
    }
  }, [])

  const onPress = () => {
    timeline.current = press(timeline.current)
    show()
    // The button goes away for a few seconds: leave the keyboard on the story, not on the page.
    heading.current?.focus({ preventScroll: true })
  }

  const [headline, line] = COPY_BY_BEAT[shown.beat]
  const { hook, pitch } = COPY.flexrouter

  return (
    <div ref={root} className="fxr" data-beat={shown.beat} data-plain={plain || undefined}>
      <div ref={host} className="fxr-canvas" />
      <div className="fxr-side">
        <p className="panel-hook">{hook}</p>
        <p className="panel-text">{pitch}</p>
        <ul className="fxr-names" aria-label="Free AI providers in this demo">
          {PROVIDERS.map((p, i) => {
            const state = nameState(shown.beat, i, shown.failed)
            return (
              <li key={p.id} data-state={state} style={{ '--c': p.color } as CSSProperties}>
                <span className="fxr-name" ref={(el) => void (names.current[i] = el)}>
                  {p.id}
                </span>
                {state === 'down' && <span className="sr-only"> is unavailable</span>}
                <span className="fxr-limit" ref={(el) => void (limits.current[i] = el)}>
                  {p.limit}
                </span>
              </li>
            )
          })}
        </ul>
        <p className="fxr-more">
          <code>pip install flexrouter</code>
          Python 3.11+. Also works with {OTHER_SERVICES}.
        </p>
      </div>
      <div ref={stage} className="fxr-stage">
        <div className="fxr-story" aria-live="polite">
          <h3 ref={heading} tabIndex={-1}>
            {headline}
          </h3>
          <p>{line}</p>
        </div>
        {plain && shown.beat > 0 && (
          <p className="fxr-big" aria-hidden="true">
            {shown.beat === 1 ? '429' : '$0'}
          </p>
        )}
        {shown.action && (
          <button type="button" className="fxr-go" data-quiet={shown.action === 'replay' || undefined} onClick={onPress}>
            {shown.action === 'add' ? 'Add flexrouter' : 'Replay'}
          </button>
        )}
      </div>
    </div>
  )
}
