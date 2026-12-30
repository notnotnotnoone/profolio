import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { Archive } from './Archive'
import { ARCHIVE, FLAGSHIPS, SUITE } from '../data/projects'
import { LOGOS } from '../logos'

describe('Other Projects', () => {
  it('renders the Other Projects heading and all cards in order', () => {
    const { container } = render(<Archive />)
    expect(screen.getByRole('heading', { name: 'Other Projects' })).toBeInTheDocument()
    const list = container.querySelector('.archive-list')!
    const cards = Array.from(list.children) as HTMLElement[]
    expect(cards).toHaveLength(ARCHIVE.length)
    cards.forEach((card, i) => {
      expect(within(card).getByRole('heading', { name: ARCHIVE[i].name })).toBeInTheDocument()
    })
  })

  it('each card has logo, screenshot, descriptions, MMM YYYY date and two link slots', () => {
    render(<Archive />)
    const heading = screen.getByRole('heading', { name: 'Other Projects' })
    const section = heading.closest('section')!
    const cards = Array.from(section.querySelectorAll('.archive-list > li')) as HTMLElement[]
    expect(cards).toHaveLength(ARCHIVE.length)
    cards.forEach((card, i) => {
      const p = ARCHIVE[i]
      expect(within(card).getByRole('img', { name: p.screenshotAlt })).toHaveAttribute('src', p.screenshot)
      expect(within(card).getByText(p.line)).toBeInTheDocument()
      expect(within(card).getByText(p.details)).toBeInTheDocument()
      expect(card.querySelector('time')).toHaveTextContent(/^[A-Z][a-z]{2} 2026$/)
      expect(card.querySelectorAll('.archive-link')).toHaveLength(2)
    })
  })

  it('has one jump button per project, with its logo and the current one marked', () => {
    render(<Archive />)
    const nav = screen.getByRole('navigation', { name: 'Jump to a project' })
    const buttons = within(nav).getAllByRole('button')
    expect(buttons.map((b) => b.title)).toEqual(ARCHIVE.map((p) => p.name))
    buttons.forEach((b, i) => expect(within(b).getByRole('img', { name: ARCHIVE[i].name })).toBeInTheDocument())
    expect(buttons.map((b) => b.getAttribute('aria-current'))).toEqual(ARCHIVE.map((_, i) => String(i === 0)))
  })

  it('every ProjectId has a logo', () => {
    for (const p of [...FLAGSHIPS, ...SUITE, ...ARCHIVE]) {
      expect(typeof LOGOS[p.id]).toBe('function')
    }
    expect(Object.keys(LOGOS)).toHaveLength(FLAGSHIPS.length + SUITE.length + ARCHIVE.length)
  })
})
