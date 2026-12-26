import { useReducer } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Deck, foldDeck } from './Deck'
import { deckReducer, type DeckState, type PanelIndex } from './deckState'
import { deckMotion } from './motion'

const rect = (left: number, top: number, width: number, height: number): DOMRect =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect

type AnimCall = { el: Element; keyframes: Keyframe[]; options: KeyframeAnimationOptions }
let animateCalls: AnimCall[] = []
let frames: Array<FrameRequestCallback | null> = []
let now = 0
/** Runs the deck's clock for `ms`. */
const play = (ms: number) =>
  act(() => {
    for (const end = now + ms; now < end; ) {
      now += 1000 / 60
      frames.splice(0).forEach((f) => f?.(now))
    }
  })
const widthOf = (i: number) => parseFloat(document.querySelectorAll<HTMLElement>('.deck-col')[i].style.flexBasis)
const origAnimate = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')

function renderPanel(i: PanelIndex, isOpen: boolean) {
  return isOpen ? (
    <section className="panel" data-theme-id={`p${i}`}>
      <div className="panel-frame">
        <div className="panel-brand">
          <svg width="32" height="32" />
          <h2 tabIndex={-1}>{`Project ${i}`}</h2>
          <time>2026</time>
        </div>
        <a className="link-btn" href="#x">
          LIVE
        </a>
        <div className="panel-pitch-inner">
          <p>{`Pitch ${i}`}</p>
          <p>Spec</p>
        </div>
        <div className="panel-stage">
          <div>{`stage ${i}`}</div>
        </div>
        <footer className="panel-footer">footer</footer>
      </div>
    </section>
  ) : (
    <section className="panel panel--closed">
      <div className="strip">
        <span className="strip-index">{`0${i + 1}/05`}</span>
        <span className="strip-name">{`Project ${i}`}</span>
        <span className="strip-rail" />
      </div>
    </section>
  )
}

function LiveDeck({
  initial,
  controls = false,
}: {
  initial: DeckState
  controls?: boolean
}) {
  const [s, dispatch] = useReducer(deckReducer, initial)
  return (
    <div className="deck-stage">
      {controls && (
        <>
          <button type="button" onClick={() => foldDeck(() => dispatch({ type: 'REPLAY' }))}>
            replay
          </button>
          <button type="button" onClick={() => dispatch({ type: 'BOOT_DONE' })}>
            boot-done
          </button>
        </>
      )}
      <Deck state={s} dispatch={dispatch} renderPanel={renderPanel} />
    </div>
  )
}

beforeEach(() => {
  animateCalls = []
  frames = []
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f))
  vi.stubGlobal('cancelAnimationFrame', (id: number) => void (frames[id - 1] = null))
  // jsdom cannot resolve ::before styles; drop the pseudo argument so the ghost's prefix lookup stays quiet.
  const computed = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => computed(el))
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.classList.contains('deck') || this.classList.contains('deck-stage')) return rect(0, 47, 1440, 810)
    if (this.classList.contains('panel')) {
      const col = this.closest('.deck-col') as HTMLElement | null
      const idx = Number(col?.dataset.stripIndex ?? 0)
      return rect(idx * 144, 47, 1152, 810)
    }
    if (this.classList.contains('panel-brand')) return rect(100, 60, 300, 32)
    if (this.tagName === 'H2') return rect(150, 64, 140, 23)
    if (this.classList.contains('strip')) return rect(0, 47, 144, 810)
    return rect(0, 0, 100, 20)
  })
  vi.spyOn(document, 'createRange').mockImplementation(
    () =>
      ({
        selectNodeContents() {},
        getBoundingClientRect: () => rect(60, 630, 24, 180),
      }) as unknown as Range,
  )
  ;(Element.prototype as unknown as { animate: unknown }).animate = function (
    this: Element,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
  ) {
    animateCalls.push({ el: this, keyframes, options })
    return { cancel() {}, addEventListener() {} }
  }
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  deckMotion.hasCover = false
  if (origAnimate) Object.defineProperty(Element.prototype, 'animate', origAnimate)
  else delete (Element.prototype as unknown as { animate?: unknown }).animate
  // @ts-expect-error jsdom has no matchMedia by default
  delete window.matchMedia
})

