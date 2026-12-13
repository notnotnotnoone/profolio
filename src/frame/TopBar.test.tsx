import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TopBar } from './TopBar'

describe('TopBar', () => {
  it('shows the handle and the exact headline', () => {
    render(<TopBar />)
    expect(screen.getByText('notnotnotnoone')).toBeInTheDocument()
    expect(
      screen.getByText('Apps and tools built to keep working. AI only where it earns its place.'),
    ).toBeInTheDocument()
  })

  it('links to GitHub and Contact', () => {
    render(<TopBar />)
    expect(screen.getByRole('link', { name: /github/i })).toHaveAttribute('href', 'https://github.com/notnotnotnoone')
    expect(screen.getByRole('link', { name: /contact/i })).toBeInTheDocument()
  })
})
