import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TokenSuiteNotes } from '../demos/PitchNotes'
import { Suite } from './Suite'

let report: (looks: Array<{ isIntersecting: boolean; intersectionRatio: number }>) => void
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  let first = true
  vi.stubGlobal('IntersectionObserver', class {
    constructor(tell: typeof report) {
      if (first) report = tell
      first = false
    }
    observe() {}
    disconnect() {}
  })
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const arrive = () => act(async () => report([{ isIntersecting: true, intersectionRatio: 0.7 }]))
const open = () => document.querySelector('.deck-col[data-open="true"] h2')?.textContent
const strips = () => Array.from(document.querySelectorAll('[data-strip-index] .strip-name'), (e) => e.textContent)

describe("the Token Suite's deck", () => {
  it('stands as three ribbons, then opens by itself once you scroll to it', async () => {
    render(<Suite awake />)
    expect(strips()).toEqual(['TokenShare', 'TokenSolve', 'TokenBuild'])
    expect(screen.getByText('01/03')).toBeTruthy()
    await arrive()
    expect(open()).toBe('TokenSolve')
    expect(strips()).toEqual(['TokenShare', 'TokenBuild'])
  })

  it('stays shut while the first deck is still opening', async () => {
    render(<Suite awake={false} />)
    await arrive()
    expect(open()).toBeUndefined()
  })

  it('switches by click, and by arrow keys only while it is the deck in view', async () => {
    render(<Suite awake />)
    await arrive()
    fireEvent.click(document.querySelector('[data-strip-index="0"]')!)
    expect(open()).toBe('TokenShare')
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(open()).toBe('TokenShare')
    document.querySelector('.suite')!.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 5000)
    for (const name of ['TokenSolve', 'TokenBuild', 'TokenBuild']) {
      fireEvent.keyDown(document.body, { key: 'ArrowRight' })
      expect(open()).toBe(name)
    }
  })

  it('a name in the first deck goes down and opens that app', async () => {
    render(
      <>
        <TokenSuiteNotes />
        <Suite awake />
      </>,
    )
    fireEvent.click(screen.getByText('TokenBuild', { selector: '.pn-go' }))
    await waitFor(() => expect(open()).toBe('TokenBuild'))
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
  })
})
