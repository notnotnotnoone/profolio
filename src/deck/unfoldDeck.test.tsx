import { useReducer, type MutableRefObject } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Deck } from './Deck'
import { deckReducer, type DeckState, type PanelIndex } from './deckState'
import { PEEL_MS } from './unfold'
import type { PeelCue } from './unfoldCue'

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
        <span className="strip-index">{`0${i + 1}/04`}</span>
        <span className="strip-name">{`Project ${i}`}</span>
        <span className="strip-rail" />
      </div>
    </section>
  )
}

function LiveDeck({
  initial,
  peelRef,
  controls = false,
}: {
  initial: DeckState
  peelRef: MutableRefObject<PeelCue | null>
  controls?: boolean
}) {
  const [s, dispatch] = useReducer(deckReducer, initial)
  return (
    <div className="deck-stage">
      {controls && (
        <>
          <button type="button" onClick={() => dispatch({ type: 'REPLAY' })}>
            replay
          </button>
          <button type="button" onClick={() => dispatch({ type: 'BOOT_DONE' })}>
            boot-done
          </button>
        </>
      )}
      <Deck state={s} dispatch={dispatch} peelRef={peelRef} renderPanel={renderPanel} />
    </div>
  )
}

const cue = (): MutableRefObject<PeelCue | null> => ({ current: null })

beforeEach(() => {
  animateCalls = []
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
  if (origAnimate) Object.defineProperty(Element.prototype, 'animate', origAnimate)
  else delete (Element.prototype as unknown as { animate?: unknown }).animate
  // @ts-expect-error jsdom has no matchMedia by default
  delete window.matchMedia
})

describe('Deck unfold choreography', () => {
  it('opens a strip with a flying name ghost and a peel cue, and cleans up on unmount', () => {
    const peelRef = cue()
    const { unmount } = render(<LiveDeck initial={{ phase: 'open', open: 1 }} peelRef={peelRef} />)
    fireEvent.click(screen.getByRole('button', { name: /Project 0/ }))

    const c = peelRef.current
    expect(c).not.toBeNull()
    expect(c!.strip).toBe(0)
    // opening 0 while 1 is open: 0's right edge sweeps left-to-right across the old panel
    expect(c!.dir).toBe('right')
    expect(c!.stripRect).toEqual([0, 0, 144, 810])
    expect(c!.duration).toBe(PEEL_MS)

    const ghost = document.querySelector('.unfold-ghost')
    expect(ghost).not.toBeNull()
    expect(ghost?.textContent).toBe('Project 0')
    expect(animateCalls.length).toBeGreaterThan(0)
    expect(document.querySelector('.deck-col[data-open="true"]')?.textContent).toContain('Project 0')

    unmount()
    expect(peelRef.current).toBeNull()
  })

  it('opens the centre panel from both edges when boot finishes', () => {
    const peelRef = cue()
    render(<LiveDeck initial={{ phase: 'boot', open: 1 }} peelRef={peelRef} controls />)
    fireEvent.click(screen.getByRole('button', { name: 'boot-done' }))
    expect(peelRef.current?.strip).toBe(1)
    expect(peelRef.current?.dir).toBe('both')
    expect(document.querySelector('.unfold-ghost')?.textContent).toBe('Project 1')
  })

  it('folds the open header name back to its strip on replay', () => {
    const peelRef = cue()
    render(<LiveDeck initial={{ phase: 'open', open: 2 }} peelRef={peelRef} controls />)
    fireEvent.click(screen.getByRole('button', { name: 'replay' }))
    expect(peelRef.current).toBeNull()
    expect(document.querySelectorAll('.strip-name')).toHaveLength(4)
    expect(document.querySelector('.unfold-ghost')?.textContent).toBe('Project 2')
  })

  it('ignores reduced motion: still plays the unfold layers', () => {
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({
      matches: q === '(prefers-reduced-motion: reduce)',
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia
    const peelRef = cue()
    render(<LiveDeck initial={{ phase: 'open', open: 1 }} peelRef={peelRef} />)
    fireEvent.click(screen.getByRole('button', { name: /Project 2/ }))
    expect(peelRef.current?.strip).toBe(2)
    expect(document.querySelector('.unfold-ghost')?.textContent).toBe('Project 2')
    expect(animateCalls.length).toBeGreaterThan(0)
  })

  it('skips the ghost on a rapid re-switch and clears the old cue', () => {
    let now = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const peelRef = cue()
    render(<LiveDeck initial={{ phase: 'open', open: 1 }} peelRef={peelRef} />)
    fireEvent.click(screen.getByRole('button', { name: /Project 0/ }))
    expect(document.querySelector('.unfold-ghost')).not.toBeNull()
    now += 100
    fireEvent.click(screen.getByRole('button', { name: /Project 2/ }))
    expect(peelRef.current).toBeNull()
    expect(document.querySelector('.unfold-ghost')).toBeNull()
    expect(document.querySelector('.deck-col[data-open="true"]')?.textContent).toContain('Project 2')
  })
})
