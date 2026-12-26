import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { CompletionistDemo } from './CompletionistDemo'
import guesses from './guesses.json'

const setup = () => {
  render(<CompletionistDemo />)
  return screen.getByRole('textbox') as HTMLTextAreaElement
}
const type = (box: HTMLTextAreaElement, value: string) => {
  box.focus()
  fireEvent.change(box, { target: { value } })
}

describe('CompletionistDemo', () => {
  it('shows the list with Tab on the first row when typing a partial word', () => {
    const box = setup()
    type(box, 'th')
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('the')
    expect(within(screen.getByRole('listbox')).getByText('Tab')).toBeInTheDocument()
  })

  it('Tab finishes the word, keeps focus, and the list stays closed until the next key', () => {
    const box = setup()
    type(box, 'hello th')
    expect(fireEvent.keyDown(box, { key: 'Tab' })).toBe(false)
    expect(box.value).toBe('hello the')
    expect(box).toHaveFocus()
    fireEvent.select(box)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    type(box, 'hello the w')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('Enter never accepts, and Tab is left alone when no list is open', () => {
    const box = setup()
    expect(fireEvent.keyDown(box, { key: 'Tab' })).toBe(true)
    type(box, 'th')
    expect(fireEvent.keyDown(box, { key: 'Enter' })).toBe(true)
    expect(box.value).toBe('th')
  })

  it('Escape closes the list', () => {
    const box = setup()
    type(box, 'th')
    fireEvent.keyDown(box, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('a click takes a row and keeps the text that was there', () => {
    const box = setup()
    type(box, 'hello th')
    fireEvent.pointerDown(screen.getAllByRole('option')[0])
    expect(box.value).toBe('hello the')
  })

  it('names the tense of the sentence', () => {
    const box = setup()
    expect(screen.getByText('Tense —')).toBeInTheDocument()
    type(box, 'Yesterday I ')
    expect(screen.getByText('Tense Past')).toBeInTheDocument()
    type(box, 'Yesterday I left. Now I ')
    expect(screen.getByText('Tense Present')).toBeInTheDocument()
  })

  it('switches the page between light and dark', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Dark page' }))
    expect(document.querySelector('.cm-win')).toHaveAttribute('data-mode', 'dark')
  })

  it('shows the trained model beside the word list, and steps through letters', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'The model I trained' }))
    const model = screen.getByRole('list', { name: 'Trained model guesses' })
    expect(model).toHaveTextContent('onion94%')
    fireEvent.click(screen.getByRole('button', { name: 'Type a letter' }))
    expect(model).toHaveTextContent('olive95%')
    fireEvent.click(screen.getByRole('button', { name: 'Next sentence' }))
    expect(screen.getByText(/next word was/)).toHaveTextContent(guesses[1].word)
  })

  it('the shown guesses include one the model gets wrong at first', () => {
    expect(guesses.some((g) => g.guesses[1][0][0] !== g.word)).toBe(true)
    for (const g of guesses) for (const row of g.guesses) expect(row.length).toBeGreaterThan(0)
  })

  describe('on a phone', () => {
    afterEach(() => vi.unstubAllGlobals())
    it('says to tap, and shows no Tab key', () => {
      vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)', media: q, addEventListener() {}, removeEventListener() {} }))
      const box = setup()
      type(box, 'th')
      expect(document.querySelector('.cdemo__hint')).toHaveTextContent('tap a suggestion')
      expect(screen.queryByText('Tab')).not.toBeInTheDocument()
    })
  })
})
