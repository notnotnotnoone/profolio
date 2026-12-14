import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { CompletionistDemo } from './CompletionistDemo'

function type(box: HTMLTextAreaElement, value: string) {
  fireEvent.change(box, { target: { value } })
  box.setSelectionRange(value.length, value.length)
  fireEvent.select(box)
}

describe('CompletionistDemo', () => {
  it('shows the glass list with a Tab badge when typing a partial word', () => {
    render(<CompletionistDemo />)
    const box = screen.getByRole('textbox') as HTMLTextAreaElement
    type(box, 'th')
    const list = screen.getByRole('listbox')
    expect(list).toBeInTheDocument()
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('the')
    expect(within(list).getByText('Tab')).toBeInTheDocument()
  })

  it('Tab replaces the partial word with the top suggestion and keeps focus in the box', () => {
    render(<CompletionistDemo />)
    const box = screen.getByRole('textbox') as HTMLTextAreaElement
    type(box, 'hello th')
    const notPrevented = fireEvent.keyDown(box, { key: 'Tab' })
    expect(notPrevented).toBe(false) // preventDefault was called: focus stays put
    expect(box.value).toBe('hello the')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('Enter never accepts', () => {
    render(<CompletionistDemo />)
    const box = screen.getByRole('textbox') as HTMLTextAreaElement
    type(box, 'th')
    const notPrevented = fireEvent.keyDown(box, { key: 'Enter' })
    expect(notPrevented).toBe(true)
    expect(box.value).toBe('th')
  })

  it('does not swallow Tab when no list is open', () => {
    render(<CompletionistDemo />)
    const box = screen.getByRole('textbox') as HTMLTextAreaElement
    expect(fireEvent.keyDown(box, { key: 'Tab' })).toBe(true)
  })

  it('Escape closes the list', () => {
    render(<CompletionistDemo />)
    const box = screen.getByRole('textbox') as HTMLTextAreaElement
    type(box, 'th')
    fireEvent.keyDown(box, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('the list stays closed after a Tab accept moves the caret, until the next keystroke', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame'] })
    render(<CompletionistDemo />)
    const box = screen.getByRole('textbox') as HTMLTextAreaElement
    type(box, 'hello th')
    fireEvent.keyDown(box, { key: 'Tab' })
    vi.runAllTimers() // the accept puts the caret after "the" on the next frame, which fires select
    fireEvent.select(box)
    expect(box.value).toBe('hello the')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    type(box, 'hello the w')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    vi.useRealTimers()
  })

  describe('hint', () => {
    afterEach(() => {
      // @ts-expect-error restore jsdom default (no matchMedia)
      delete window.matchMedia
    })
    const pointer = (coarse: boolean) => {
      window.matchMedia = ((q: string) =>
        ({ matches: q === '(pointer: coarse)' && coarse, media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList) as typeof window.matchMedia
    }

    it('names Tab and Enter with a fine pointer', () => {
      pointer(false)
      const { container } = render(<CompletionistDemo />)
      expect(container.querySelector('.cdemo__hint')).toHaveTextContent('Tab accepts, Enter never does.')
    })

    it('says to tap a suggestion with a coarse pointer (phones)', () => {
      pointer(true)
      const { container } = render(<CompletionistDemo />)
      const hint = container.querySelector('.cdemo__hint')
      expect(hint).toHaveTextContent('tap a suggestion')
      expect(hint).not.toHaveTextContent('Tab')
    })
  })
})
