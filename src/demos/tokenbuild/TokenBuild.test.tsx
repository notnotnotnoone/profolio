import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TOKENBUILD } from '../../data/projects'
import { TOKENBUILD_COPY } from '../../panel/copy'
import { SUITE_THEMES, TOKENBUILD_LOOKS } from '../../panel/themes'
import { FlagshipPanel } from '../../panel/FlagshipPanel'
import { TokenBuild } from './TokenBuild'

const run = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const show = () => render(<FlagshipPanel project={TOKENBUILD} theme={SUITE_THEMES[2]} index={2} isOpen {...TOKENBUILD_COPY} stage={<TokenBuild />} />)
const section = () => document.querySelector<HTMLElement>('.panel')!
/** Clicks a button as soon as it's there. */
async function click(name: RegExp | string, seconds = 40) {
  for (let i = 0; i < seconds * 4; i++) {
    const b = screen.queryByRole('button', { name })
    if (b) {
      fireEvent.click(b)
      return run(50)
    }
    await run(250)
  }
  throw new Error(`no button ${name}`)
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

describe('TokenBuild', () => {
  it('a night ends in a page you can keep, and the section takes on its look', async () => {
    show()
    await click(/^Big swing/)
    await run(3000)
    expect(document.querySelectorAll('.tbd-chips .good')).toHaveLength(4)
    await click('Accept the 4 safe ones')
    await run(500)
    await click('Open yours')
    expect(screen.getByText('Trade-off: it looks less serious now.')).toBeTruthy()
    await click('Keep it')
    await run(6000)
    expect(section().dataset.look).toBe('pillow')
    expect(section().style.getPropertyValue('--bg')).toBe(TOKENBUILD_LOOKS.pillow['--bg'])
    expect(screen.getByText('4 changes are in.')).toBeTruthy()
    await click('Put it back')
    expect(section().dataset.look).toBe('dull')
  }, 60000)

  it('the night can be skipped, and the next agents hear why you said no', async () => {
    show()
    await click(/^Go nuts/)
    await click('Skip to morning')
    await click('Open yours')
    await click('The words')
    await run(2000)
    expect(document.querySelector('.tbd-after .tbd-loud')).toBeTruthy()
    await click('No thanks')
    await click('Too loud')
    await click('Try another night')
    expect(document.querySelector('.tbd-after')!.childElementCount).toBe(0)
    await click(/^Tidy up/)
    await run(2000)
    expect(screen.getByText(/Last time you said “Too loud”/)).toBeTruthy()
  }, 60000)

  it('the before and after line moves with the arrow keys, not the deck', async () => {
    show()
    await click(/^Tidy up/)
    await click('Skip to morning')
    await click('Open yours')
    await run(2000)
    const grip = screen.getByRole('slider', { name: 'Before and after' })
    expect(grip).toHaveAttribute('aria-valuenow', '58')
    // fireEvent returns false when the key was taken.
    expect(fireEvent.keyDown(grip, { key: 'ArrowLeft' })).toBe(false)
    expect(grip).toHaveAttribute('aria-valuenow', '63')
  }, 60000)

  it('leaves nothing running when its panel closes', async () => {
    const { unmount } = show()
    await click(/^Go nuts/)
    await run(1000)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  }, 60000)
})
