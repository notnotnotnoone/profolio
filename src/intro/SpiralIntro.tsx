import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ARCHIVE, FLAGSHIPS } from '../data/projects'
import { LOGOS } from '../logos'
import { THEMES } from '../panel/themes'
import { groundFirst } from '../gl/uniforms'
import { HEADLINE } from '../frame/TopBar'
import { columnBox, heroPose, ribbonPose, RIBBON_COUNT, RIBBON_IDS, scrollToProgress, SCROLL_LENGTH, SLICES, sliceTransform, stageScale, worldPose, type Geo, type I } from './ribbonPose'
import { chipSize, hoverPose } from './hoverPose'
import { captureStripTextures } from './stripTexture'
import './intro.css'

/** Wheel pixels for the whole intro; the spiral takes the lion's share. Half the old travel. */
const TRAVEL_PX = 2800 * SCROLL_LENGTH
const KEY_STEP = 0.12 / SCROLL_LENGTH
/** Time constant (s) of the easing between the scroll position and what is drawn. */
const DAMP = 0.14
/** Ribbons fade over the settled strips, then the intro hands over to the real deck. */
const REVEAL_MS = 380

const IDX = RIBBON_IDS
/** The archive projects around the flagship row, oldest first so a new project takes the next slot. */
const HOVER = [...ARCHIVE].reverse()

/** Readable ink on a ground colour. */
function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16))
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? '#12263a' : '#f4f1e8'
}

/**
 * The back of a ribbon: the project's own ground colour, nudged a touch toward its ink so it reads as
 * the paper's reverse. Quiet and on-palette, never a loud accent.
 */
function backOf(i: I): string {
  const ground = groundFirst(FLAGSHIPS[i].palette)[0]
  const ink = inkOn(ground)
  const mix = (a: number, b: number) => Math.round(a + (b - a) * 0.1)
  const [g, k] = [ground, ink].map((hex) => [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16)))
  return `rgb(${mix(g[0], k[0])}, ${mix(g[1], k[1])}, ${mix(g[2], k[2])})`
}

/**
 * One card face. Shows the deck's own column art for this project, cover-fitted, so a landscape card
 * is a crop of the column and stretching it taller only reveals more of it. Without a texture (no
 * WebGL) it falls back to the ground colour and diagonal palette bands.
 */
