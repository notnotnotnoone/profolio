import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { Archive } from './Archive'
import { ARCHIVE, FLAGSHIPS } from '../data/projects'
import { LOGOS } from '../logos'

describe('Archive', () => {
  it('renders 6 cards in ARCHIVE order', () => {
    render(<Archive />)
    const cards = screen.getAllByRole('listitem')
    expect(cards).toHaveLength(6)
    cards.forEach((card, i) => {
      expect(within(card).getByRole('heading', { name: ARCHIVE[i].name })).toBeInTheDocument()
    })
  })

  it('each card has logo, line, MMM YYYY date and two link slots', () => {
    render(<Archive />)
    const cards = screen.getAllByRole('listitem')
    cards.forEach((card, i) => {
      const p = ARCHIVE[i]
      expect(within(card).getByRole('img', { name: p.name })).toBeInTheDocument()
      expect(within(card).getByText(p.line)).toBeInTheDocument()
      expect(card.querySelector('time')).toHaveTextContent(/^[A-Z][a-z]{2} 2026$/)
      expect(card.querySelectorAll('.archive-link')).toHaveLength(2)
    })
    const first = within(cards[0]).getByText(/Dec 2026/)
    expect(first).toBeInTheDocument()
    expect(within(cards[0]).getByRole('link', { name: 'Live ↗' })).toHaveAttribute('href', ARCHIVE[0].primary.href)
    expect(within(cards[1]).getByText('no live site')).not.toHaveAttribute('href')
  })

  it('every ProjectId has a logo', () => {
    for (const p of [...FLAGSHIPS, ...ARCHIVE]) {
      expect(typeof LOGOS[p.id]).toBe('function')
    }
    expect(Object.keys(LOGOS)).toHaveLength(9)
  })
})
