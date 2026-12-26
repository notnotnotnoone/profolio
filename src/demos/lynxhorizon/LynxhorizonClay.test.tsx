import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LynxhorizonClay } from './LynxhorizonClay'
import { LYNXPACE_URL, REPORT_URL } from './scale'

/** jsdom has no WebGL, so this is the panel's plain version. Frames are stepped by hand. */
let frames: FrameRequestCallback[] = []
let now = 0
function run(seconds: number) {
  act(() => {
    for (let i = 0; i < seconds * 25; i++) {
      const due = frames
      frames = []
      now += 40
      due.forEach((f) => f(now))
    }
  })
}

beforeEach(() => {
  frames = []
  now = 0
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f))
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  vi.stubGlobal('IntersectionObserver', undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const tab = (name: string) => screen.getByRole('button', { name })

describe('LynxhorizonClay without WebGL', () => {
  it('keeps the tabs and text, and draws a plain comparison for each', () => {
    const { container } = render(<LynxhorizonClay />)
    run(0.1)
    expect(container.querySelector('canvas')).toBeNull()
    expect(container.querySelector('.lxc-plain-model')).not.toBeNull()
    expect(tab('What it does')).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(tab('What a guess costs'))
    expect(container.querySelectorAll('.lxc-plain-bars li')).toHaveLength(4)
    expect(screen.getByText(/Estimated compute per guess\. lynxhorizon lite: 1×/)).toHaveClass('sr-only')

    fireEvent.click(tab('How far off it is'))
    expect(container.querySelectorAll('.lxc-plain-columns li')).toHaveLength(4)
    expect(screen.getByText(/Median miss on the 100-row test\. lynxhorizon: 23\.0s/)).toHaveClass('sr-only')

    fireEvent.click(tab('Lynxpace, the app'))
    expect(screen.getByRole('link', { name: 'Lynxpace' })).toHaveAttribute('href', LYNXPACE_URL)
    expect(screen.getByRole('link', { name: 'technical report' })).toHaveAttribute('href', REPORT_URL)
  })

  it('runs the countdown outside the live region, so it does not chatter', () => {
    const { container } = render(<LynxhorizonClay />)
    run(0.1)
    fireEvent.click(tab('Lynxpace, the app'))
    const eta = () => container.querySelector('.lxc-plain-run b')!
    expect(eta().textContent).toBe('2m 45s')
    run(4)
    expect(eta().textContent).not.toBe('2m 45s')
    expect(eta().closest('[aria-live]')).toBeNull()
    expect(container.querySelector('.lxc-plain')).toHaveAttribute('aria-hidden', 'true')
  })

  it('moves to the second tab by itself once, unless the visitor got there first', () => {
    const first = render(<LynxhorizonClay />)
    run(5)
    expect(tab('What a guess costs')).toHaveAttribute('aria-pressed', 'true')
    first.unmount()
    render(<LynxhorizonClay />)
    fireEvent.click(tab('What it does'))
    run(6)
    expect(tab('What it does')).toHaveAttribute('aria-pressed', 'true')
  })

  it('stops its frames while the tab is hidden and when it unmounts', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    const { unmount } = render(<LynxhorizonClay />)
    expect(frames).toHaveLength(0)
    hidden.mockReturnValue(false)
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(frames).toHaveLength(1)
    unmount()
    expect(frames).toHaveLength(0)
  })
})
