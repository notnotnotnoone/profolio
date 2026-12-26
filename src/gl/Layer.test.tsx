import { act, render } from '@testing-library/react'
import { useMemo, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { FLAGSHIPS } from '../data/projects'
import type { StripFeel } from '../input/useDeckInput'
import { Strip } from '../panel/Strip'
import { disposeGl, warmUp } from './gl'
import { GlStatusContext } from './GlStatus'
import { Layer } from './Layer'
import { groundFirst } from './uniforms'

const IDLE = { current: { strip: null, mode: 'idle', progress: 0, x: 0, y: 0 } as StripFeel }
const IDX = [0, 1, 2, 3, 4] as const

/** Mirrors App: Layer reports GL status, strips read it from context. */
type Widths = readonly number[]
function Harness({ paused = false, reducedMotion = false, widths = [7, 72, 7, 7, 7] }: { paused?: boolean; reducedMotion?: boolean; widths?: Widths }) {
  const [available, setAvailable] = useState(false)
  const status = useMemo(() => ({ available }), [available])
  return (
    <GlStatusContext.Provider value={status}>
      <div className="deck-stage">
        <Layer widths={widths} feel={IDLE} paused={paused} reducedMotion={reducedMotion} onStatusChange={setAvailable} />
        {IDX.map((i) => (
          <div key={i} data-strip-index={i}>
            <Strip project={FLAGSHIPS[i]} index={i} />
          </div>
        ))}
      </div>
    </GlStatusContext.Provider>
  )
}

/** "#10B981" -> "16, 185, 129" so we can match however jsdom serializes the color. */
const rgb = (hex: string) =>
  [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16)).join(', ')

function expectPaletteGradient(strip: HTMLElement, palette: readonly string[]) {
  const css = strip.getAttribute('style') ?? ''
  expect(css).toContain('linear-gradient')
  for (const c of palette) {
    const hit = css.toLowerCase().includes(c.toLowerCase()) || css.includes(rgb(c))
    expect(hit, `${c} in ${css}`).toBe(true)
  }
}

/** A WebGL2 context stand-in: every method is a recording no-op that returns something truthy. */
function fakeGl() {
  const calls: string[] = []
  const gl = new Proxy({} as Record<string, unknown>, {
    get(_t, prop: string) {
      if (prop === 'isContextLost') return () => false
      if (prop === 'getShaderInfoLog' || prop === 'getProgramInfoLog') return () => ''
      return (..._args: unknown[]) => {
        calls.push(prop)
        return {}
      }
    },
  })
  return { gl, calls }
}

let rafSpy: MockInstance<typeof window.requestAnimationFrame>

beforeEach(() => {
  rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1)
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
})

afterEach(() => {
  disposeGl()
  vi.restoreAllMocks()
})

describe('Layer without WebGL2', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  })

  it('renders without throwing and every strip paints a CSS gradient from its palette', () => {
    const { container } = render(<Harness />)
    expect(container.querySelector('canvas')).toBeNull()
    const strips = container.querySelectorAll<HTMLElement>('.strip')
    expect(strips).toHaveLength(5)
    strips.forEach((s, i) => expectPaletteGradient(s, FLAGSHIPS[i].palette))
  })

  it('warmUp resolves immediately', async () => {
    await expect(warmUp()).resolves.toBeUndefined()
  })
})

describe('Layer with WebGL2', () => {
  let fake: ReturnType<typeof fakeGl>
  beforeEach(() => {
    fake = fakeGl()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fake.gl as unknown as RenderingContext)
    // jsdom has no layout; give every box a real size so strips get drawn.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1000, 900))
  })

  it('mounts one texture canvas plus a hidden seam overlay, and leaves the strips transparent', () => {
    const { container } = render(<Harness />)
    const canvases = container.querySelectorAll('.gl-layer canvas')
    expect(canvases).toHaveLength(1)
    expect(canvases[0].closest('.gl-layer')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('canvas.gl-seams')).toHaveProperty('hidden', true)
    container.querySelectorAll<HTMLElement>('.strip').forEach((s) => {
      expect(s.getAttribute('style') ?? '').not.toContain('gradient')
    })
  })

  it("haloes each strip's labels in that strip's own ground colour", () => {
    const { container } = render(<Harness />)
    container.querySelectorAll<HTMLElement>('.strip').forEach((s, i) => {
      expect(s.style.getPropertyValue('--halo').toLowerCase()).toBe(groundFirst(FLAGSHIPS[i].palette)[0].toLowerCase())
    })
  })

  it('a lost context switches every strip to the CSS gradient fallback', () => {
    const { container } = render(<Harness />)
    act(() => {
      container.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost'))
    })
    expect(container.querySelector('canvas')).toBeNull()
    container.querySelectorAll<HTMLElement>('.strip').forEach((s, i) => expectPaletteGradient(s, FLAGSHIPS[i].palette))
  })

  it('runs a RAF loop, and stops it while paused', () => {
    const { rerender } = render(<Harness />)
    expect(rafSpy).toHaveBeenCalled()
    rafSpy.mockClear()
    rerender(<Harness paused />)
    expect(window.cancelAnimationFrame).toHaveBeenCalled()
    expect(rafSpy).not.toHaveBeenCalled()
  })

  it('under reduced motion draws once and never starts a loop', () => {
    render(<Harness reducedMotion />)
    expect(rafSpy).not.toHaveBeenCalled()
    expect(fake.calls).toContain('drawArrays')
  })

  it('under reduced motion redraws the still frame when the panel widths change, and only then', () => {
    const draws = () => fake.calls.filter((c) => c === 'drawArrays').length
    const { rerender } = render(<Harness reducedMotion />)
    const first = draws()
    rerender(<Harness reducedMotion widths={[7, 72, 7, 7, 7]} />)
    expect(draws()).toBe(first)
    rerender(<Harness reducedMotion widths={[72, 7, 7, 7, 7]} />)
    expect(draws()).toBeGreaterThan(first)
    expect(rafSpy).not.toHaveBeenCalled()
  })
})

