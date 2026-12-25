import { describe, it, expect } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { TopBar } from './TopBar'

describe('TopBar', () => {
  it('shows the handle without a headline', () => {
    render(<TopBar />)
    expect(screen.getByText('notnotnotnoone')).toBeInTheDocument()
    expect(screen.queryByText(/Apps and tools built to keep working/)).toBeNull()
  })

  it('links to GitHub, the only contact route', () => {
    render(<TopBar />)
    expect(screen.getByRole('link', { name: /github/i })).toHaveAttribute('href', 'https://github.com/notnotnotnoone')
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  it('dips the ink when the page tone flips, then lets go', async () => {
    const { container } = render(<TopBar />)
    const bar = container.querySelector<HTMLElement>('.topbar')!
    document.documentElement.dataset.tone = 'light'
    await waitFor(() => expect(bar.dataset.swap).toBe('light'))
    delete document.documentElement.dataset.tone
    await waitFor(() => expect(bar.dataset.swap).toBe('dark'))
  })
})
