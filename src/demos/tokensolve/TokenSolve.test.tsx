/** jsdom has no WebGL, so this is also the fallback: the words and buttons tell the whole story. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TokenSolve } from './TokenSolve'

const run = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const number = () => document.querySelector('.tsv-n')!.textContent
const click = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }))
/** Runs until the big words say this. */
async function until(text: string, seconds = 60) {
  for (let i = 0; i < seconds * 4; i++) {
    if (number() === text) return
    await run(250)
  }
  throw new Error(`never said ${text}, stopped at ${number()}`)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('TokenSolve without WebGL', () => {
  it('goes from leftover plan to a merged proof', async () => {
    render(<TokenSolve />)
    await run(100)
    expect(document.querySelector('.tsv')).toHaveAttribute('data-plain')
    expect(number()).toBe('45% left')
    click(/^All 45%/)
    await until('Pick one')
    expect(screen.getByRole('button', { name: /31% chance/ })).toBeTruthy()
    click(/561 and 6601/)
    await until('Solved')
    await run(1500)
    click('Submit it')
    await until('Merged')
    await run(5000)
    expect(screen.getByText('This part is real')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'See the proof ↗' })).toHaveAttribute('href', expect.stringContaining('/pull/388403'))
  }, 60000)

  it('a small budget runs out, and burying it still leads to one that worked', async () => {
    render(<TokenSolve />)
    await run(100)
    click(/^10%/)
    await until('Pick one')
    click(/561 and 6601/)
    await until('0%')
    await run(1000)
    expect(document.querySelector('.tsv-meter')!.textContent).toContain('0% of your plan')
    click('Bury it')
    await until('Buried')
    click('See one that worked')
    await until('Merged')
  }, 60000)

  it('a hard wall goes on to the next problem by itself', async () => {
    render(<TokenSolve />)
    await run(100)
    click(/^All 45%/)
    await until('Pick one')
    click(/A399998/)
    await until('Hard wall')
    await until('Next up', 20)
    await until('Solved')
  }, 60000)

  it('leaves nothing running when its panel closes', async () => {
    const { unmount } = render(<TokenSolve />)
    await run(500)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
