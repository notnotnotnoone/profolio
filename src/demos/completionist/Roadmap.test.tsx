import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Roadmap } from './Roadmap'

describe('Roadmap', () => {
  it('is a scroll owner with exit signs', () => {
    const { container } = render(<Roadmap />)
    expect(container.querySelector('[data-scroll-owner]')).not.toBeNull()
    expect(screen.getByText('EXIT 1.0.0')).toBeInTheDocument()
  })
  it('cancels wheel events it consumes', () => {
    const { container } = render(<Roadmap />)
    const root = container.querySelector('[data-scroll-owner]') as HTMLElement
    // jsdom has no layout (clientWidth 0), so the whole road is scrollable
    expect(fireEvent.wheel(root, { deltaY: 80 })).toBe(false)
  })
})
