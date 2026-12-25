import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Archive } from '../archive/Archive'
import { ARCHIVE } from '../data/projects'
import { ProjectBar } from './ProjectBar'

describe('ProjectBar', () => {
  it('links every other project to its own stop in the archive', () => {
    const { container } = render(
      <>
        <ProjectBar />
        <Archive />
      </>,
    )
    const links = within(screen.getByRole('navigation', { name: 'Other Projects' })).getAllByRole('link')
    expect(links.map((a) => a.getAttribute('href'))).toEqual(ARCHIVE.map((p) => `#${p.id}`))
    for (const a of links) expect(container.querySelector(`.archive ${a.getAttribute('href')}`)).not.toBeNull()
  })

  it('glides there, but leaves modified clicks to the browser', () => {
    const { container } = render(
      <>
        <ProjectBar />
        <Archive />
      </>,
    )
    const stop = container.querySelector<HTMLElement>(`#${ARCHIVE[2].id}`)!
    stop.scrollIntoView = vi.fn()
    const link = screen.getByRole('link', { name: ARCHIVE[2].name })
    fireEvent.click(link, { ctrlKey: true })
    expect(stop.scrollIntoView).not.toHaveBeenCalled()
    fireEvent.click(link)
    expect(stop.scrollIntoView).toHaveBeenCalledOnce()
  })
})

describe('ProjectBar motion hooks', () => {
  it('is simply there when no opening covers it', () => {
    render(<ProjectBar />)
    expect(screen.getByRole('navigation', { name: 'Other Projects' })).toHaveAttribute('data-wave', 'idle')
  })

  it('waits under the opening and plays once it reveals the deck', async () => {
    const { container } = render(
      <>
        <div className="intro" data-state="play" />
        <ProjectBar />
      </>,
    )
    const nav = screen.getByRole('navigation', { name: 'Other Projects' })
    expect(nav).toHaveAttribute('data-wave', 'wait')
    container.querySelector<HTMLElement>('.intro')!.dataset.state = 'reveal'
    await waitFor(() => expect(nav).toHaveAttribute('data-wave', 'in'))
  })

  it('marks the hovered item hot and lets go when the pointer leaves', () => {
    render(<ProjectBar />)
    const nav = screen.getByRole('navigation', { name: 'Other Projects' })
    const link = screen.getByRole('link', { name: ARCHIVE[1].name })
    fireEvent.pointerOver(link)
    expect(link).toHaveAttribute('data-hot')
    expect(nav).toHaveAttribute('data-hl', 'on')
    fireEvent.pointerLeave(nav)
    expect(link).not.toHaveAttribute('data-hot')
    expect(nav).toHaveAttribute('data-hl', 'off')
  })
})
