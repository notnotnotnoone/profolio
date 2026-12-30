/** jsdom has no WebGL, so this is also the fallback. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TokenSuite } from './TokenSuite'

vi.mock('./warm', () => ({ borrowPlant: () => Promise.reject(new Error('no WebGL2')) }))

const run = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const number = (root: Element) => root.querySelector('.tsu-number')!.textContent

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Token Suite without WebGL', () => {
  it('spends some of the week, then says what is about to be lost', async () => {
    const { container } = render(<TokenSuite />)
    expect(number(container)).toBe('100%')
    await run(6000)
    expect(container.querySelector('.tsu-tank')).toBeTruthy()
    expect(number(container)).toBe('64%')
    expect(container.querySelector('.tsu-head p')!.textContent).toContain('On Sunday it’s gone.')
  })

  it('each app uses some of what is left, and it can start over', async () => {
    const { container } = render(<TokenSuite />)
    await run(6000)
    for (const name of [/^TokenShare/, /^TokenSolve/, /^TokenBuild/]) fireEvent.click(screen.getByRole('button', { name }))
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(3)
    await run(8000)
    expect(number(container)).toBe('10%')
    expect(screen.getByText('Solved and checked')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(number(container)).toBe('64%')
    expect(screen.queryByRole('button', { pressed: true })).toBeNull()
  })
})
