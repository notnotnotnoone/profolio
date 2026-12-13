import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { FlexrouterDemo } from './FlexrouterDemo'

describe('FlexrouterDemo', () => {
  it('offers a KILL toggle on every provider', () => {
    render(<FlexrouterDemo />)
    for (const p of ['googleai', 'groq', 'llm7', 'mistral']) {
      const btn = screen.getByRole('button', { name: `Kill ${p}` })
      expect(btn).toHaveAttribute('aria-pressed', 'false')
    }
  })
  it('toggles a provider down and back', () => {
    render(<FlexrouterDemo />)
    fireEvent.click(screen.getByRole('button', { name: 'Kill groq' }))
    const revive = screen.getByRole('button', { name: 'Revive groq' })
    expect(revive).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(revive)
    expect(screen.getByRole('button', { name: 'Kill groq' })).toBeInTheDocument()
  })
  it('says the traffic is real and recorded', () => {
    render(<FlexrouterDemo />)
    expect(screen.getByText(/real recorded traffic/i)).toBeInTheDocument()
  })
})