describe('Deck unfold choreography', () => {
  it('opens a strip with a flying name and a cover, and cleans up on unmount', () => {
    deckMotion.hasCover = true
    const { unmount } = render(<LiveDeck initial={{ phase: 'open', open: 1 }} />)
    fireEvent.click(screen.getByRole('button', { name: /Project 0/ }))

    // Covered whole from the very first frame, where the strip stood.
    const sheet = deckMotion.sheets().find((s) => s.index === 0)!
    expect(sheet.tear).toBe(0)
    expect(sheet.rect[0]).toBe(0)
    expect(sheet.rect[2]).toBeCloseTo(1440 * 0.07)

    const names = [...document.querySelectorAll('.unfold-ghost')].map((g) => g.textContent)
    expect(names).toContain('Project 0')
    expect(document.querySelector('.deck-col[data-open="true"]')?.textContent).toContain('Project 0')
    // The content waits for the tear, then plays.
    expect(animateCalls).toHaveLength(0)
    play(500)
    expect(animateCalls.length).toBeGreaterThan(0)

    unmount()
    expect(document.querySelector('.unfold-ghost')).toBeNull()
    expect(deckMotion.sheets()).toEqual([])
  })

  it('keeps the old panel under its closing texture, out of reach, until the deck rests', () => {
    deckMotion.hasCover = true
    render(<LiveDeck initial={{ phase: 'open', open: 1 }} />)
    fireEvent.click(screen.getByRole('button', { name: /Project 2/ }))
    const old = document.querySelector<HTMLElement>('[data-leaving] .deck-panel')!
    expect(old.textContent).toContain('Pitch 1')
    expect(old.getAttribute('aria-hidden')).toBe('true')
    expect(old.inert).toBe(true)
    play(500)
    expect(old.querySelector<HTMLElement>('.panel')!.style.visibility).toBe('hidden')
    play(2500)
    expect(document.querySelector('[data-leaving]')).toBeNull()
    expect(document.querySelector('.unfold-ghost')).toBeNull()
    expect([0, 1, 2, 3, 4].map(widthOf)).toEqual([7, 7, 72, 7, 7])
  })

  it('tears toward the end of the row, the start, or both, as the panel was thrown', () => {
    deckMotion.hasCover = true
    render(<LiveDeck initial={{ phase: 'boot', open: 1 }} controls />)
    fireEvent.click(screen.getByRole('button', { name: 'boot-done' }))
    const sheet = (i: number) => deckMotion.sheets().find((s) => s.index === i)!
    expect(document.querySelector('.unfold-ghost')?.textContent).toBe('Project 1')
    // From a quarter of the deck in the middle: there is panel to uncover on both sides.
    expect(sheet(1).origin).toBeGreaterThan(1440 * 0.25)
    expect(sheet(1).origin).toBeLessThan(1440 * 0.75)
    play(3000)
    fireEvent.click(screen.getByRole('button', { name: /Project 4/ }))
    expect(sheet(4).origin).toBeGreaterThan(1440 * 0.9)
    play(3000)
    fireEvent.click(screen.getByRole('button', { name: /Project 0/ }))
    expect(sheet(0).origin).toBeLessThan(1440 * 0.1)
  })

  it('folds the open panel into its strip before the replay takes over', () => {
    render(<LiveDeck initial={{ phase: 'open', open: 2 }} controls />)
    fireEvent.click(screen.getByRole('button', { name: 'replay' }))
    expect(document.querySelectorAll('.strip-name')).toHaveLength(5)
    expect(document.querySelector('.unfold-ghost')?.textContent).toBe('Project 2')
    play(3000)
    expect(document.querySelector('.deck')?.getAttribute('data-phase')).toBe('boot')
    expect([0, 1, 2, 3, 4].map(widthOf)).toEqual([20, 20, 20, 20, 20])
    expect(document.querySelector('.panel-brand')).toBeNull()
  })

  it('replays at once when there is no deck to fold', () => {
    const then = vi.fn()
    foldDeck(then)
    expect(then).toHaveBeenCalledOnce()
  })

  it('ignores reduced motion: still plays the unfold layers', () => {
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({
      matches: q === '(prefers-reduced-motion: reduce)',
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia
    render(<LiveDeck initial={{ phase: 'open', open: 1 }} />)
    fireEvent.click(screen.getByRole('button', { name: /Project 2/ }))
    expect([...document.querySelectorAll('.unfold-ghost')].map((g) => g.textContent)).toContain('Project 2')
    expect(animateCalls.length).toBeGreaterThan(0)
  })

  it('carries on from where everything is on a rapid re-switch, with one name per project', () => {
    deckMotion.hasCover = true
    render(<LiveDeck initial={{ phase: 'open', open: 1 }} />)
    fireEvent.click(screen.getByRole('button', { name: /Project 0/ }))
    play(200)
    const before = [0, 1, 2, 3, 4].map(widthOf)
    const tears = Object.fromEntries(deckMotion.sheets().map((s) => [s.index, s.tear]))
    fireEvent.click(screen.getByRole('button', { name: /Project 2/ }))
    expect([0, 1, 2, 3, 4].map(widthOf)).toEqual(before)
    deckMotion.sheets().forEach((s) => s.index in tears && expect(s.tear).toBe(tears[s.index]))
    const names = [...document.querySelectorAll('.unfold-ghost')].map((g) => g.textContent)
    expect(new Set(names).size).toBe(names.length)
    expect(document.querySelector('.deck-col[data-open="true"]')?.textContent).toContain('Project 2')
    play(3000)
    expect([0, 1, 2, 3, 4].map(widthOf)).toEqual([7, 7, 72, 7, 7])
    expect(document.querySelector('.unfold-ghost')).toBeNull()
  })
})
