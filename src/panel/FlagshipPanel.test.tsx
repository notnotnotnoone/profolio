import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FLAGSHIPS } from '../data/projects'
import { BODIES, PITCH_BACKDROPS, PITCH_EXTRAS, STAGES } from '../demos/stages'
import { FlagshipPanel } from './FlagshipPanel'
import { THEMES } from './themes'

const IDX = [0, 1, 2, 3, 4] as const

function panel(i: 0 | 1 | 2 | 3 | 4, isOpen: boolean, overrides: Partial<React.ComponentProps<typeof FlagshipPanel>> = {}) {
  const project = FLAGSHIPS[i]
  return (
    <FlagshipPanel
      project={project}
      theme={THEMES[project.id as keyof typeof THEMES]}
      index={i}
      isOpen={isOpen}
      hook="Hook line"
      pitch="Pitch text."
      spec={[['stack', 'TS']]}
      stage={<div>stage-{i}</div>}
      {...overrides}
    />
  )
}

describe('FlagshipPanel', () => {
  it.each(IDX)('open panel %i ends its header with the two link slots', (i) => {
    const { container } = render(panel(i, true))
    const header = container.querySelector('.panel-header') as HTMLElement
    const kids = Array.from(header.children)
    expect(kids.length).toBeGreaterThanOrEqual(3)
    expect(kids[kids.length - 2].textContent).toBe(FLAGSHIPS[i].primary.label)
    expect(kids[kids.length - 1].textContent).toBe(FLAGSHIPS[i].repo.label)
    expect(screen.getByText(`stage-${i}`)).toBeInTheDocument()
  })

  it('a slot without href is a non-link with aria-disabled', () => {
    const project = { ...FLAGSHIPS[0], primary: { label: 'no live site' } }
    render(panel(0, true, { project }))
    const el = screen.getByText('no live site')
    expect(el.tagName).not.toBe('A')
    expect(el).toHaveAttribute('aria-disabled', 'true')
  })

  it('Completionist primary reads Download ↗ and is a link', () => {
    render(panel(3, true))
    expect(screen.getByRole('link', { name: 'Download ↗' })).toHaveAttribute('href', expect.stringContaining('releases'))
  })

  it.each(IDX)('closed panel %i renders only the strip, with nothing interactive', (i) => {
    const { container } = render(panel(i, false))
    expect(screen.getByText(`0${i + 1}/05`)).toBeInTheDocument()
    expect(screen.getByText(FLAGSHIPS[i].name)).toHaveClass('strip-name')
    expect(container.querySelectorAll('.strip-rail i')).toHaveLength(5)
    expect(screen.queryByText(`stage-${i}`)).toBeNull()
    expect(container.querySelector('.panel-header')).toBeNull()
    expect(within(container).queryAllByRole('link')).toHaveLength(0)
    expect(container.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(0)
  })

  it('renders extra after the stage', () => {
    render(panel(3, true, { extra: <div>roadmap</div> }))
    expect(screen.getByText('roadmap')).toBeInTheDocument()
  })

  it('a body takes the place of the pitch and stage, inside the same shell', () => {
    const { container } = render(panel(0, true, { body: <div>picture</div> }))
    expect(screen.getByText('picture').parentElement).toHaveClass('panel-body', 'panel-body--own')
    expect(container.querySelector('.panel-pitch, .panel-stage, .panel-spec')).toBeNull()
    expect(container.querySelector('.panel-spine')).not.toBeNull()
    expect(container.querySelector('.panel-header')).not.toBeNull()
    expect(container.querySelector('.panel-footer')).not.toBeNull()
  })

  it.each(IDX)('panel %i without a body keeps the pitch and stage columns', (i) => {
    const { container } = render(panel(i, true))
    const body = container.querySelector('.panel-body') as HTMLElement
    expect(body.className).toBe('panel-body')
    expect(Array.from(body.children, (c) => c.className)).toEqual(['panel-pitch', 'panel-stage'])
  })

  it('flexrouter, tokenshare and lynxhorizon have bodies of their own; the other two keep their stage, pitch extra and backdrop', () => {
    expect(Object.keys(BODIES).sort()).toEqual(['flexrouter', 'lynxhorizon', 'tokenshare'])
    for (const map of [STAGES, PITCH_EXTRAS, PITCH_BACKDROPS]) expect(Object.keys(map).sort()).toEqual(['completionist', 'studio0'])
  })

  it('a stage or extra that throws shows one quiet line, and the rest of the panel stays', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const Boom = () => {
      throw new Error('demo blew up')
    }
    render(panel(3, true, { stage: <Boom />, extra: <Boom /> }))
    expect(screen.getAllByText("This demo didn't load. The links above still work.")).toHaveLength(2)
    expect(screen.getByRole('heading', { name: FLAGSHIPS[3].name })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Download ↗' })).toBeInTheDocument()
    quiet.mockRestore()
  })

  it.each([
    [0, 'flexrouter · number grid'],
    [1, 'studio0 · pixel dither'],
    [2, 'tokenshare · calendar of days'],
    [3, 'completionist · finished words'],
    [4, 'lynxhorizon · halftone chart'],
  ] as const)('panel %i footer reads theme · texture (spec §6.5)', (i, text) => {
    const { container } = render(panel(i, true))
    const footer = container.querySelector('.panel-footer') as HTMLElement
    expect(within(footer).getByText(text)).toBeInTheDocument()
    expect(within(footer).getByText('← / →')).toHaveClass('panel-footer-keys')
  })
})
