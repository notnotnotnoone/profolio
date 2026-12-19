import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Footer } from './Footer'

describe('Footer', () => {
  it('keeps the contact link and replay button, with no about copy', () => {
    render(<Footer onReplay={() => {}} />)
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/notnotnotnoone')
    expect(screen.queryByRole('region', { name: 'About' })).toBeNull()
    expect(screen.queryByText(/notnotnotnoone/i)).toBeNull()
    expect(screen.queryByText(/keep working|weird idea|each one its own look/i)).toBeNull()
    expect(screen.getByRole('button', { name: 'Replay boot' })).toBeInTheDocument()
  })

  it('calls onReplay when Replay boot is pressed', () => {
    const onReplay = vi.fn()
    render(<Footer onReplay={onReplay} />)
    fireEvent.click(screen.getByRole('button', { name: 'Replay boot' }))
    expect(onReplay).toHaveBeenCalledTimes(1)
  })
})
