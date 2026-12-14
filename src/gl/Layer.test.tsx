import { act, render } from '@testing-library/react'
import { useMemo, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { FLAGSHIPS } from '../data/projects'
import type { StripFeel } from '../input/useDeckInput'
import { Strip } from '../panel/Strip'
import { disposeGl, warmUp } from './gl'
import { GlStatusContext } from './GlStatus'
import { Layer } from './Layer'

const IDLE = { current: { strip: null, mode: 'idle', progress: 0, x: 0, y: 0 } as StripFeel }
const IDX = [0, 1, 2] as const

/** Mirrors App: Layer reports GL status, strips read it from context. */
function Harness({ paused = false, reducedMotion = false }: { paused?: boolean; reducedMotion?: boolean }) {
  const [available, setAvailable] = useState(false)
  const status = useMemo(() => ({ available }), [available])
  return (
    <GlStatusContext.Provider value={status}>
      <div className="deck-stage">
        <Layer widths={[10, 80, 10]} feel={IDLE} paused={paused} reducedMotion={reducedMotion} onStatusChange={setAvailable} />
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
    expect(strips).toHaveLength(3)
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

  it('mounts one click-through canvas and leaves the strips transparent', () => {
    const { container } = render(<Harness />)
    const canvases = container.querySelectorAll('canvas')
    expect(canvases).toHaveLength(1)
    expect(canvases[0].closest('.gl-layer')).toHaveAttribute('aria-hidden', 'true')
    container.querySelectorAll<HTMLElement>('.strip').forEach((s) => {
      expect(s.getAttribute('style') ?? '').not.toContain('gradient')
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
})