function Art({ i, w, h, t, tex }: { i: I; w: number | string; h: number | string; t: number; tex?: string }) {
  const project = FLAGSHIPS[i]
  const [ground, a, b, c, d] = groundFirst(project.palette)
  const theme = THEMES[project.id as keyof typeof THEMES]
  const style = {
    width: w,
    height: h,
    backgroundColor: ground,
    color: inkOn(ground),
    fontFamily: theme.vars['--font-display'],
    '--t': `${t}px`,
    ...(tex ? { backgroundImage: `url(${tex})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}),
  } as CSSProperties
  const bands = `linear-gradient(104deg, transparent 0 58%, ${a} 58% 69%, ${b} 69% 79%, ${c} 79% 89%, ${d} 89% 100%)`
  return (
    <div className="spiral__art" style={style}>
      {!tex && <i className="spiral__bands" style={{ backgroundImage: bands }} />}
      <span className="spiral__label">
        <span className="spiral__idx">{`${String(i + 1).padStart(2, '0')}/${String(RIBBON_COUNT).padStart(2, '0')}`}</span>
        <span className="spiral__name">{project.name}</span>
      </span>
    </div>
  )
}

/**
 * The scroll-driven opening. Covers the deck-stage; progress comes from wheel, touch and keys (the
 * page itself doesn't scroll), eased so it feels weighty, and drives four paper-thin ribbons from
 * off-screen, through a twisting ring, into the four columns the deck starts in. Then it fades out
 * over the real strips and calls `onDone`.
 */
export function SpiralIntro({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const hero = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const slices = useRef<HTMLDivElement[][]>(RIBBON_IDS.map(() => []))
  const backs = useRef<HTMLDivElement[][]>(RIBBON_IDS.map(() => []))
  const cols = useRef<HTMLDivElement[]>([])
  const chips = useRef<HTMLDivElement[]>([])
  const [tex, setTex] = useState<string[] | null>(null)
  const [size, setSize] = useState<Geo>({ L: 810, T: 360, W: 1440, H: 810 })
  const geo = useRef<Geo>(size)
  geo.current = size
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  // The sheet is the deck turned on its side: as long as the stage is tall, as wide as a quarter of it.
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return
      setSize((prev) =>
        prev.W === r.width && prev.H === r.height ? prev : { W: r.width, H: r.height, L: r.height, T: r.width / RIBBON_COUNT },
      )
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])

  // The deck's own column textures, captured once the stage has a size (and again if it changes).
  useLayoutEffect(() => {
    setTex(captureStripTextures(size.W, size.H))
  }, [size.W, size.H])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const html = document.documentElement
    const prevOverflow = html.style.overflow
    html.style.overflow = 'hidden'
    window.scrollTo({ top: 0, behavior: 'auto' })

    let target = 0
    let cur = 0
    let raf = 0
    let last = performance.now()
    let finished = false
    let doneTimer: ReturnType<typeof setTimeout> | undefined

    const apply = (p: number, now = 0) => {
      const g = geo.current
      const w = worldPose(p, g)
      if (world.current)
        world.current.style.transform = `translateZ(${w.z.toFixed(1)}px) scale(${w.scale.toFixed(3)}) rotateX(${w.tilt.toFixed(2)}deg)`
      for (const i of IDX) {
        const pose = ribbonPose(i, p, g)
        const row = slices.current[i]
        for (let k = 0; k < SLICES; k++) {
          const s = row[k]
          if (s) s.style.transform = sliceTransform(pose, k, SLICES, g.L)
          const b = backs.current[i][k]
          if (b) b.style.transform = sliceTransform(pose, k, SLICES, g.L, true)
        }
      }
      // From the landing on, flat cards stand in for the sheets and grow into the four columns.
      let live = false
      for (const i of IDX) {
        const box = columnBox(i, p, g)
        live = box.live
        const c = cols.current[i]
        if (!c) continue
        c.style.width = `${box.w.toFixed(1)}px`
        c.style.height = `${box.h.toFixed(1)}px`
        c.style.transform = `translate3d(${(box.x - box.w / 2).toFixed(1)}px,${(box.y - box.h / 2).toFixed(1)}px,0)`
        c.style.setProperty('--label', box.label.toFixed(3))
      }
      el.dataset.cards = live ? 'on' : 'off'
      const h = heroPose(p, g.W)
      if (hero.current) {
        hero.current.style.transform = `translate3d(${h.x.toFixed(1)}px,0,0)`
        hero.current.style.opacity = String(h.opacity)
      }
      // The archive chips: hovering around the row, pushed to the edges for the spiral, then
      // squished out vertically by the widening cards.
      const n = HOVER.length
      for (let i = 0; i < n; i++) {
        const chip = chips.current[i]
        if (!chip) continue
        const hp = hoverPose(i, n, p, g, now)
        if (!hp.visible) {
          chip.style.visibility = 'hidden'
          continue
        }
        chip.style.visibility = 'visible'
        chip.style.opacity = hp.opacity.toFixed(3)
        chip.style.transform =
          `translate3d(${hp.x.toFixed(1)}px,${hp.y.toFixed(1)}px,0) rotate(${hp.rotate.toFixed(2)}deg) ` +
          `scale(${hp.scaleX.toFixed(3)},${hp.scaleY.toFixed(3)})`
      }
      el.dataset.hint = p < 0.02 ? 'on' : 'off'
    }

    const finish = () => {
      if (finished) return
      finished = true
      el.dataset.state = 'reveal'
      doneTimer = setTimeout(() => doneRef.current(), REVEAL_MS)
    }

    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      cur += (target - cur) * (1 - Math.exp(-dt / DAMP))
      if (Math.abs(target - cur) < 0.0004) cur = target
      apply(scrollToProgress(cur), t / 1000)
      if (cur >= 0.999 && target >= 1) {
        apply(1, t / 1000)
        finish()
        return
      }
      raf = requestAnimationFrame(tick)
    }

    const nudge = (d: number) => {
      if (finished) return
      target = Math.max(0, Math.min(1, target + d))
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
      nudge(px / TRAVEL_PX)
    }
    let lastY: number | null = null
    const onTouchStart = (e: TouchEvent) => {
      lastY = e.touches[0]?.clientY ?? null
    }
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY
      if (y === undefined || lastY === null) return
      e.preventDefault()
      nudge((lastY - y) / (window.innerHeight * 3 * SCROLL_LENGTH))
      lastY = y
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.target instanceof Element && e.target.closest('button, a, input, textarea')) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'PageDown' && e.key !== 'PageUp') return
      }
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') nudge(KEY_STEP)
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') nudge(-KEY_STEP)
      else if (e.key === 'End') target = 1
      else if (e.key === 'Home') target = 0
      else return
      e.preventDefault()
    }

    const skip = el.querySelector<HTMLButtonElement>('.spiral__skip')
    const onSkip = () => {
      target = 1
    }
    skip?.addEventListener('click', onSkip)

    apply(0)
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('keydown', onKey)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(doneTimer)
      skip?.removeEventListener('click', onSkip)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('keydown', onKey)
      html.style.overflow = prevOverflow
    }
  }, [])

  const { L, T } = size
  const sw = L / SLICES
  const cardT = T * stageScale(size)
  // Slices overlap their neighbours, so a seam's antialiased edge always lies inside the next slice
  // and the bent paper never shows the page through it.
  const OVER = 4
  const boxStyle = (ground: string): CSSProperties => ({
    width: sw + OVER,
    height: T,
    margin: `${-T / 2}px 0 0 ${-(sw + OVER) / 2}px`,
    backgroundColor: ground,
  })
  return (
    <div className="spiral" ref={root} data-state="play" data-hint="on" role="presentation">
      <div className="spiral__bg" />
      <div className="spiral__hero" ref={hero}>
        <h1 className="spiral__handle">notnotnotnoone</h1>
        <p className="spiral__headline">{HEADLINE}</p>
      </div>
      <div className="spiral__world" ref={world} aria-hidden="true">
        {IDX.map((i) => {
          const ground = groundFirst(FLAGSHIPS[i].palette)[0]
          return Array.from({ length: SLICES }, (_, k) => (
            <Fragment key={`${i}-${k}`}>
              <div
                className="spiral__slice"
                ref={(el) => {
                  if (el) slices.current[i][k] = el
                }}
                style={boxStyle(ground)}
              >
                <div style={{ position: 'absolute', left: -k * sw + OVER / 2, top: 0 }}>
                  <Art i={i} w={L} h={T} t={T} tex={tex?.[i]} />
                </div>
              </div>
              <div
                className="spiral__slice spiral__slice--back"
                ref={(el) => {
                  if (el) backs.current[i][k] = el
                }}
                style={boxStyle(backOf(i))}
              />
            </Fragment>
          ))
        })}
      </div>
      <div className="spiral__cards" aria-hidden="true">
        {IDX.map((i) => (
          <div
            key={i}
            className="spiral__col"
            ref={(el) => {
              if (el) cols.current[i] = el
            }}
          >
            <Art i={i} w="100%" h="100%" t={cardT} tex={tex?.[i]} />
          </div>
        ))}
      </div>
      <div className="spiral__hover" aria-hidden="true">
        {HOVER.map((project, i) => {
          const Logo = LOGOS[project.id]
          const px = chipSize(size)
          return (
            <div
              key={project.id}
              className="spiral__chip"
              data-band={i % 2 === 0 ? 'top' : 'bottom'}
              data-project={project.id}
              ref={(el) => {
                if (el) chips.current[i] = el
              }}
              style={{ width: px, height: px, marginLeft: -px / 2, marginTop: -px / 2 }}
            >
              <div className="spiral__chip-face" style={{ backgroundColor: groundFirst(project.palette)[0] }}>
                <Logo size={Math.round(px * 0.68)} />
                <span className="spiral__chip-name">{project.name}</span>
              </div>
            </div>
          )
        })}
      </div>
      <p className="spiral__hint" aria-hidden="true">
        Scroll
      </p>
      <button type="button" className="spiral__skip">
        Skip intro
      </button>
    </div>
  )
}