describe('Layer swirly edge', () => {
  /** Left edges of the five deck columns; mutate between frames to slide the seams. */
  let xs: number[]
  let frame: FrameRequestCallback | null
  const tick = (ms: number) => act(() => frame?.(ms))

  function DeckHarness({ reducedMotion = false }: { reducedMotion?: boolean }) {
    return (
      <div className="deck-stage">
        <Layer widths={[7, 72, 7, 7, 7]} feel={IDLE} paused={false} reducedMotion={reducedMotion} />
        <div className="deck">
          {IDX.map((i) => (
            <div key={i} className="deck-col" data-testid={`col-${i}`} {...(i === 1 ? {} : { 'data-strip-index': i })} />
          ))}
        </div>
      </div>
    )
  }

  beforeEach(() => {
    xs = [0, 70, 790, 860, 930]
    frame = null
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeGl().gl as unknown as RenderingContext)
    rafSpy.mockImplementation((cb) => {
      frame = cb
      return 1
    })
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const id = this.getAttribute('data-testid')
      if (!id?.startsWith('col-')) return new DOMRect(0, 0, 1000, 900)
      const i = Number(id.slice(4))
      const right = i < xs.length - 1 ? xs[i + 1] : 1000
      return new DOMRect(xs[i], 0, right - xs[i], 900)
    })
  })

  const overlay = (c: HTMLElement) => c.querySelector<HTMLCanvasElement>('canvas.gl-seams')!

  it('keeps the seam overlay hidden, and the panel untouched, while nothing moves', () => {
    const { container } = render(<DeckHarness />)
    for (let f = 0; f < 10; f++) tick(f * 16)
    expect(overlay(container).hidden).toBe(true)
    expect(container.querySelector<HTMLElement>('[data-testid="col-1"]')!.getAttribute('style')).toBeNull()
  })

  it('paints the bite over the panel edge while a seam slides, then hides once settled', () => {
    const { container } = render(<DeckHarness />)
    tick(0)
    for (let f = 1; f <= 10; f++) {
      xs[1] += 30
      tick(f * 16)
    }
    expect(overlay(container).hidden).toBe(false)
    for (let f = 11; f <= 90; f++) tick(f * 16)
    expect(overlay(container).hidden).toBe(true)
  })

  it('hides the overlay when the loop stops mid-swirl', () => {
    const { container, rerender } = render(<DeckHarness />)
    tick(0)
    xs[1] += 60
    tick(16)
    expect(overlay(container).hidden).toBe(false)
    rerender(<DeckHarness reducedMotion />)
    expect(overlay(container).hidden).toBe(true)
  })

  it('releases the overlay canvas memory once the seams settle', () => {
    const { container } = render(<DeckHarness />)
    tick(0)
    xs[1] += 60
    tick(16)
    expect(overlay(container).width).toBeGreaterThan(0)
    for (let f = 2; f <= 90; f++) tick(f * 16)
    expect(overlay(container).hidden).toBe(true)
    expect(overlay(container).width).toBe(0)
    expect(overlay(container).height).toBe(0)
  })

  it('a frame that throws hides the overlay and keeps the loop alive', () => {
    const { container } = render(<DeckHarness />)
    tick(0)
    xs[1] += 60
    tick(16)
    expect(overlay(container).hidden).toBe(false)
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(() => {
      throw new Error('layout blew up')
    })
    rafSpy.mockClear()
    expect(() => tick(32)).toThrow('layout blew up')
    expect(overlay(container).hidden).toBe(true)
    expect(rafSpy).toHaveBeenCalledTimes(1)
  })

  it('never swirls under reduced motion', () => {
    const { container } = render(<DeckHarness reducedMotion />)
    expect(frame).toBeNull()
    expect(overlay(container).hidden).toBe(true)
  })
})
