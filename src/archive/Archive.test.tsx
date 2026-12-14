import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { Archive } from './Archive'
import { ARCHIVE, FLAGSHIPS } from '../data/projects'
import { LOGOS } from '../logos'

describe('Other Projects', () => {
  it('renders the Other Projects heading and all 8 cards in order', () => {
    const { container } = render(<Archive />)
    expect(screen.getByRole('heading', { name: 'Other Projects' })).toBeInTheDocument()
    const list = container.querySelector('.archive-list')!
    const cards = Array.from(list.children) as HTMLElement[]
    expect(cards).toHaveLength(8)
    cards.forEach((card, i) => {
      expect(within(card).getByRole('heading', { name: ARCHIVE[i].name })).toBeInTheDocument()
    })
  })

  it('each card has logo, screenshot, descriptions, MMM YYYY date and two link slots', () => {
    render(<Archive />)
    const heading = screen.getByRole('heading', { name: 'Other Projects' })
    const section = heading.closest('section')!
    const cards = Array.from(section.querySelectorAll(':scope > ul > li')) as HTMLElement[]
    expect(cards).toHaveLength(ARCHIVE.length)
    cards.forEach((card, i) => {
      const p = ARCHIVE[i]
      expect(within(card).getByRole('img', { name: p.name })).toBeInTheDocument()
      expect(within(card).getByRole('img', { name: p.screenshotAlt })).toHaveAttribute('src', p.screenshot)
      expect(within(card).getByText(p.line)).toBeInTheDocument()
      expect(within(card).getByText(p.details)).toBeInTheDocument()
      expect(card.querySelector('time')).toHaveTextContent(/^[A-Z][a-z]{2} 2026$/)
      expect(card.querySelectorAll('.archive-link')).toHaveLength(2)
    })
    const claus = cards.find((c) => within(c).queryByRole('heading', { name: 'ClausBook' }))!
    expect(within(claus).getByRole('link', { name: 'Live ↗' })).toHaveAttribute(
      'href',
      ARCHIVE.find((p) => p.id === 'clausbook')!.primary.href,
    )
  })

  it('every ProjectId has a logo', () => {
    for (const p of [...FLAGSHIPS, ...ARCHIVE]) {
      expect(typeof LOGOS[p.id]).toBe('function')
    }
    expect(Object.keys(LOGOS)).toHaveLength(11)
  })
})
