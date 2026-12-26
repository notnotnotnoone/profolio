/** jsdom has no WebGL, so this is also the fallback. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetAutoplay, Tokenshare } from './Tokenshare'

const frames = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const number = (root: Element) => Number(root.querySelector('.tks-number')!.textContent)

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  resetAutoplay()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('TokenShare without WebGL', () => {
  it('shows the rows and the number instead of a blank stage', () => {
    const { container } = render(<Tokenshare />)
    frames(100)
    expect(container.querySelectorAll('.tks-plain--all li')).toHaveLength(5)
    expect(container.querySelector('canvas')).toBeNull()
    expect(number(container)).toBeGreaterThan(100)
    expect(screen.getByText(/Example year\. Not sharing\./)).toBeTruthy()
  })

  it('shares and stops sharing', () => {
    const { container } = render(<Tokenshare />)
    frames(100)
    const wasted = number(container)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect(number(container)).toBeLessThan(wasted / 2)
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }))
    expect(number(container)).toBe(wasted)
  })

  it('zooms into a plan, limits a friend, and comes back with Escape', () => {
    const { container } = render(<Tokenshare />)
    frames(100)
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in to Maya’s plan' }))
    expect(container.querySelectorAll('.tks-plain--one > div > span')).toHaveLength(52)
    const deleted = number(container)
    fireEvent.change(screen.getByRole('slider', { name: 'Your weekly limit on Maya’s plan, percent' }), { target: { value: '30' } })
    expect(number(container)).toBeLessThan(deleted)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.getByRole('button', { name: 'Zoom in to Maya’s plan' })).toBeTruthy()
  })

  it('plays itself once: shares, then zooms into your plan', () => {
    const { container, unmount } = render(<Tokenshare />)
    frames(4200)
    expect(screen.getByRole('button', { name: 'Stop sharing' })).toBeTruthy()
    frames(5500)
    expect(container.querySelector('.tks')!.getAttribute('data-near')).toBe('true')
    unmount()
    render(<Tokenshare />)
    frames(10000)
    expect(screen.getByRole('button', { name: 'Share' })).toBeTruthy()
  })

  it('stops playing at the first touch', () => {
    const { container } = render(<Tokenshare />)
    frames(500)
    fireEvent.pointerDown(container.querySelector('.tks-stage')!)
    frames(10000)
    expect(screen.getByRole('button', { name: 'Share' })).toBeTruthy()
  })

  it('leaves a plain scroll alone and takes a pinch for itself', () => {
    const { container } = render(<Tokenshare />)
    frames(100)
    const box = container.querySelector('.tks')!
    const scroll = new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true })
    act(() => void box.dispatchEvent(scroll))
    expect(scroll.defaultPrevented).toBe(false)
    const pinch = new WheelEvent('wheel', { deltaY: -120, ctrlKey: true, bubbles: true, cancelable: true })
    act(() => void box.dispatchEvent(pinch))
    expect(pinch.defaultPrevented).toBe(true)
    expect(box.getAttribute('data-near')).toBe('true')
  })

  it('stops asking for frames once it is gone', () => {
    const { unmount } = render(<Tokenshare />)
    frames(100)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
