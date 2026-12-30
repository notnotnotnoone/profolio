import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { deckMotion } from '../../deck/motion'
import type { Picture } from './picture'
import { APPS, newStory, press, startOver, step, wordsFor, type Story } from './story'
import { borrowPlant } from './warm'
import './tokensuite.css'

const viewOf = (s: Story) => ({ ...wordsFor(s), on: [...s.on] })

/** The Token Suite's stage: one AI plan as a power plant, and three apps that put what's left of it to use. */
export function TokenSuite() {
  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const story = useRef(newStory())
  const pointer = useRef<[number, number]>([0, 0])
  const [view, setView] = useState(() => viewOf(story.current))
  const [plain, setPlain] = useState(false)
  const shownWords = useRef(JSON.stringify(view))

  /** The story moves every frame; React only hears about it when the words change. */
  const tell = () => {
    const next = viewOf(story.current)
    const key = JSON.stringify(next)
    if (key === shownWords.current) return
    shownWords.current = key
    setView(next)
  }
  const tellRef = useRef(tell)
  tellRef.current = tell

  useEffect(() => {
    const box = root.current!
    const stage = host.current!
    let picture: Picture | null = null
    let failed = false
    let shown = false
    let gone = false
    let raf = 0
    let last = 0
    let onScreen = typeof IntersectionObserver !== 'function'

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      // While the columns are being thrown the picture under them can hold still.
      if (deckMotion.busy || !(picture || failed)) return
      step(story.current, dt)
      tellRef.current()
      if (!picture) return
      picture.resize(stage.offsetWidth, stage.offsetHeight)
      if (!stage.offsetWidth) return
      picture.draw(story.current, dt, pointer.current)
      if (shown) return
      shown = true
      stage.dataset.shown = ''
    }
    const wake = () => {
      cancelAnimationFrame(raf)
      last = 0
      if (!gone && onScreen && !document.hidden) raf = requestAnimationFrame(tick)
    }

    const fallBack = () => {
      picture?.canvas.remove()
      picture = null
      failed = true
      setPlain(true)
    }
    borrowPlant().then(
      (p) => {
        if (gone) return
        picture = p
        p.canvas.setAttribute('aria-hidden', 'true')
        p.canvas.addEventListener('webglcontextlost', fallBack)
        stage.append(p.canvas)
      },
      (err) => {
        if (gone) return
        console.warn('[tokensuite] picture off:', err)
        fallBack()
      },
    )

    const seen =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((looks) => {
            onScreen = looks[looks.length - 1].isIntersecting
            wake()
          })
        : null
    seen?.observe(box)
    document.addEventListener('visibilitychange', wake)
    wake()

    return () => {
      gone = true
      cancelAnimationFrame(raf)
      seen?.disconnect()
      document.removeEventListener('visibilitychange', wake)
      if (!picture) return
      picture.canvas.removeEventListener('webglcontextlost', fallBack)
      // Another panel may have borrowed it already.
      if (picture.canvas.parentElement !== stage) return
      picture.canvas.remove()
      picture.rest()
    }
  }, [])

  const onPointerMove = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    pointer.current = [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1]
  }

  const again = () => {
    startOver(story.current)
    tell()
    // The button is about to go: carry the keyboard back to the first app.
    root.current?.querySelector<HTMLButtonElement>('.tsu-apps button')?.focus({ preventScroll: true })
  }

  return (
    <div ref={root} className="tsu" onPointerMove={onPointerMove} onPointerLeave={() => (pointer.current = [0, 0])}>
      <div ref={host} className="tsu-stage" />
      {plain && (
        <div className="tsu-tank" aria-hidden="true">
          <i style={{ height: `${view.percent}%` }} />
        </div>
      )}
      <div className="tsu-head">
        <span className="tsu-number">{view.percent}%</span>
        <p>
          {view.line[0]}
          <br />
          {view.line[1]}
        </p>
      </div>
      <span className="tsu-note">Example week</span>
      {view.over && (
        <button type="button" className="tsu-again" onClick={again}>
          Start over
        </button>
      )}
      <div className="tsu-apps">
        {APPS.map((app, i) => (
          <div key={app.name}>
            <p data-on={view.on[i] || undefined}>
              <b>{app.place}</b>
              <span aria-live="polite">{view.status[i]}</span>
            </p>
            <button
              type="button"
              aria-pressed={view.on[i]}
              onClick={() => {
                press(story.current, i)
                tell()
              }}
            >
              {app.name}
              <small>{app.does}</small>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
