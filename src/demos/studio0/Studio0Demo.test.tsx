import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ObjectTypesList, STUDIO0_OBJECT_TYPES } from './ObjectTypesList'
import { Studio0Demo } from './Studio0Demo'
import { EXAMPLES } from './sortClient'

const ERRORISH = /error|fail|429|502|offline|unavailable|try again|went wrong/i

function stubSpeech(value: unknown) {
  vi.stubGlobal('SpeechRecognition', value)
  vi.stubGlobal('webkitSpeechRecognition', value)
}

describe('Studio0Demo', () => {
  beforeEach(() => {
    // jsdom has no canvas: the grid quietly skips drawing
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    stubSpeech(undefined)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('shows the OG four folders, a note box, the example chips, single JEV cursor, and no embedded widget gallery', () => {
    const { container } = render(<Studio0Demo />)
    for (const name of ['MATH', 'SCIENCE', 'ENGLISH', 'CAS']) {
      expect(screen.getByRole('listitem', { name: new RegExp(`^${name},`) })).toBeInTheDocument()
    }
    expect(screen.getByRole('textbox', { name: /note/i })).toBeInTheDocument()
    for (const ex of EXAMPLES) expect(screen.getByRole('button', { name: ex })).toBeInTheDocument()
    expect(container.querySelectorAll('.s0-cur')).toHaveLength(1)
    expect(container.querySelector('.s0-cur')).toHaveAttribute('data-r', 'jev')
    expect(container.querySelector('.s0-lab')).toBeNull()
    expect(screen.queryByRole('dialog', { name: /dynamic island voice pill/i })).not.toBeInTheDocument()
  })

  it('lists all 11 coded object types in ObjectTypesList', () => {
    const { container } = render(<ObjectTypesList />)
    expect(STUDIO0_OBJECT_TYPES).toHaveLength(11)
    for (const kind of ['run', 'countdown', 'habit', 'steps', 'drill', 'bring', 'focus', 'quest', 'waiting', 'ping', 'cas']) {
      expect(container.querySelector(`.s0-obj-item[data-kind="${kind}"]`)).toBeInTheDocument()
    }
  })

  it('hides the mic when the browser has no speech recognition', () => {
    render(<Studio0Demo />)
    expect(screen.queryByRole('button', { name: /voice/i })).not.toBeInTheDocument()
  })

  it('shows the mic when speech recognition exists and expands the Voice Pill only when pressed', () => {
    stubSpeech(
      class {
        start() {}
        stop() {}
      },
    )
    render(<Studio0Demo />)
    expect(screen.queryByRole('dialog', { name: /dynamic island voice pill/i })).not.toBeInTheDocument()
    const mic = screen.getByRole('button', { name: /voice/i })
    expect(mic).toHaveAttribute('title', "Voice uses your browser's speech service")
    expect(mic).toHaveAccessibleDescription("Voice uses your browser's speech service")

    fireEvent.click(mic)
    expect(screen.getByRole('dialog', { name: /dynamic island voice pill/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /stop and collapse voice pill/i }))
    expect(screen.queryByRole('dialog', { name: /dynamic island voice pill/i })).not.toBeInTheDocument()
  })

  it('lands focus in the voice pill, closes it on Escape, and returns focus to the mic key', async () => {
    stubSpeech(
      class {
        start() {}
        stop() {}
      },
    )
    render(<Studio0Demo />)
    const mic = screen.getByRole('button', { name: /speak a note/i })
    mic.focus()
    fireEvent.click(mic)
    const input = screen.getByLabelText('Spoken phrase')
    expect(input).toHaveFocus()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: /dynamic island voice pill/i })).not.toBeInTheDocument()
    await waitFor(() => expect(mic).toHaveFocus())
  })

  it('files a note locally when the API says 429, with no error text anywhere', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":"slow down"}', { status: 429 })))
    render(<Studio0Demo />)
    const science = screen.getByRole('listitem', { name: /^SCIENCE,/ })
    const before = Number(science.getAttribute('aria-label')!.match(/(\d+) notes?/)![1])

    fireEvent.click(screen.getByRole('button', { name: 'finish the lab report' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })

    expect(screen.getByRole('listitem', { name: new RegExp(`^SCIENCE, ${before + 1} notes`) })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/SCIENCE/)
    expect(document.body.textContent).not.toMatch(ERRORISH)
  })

  it('files a typed note when the API hangs, with no error text', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<Studio0Demo />)
    const box = screen.getByRole('textbox', { name: /note/i })
    fireEvent.change(box, { target: { value: 'chapter 4 vocab' } })
    fireEvent.submit(box.closest('form')!)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(screen.getByRole('listitem', { name: /^ENGLISH, \d+ notes/ })).toHaveTextContent('chapter 4 vocab')
    expect(document.body.textContent).not.toMatch(ERRORISH)
    expect((box as HTMLInputElement).value).toBe('')
  })
})
