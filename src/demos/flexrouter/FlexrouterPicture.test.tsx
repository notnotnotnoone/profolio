import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FlexrouterPicture } from './FlexrouterPicture'

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const headline = () => screen.getByRole('heading', { level: 3 }).textContent
const item = (name: string) => screen.getByText(name, { selector: '.fxr-name' }).closest('li')!

function noWebGl() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
}

/** A WebGL2 and 2D context that accept everything, counting contexts lost and frames drawn. */
function fakeGl() {
  const counts = { lost: 0, draws: 0 }
  const anything = (extra: Record<string, unknown>) =>
    new Proxy(extra, { get: (t, k: string) => (k in t ? t[k] : () => ({})), set: () => true })
  const gl = anything({
    getProgramParameter: () => true,
    getExtension: () => ({ loseContext: () => counts.lost++ }),
    drawArrays: () => counts.draws++,
  })
  const box = { actualBoundingBoxAscent: 70, actualBoundingBoxDescent: 0, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 150 }
  const flat = anything({ measureText: () => box })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((kind: string) => (kind === 'webgl2' ? gl : flat)) as never)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1000)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(700)
  return counts
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('FlexrouterPicture without WebGL', () => {
  beforeEach(noWebGl)

  it('tells all three beats with text, names, button and a plain number, and replays', async () => {
    render(<FlexrouterPicture />)
    await wait(100)
    expect(headline()).toBe('Your app runs on free AI.')
    expect(screen.queryByRole('button')).toBeNull()
    expect(document.querySelector('canvas')).toBeNull()

    await wait(3100)
    expect(headline()).toBe('Then it cuts you off.')
    expect(screen.getByText('429')).toHaveAttribute('aria-hidden', 'true')
    expect(item('groq')).toHaveAttribute('data-state', 'down')
    await wait(1400)
    fireEvent.click(screen.getByRole('button', { name: 'Add flexrouter' }))

    expect(headline()).toBe('flexrouter keeps backups ready.')
    expect(screen.getByText('$0')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3 })).toHaveFocus()
    expect(screen.queryByRole('button')).toBeNull()
    await wait(5100)
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }))
    expect(headline()).toBe('Your app runs on free AI.')
  })

  it('announces a failed provider in words, outside the live region', async () => {
    render(<FlexrouterPicture />)
    await wait(4600)
    fireEvent.click(screen.getByRole('button', { name: 'Add flexrouter' }))
    await wait(3000)
    expect(item('mistral')).toHaveAttribute('data-state', 'down')
    expect(within(item('mistral')).getByText('is unavailable')).toHaveClass('sr-only')
    expect(item('mistral').closest('[aria-live]')).toBeNull()
    expect(document.querySelector('[aria-live]')!.textContent).not.toContain('mistral')
    await wait(4000)
    expect(item('mistral')).toHaveAttribute('data-state', 'on')
  })

  it('names the four providers with their free limits, and the rest of the sidebar', () => {
    render(<FlexrouterPicture />)
    const rows = within(screen.getByRole('list', { name: 'Free AI providers in this demo' })).getAllByRole('listitem')
    expect(rows.map((r) => r.textContent)).toEqual([
      'googleai20 Gemini requests a day',
      'groqabout 1,000 requests a day',
      'llm7free models only',
      'mistralabout 1 request a second',
    ])
    expect(screen.getByText('pip install flexrouter')).toBeInTheDocument()
    expect(screen.getByText(/Python 3\.11\+/).textContent).toContain(
      'Also works with Cerebras, OpenRouter, NVIDIA NIM, Ollama, SambaNova and SiliconFlow.',
    )
  })

  it('does not start until it is on screen', async () => {
    let see!: (on: boolean) => void
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (e: Array<{ intersectionRatio: number }>) => void) {
          see = (on) => cb([{ intersectionRatio: on ? 1 : 0.3 }])
        }
        observe() {}
        disconnect() {}
      },
    )
    render(<FlexrouterPicture />)
    await wait(100)
    act(() => see(false))
    await wait(10_000)
    expect(headline()).toBe('Your app runs on free AI.')
    act(() => see(true))
    await wait(3100)
    expect(headline()).toBe('Then it cuts you off.')
  })
})

describe('FlexrouterPicture with WebGL', () => {
  it('keeps one hidden canvas, and frees the context and the frame loop on unmount', async () => {
    const counts = fakeGl()
    const view = render(
      <StrictMode>
        <FlexrouterPicture />
      </StrictMode>,
    )
    await wait(100)
    const canvases = view.container.querySelectorAll('canvas')
    expect(canvases).toHaveLength(1)
    expect(canvases[0]).toHaveAttribute('aria-hidden', 'true')
    expect(counts.draws).toBeGreaterThan(0)

    view.unmount()
    expect(counts.lost).toBe(1)
    const drawn = counts.draws
    await wait(1000)
    expect(counts.draws).toBe(drawn)
    expect(vi.getTimerCount()).toBeLessThanOrEqual(1) // the font wait's own timeout at most
  })

  it('falls back to plain text when the context is lost', async () => {
    fakeGl()
    const view = render(<FlexrouterPicture />)
    await wait(3200)
    act(() => void view.container.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost')))
    expect(view.container.querySelector('canvas')).toBeNull()
    expect(screen.getByText('429')).toBeInTheDocument()
  })
})
