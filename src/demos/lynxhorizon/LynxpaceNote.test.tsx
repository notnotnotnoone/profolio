import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LynxpaceNote } from './LynxpaceNote'
import { LYNXPACE_URL } from './logic'

describe('LynxpaceNote', () => {
  it('stamps MADE FOR LYNXPACE and links the github.com/zefa77/lynxpace repo', () => {
    render(<LynxpaceNote />)
    const note = screen.getByRole('complementary', { name: 'Made for Lynxpace' })
    expect(note).toHaveTextContent('MADE FOR LYNXPACE')
    const link = screen.getByRole('link', { name: /github\.com\/zefa77\/lynxpace/ })
    expect(link).toHaveAttribute('href', LYNXPACE_URL)
    expect(link).toHaveAttribute('href', 'https://github.com/zefa77/lynxpace')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
    expect(note).toContainElement(link)
  })
})
