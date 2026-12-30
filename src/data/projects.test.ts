import { describe, it, expect } from 'vitest'
import { PANEL_COUNT } from '../deck/deckState'
import { FLAGSHIPS, ARCHIVE, SUITE, TOKENSHARE } from './projects'

describe('projects data', () => {
  it('flagships are in panel order', () => {
    expect(FLAGSHIPS.map((p) => p.id)).toEqual(['flexrouter', 'studio0', 'tokensuite', 'completionist', 'lynxhorizon'])
    expect(FLAGSHIPS).toHaveLength(PANEL_COUNT)
  })

  it('archive holds the other projects, strongest first', () => {
    expect(ARCHIVE.map((p) => p.id)).toEqual(['projectos', 'coma', 'reshuffle', 'audiostream', 'brain', 'farmtofridge', 'stash', 'agora', 'roadmap', 'ytphone', 'synced'])
  })

  it('uses the agreed public names: flagships keep their casing, archive is lowercase', () => {
    expect(FLAGSHIPS.map((p) => p.name)).toEqual(['flexrouter', 'STUDIO/0', 'The Token Suite', 'Completionist', 'lynxhorizon-1'])
    expect(ARCHIVE.map((p) => p.name)).toEqual(['ProjectOS', 'coma', 'reshuffle', 'audiostream', 'brain', 'farm-to-fridge', 'stash', 'agora', 'roadmap', 'ytphone', 'synced'])
  })

  it('every project has five hex palette colors and a YYYY-MM date', () => {
    for (const p of [...FLAGSHIPS, ...SUITE, ...ARCHIVE]) {
      expect(p.palette).toHaveLength(5)
      for (const c of p.palette) expect(c).toMatch(/^#[0-9A-Fa-f]{6}$/)
      expect(p.shipped).toMatch(/^\d{4}-\d{2}$/)
    }
  })

  it('every href starts with https://', () => {
    for (const p of [...FLAGSHIPS, ...SUITE, ...ARCHIVE]) {
      for (const slot of [p.primary, p.repo]) {
        if (slot.href !== undefined) expect(slot.href.startsWith('https://')).toBe(true)
      }
    }
  })

  it('uses the verbatim links for completionist and studio0', () => {
    expect(FLAGSHIPS[3].primary).toEqual({
      label: 'Download ↗',
      href: 'https://github.com/notnotnotnoone/completionist/releases',
    })
    expect(FLAGSHIPS[1].repo).toEqual({ label: 'Repo ↗', href: 'https://github.com/notnotnotnoone/studio0' })
  })

  it('routes lynxhorizon-1 to the weights and the agent-eta repo', () => {
    expect(FLAGSHIPS[4].primary).toEqual({
      label: 'Weights ↗',
      href: 'https://huggingface.co/notnotnotnoone/lynxhorizon-1',
    })
    expect(FLAGSHIPS[4].repo).toEqual({ label: 'Repo ↗', href: 'https://github.com/notnotnotnoone/agent-eta' })
    expect(FLAGSHIPS[4].shipped).toBe('2026-12')
  })

  it('links tokenshare to its latest release, from its own section and from the suite', () => {
    expect(FLAGSHIPS[2].shipped).toBe('2026-12')
    expect(FLAGSHIPS[2].primary.href).toBe(TOKENSHARE.primary.href)
    expect(TOKENSHARE.primary).toEqual({ label: 'Download ↗', href: 'https://github.com/notnotnotnoone/tokenshare/releases/latest' })
    expect(FLAGSHIPS[2].repo.href).toBe('https://github.com/notnotnotnoone/tokenshare')
  })

  it('links brain to its weights and its own repo', () => {
    const brain = ARCHIVE.find((p) => p.id === 'brain')!
    expect(brain.primary).toEqual({ label: 'Weights ↗', href: 'https://huggingface.co/notnotnotnoone/completionist-brain' })
    expect(brain.repo.href).toBe('https://github.com/notnotnotnoone/completionist-brain')
  })

  it('never contains the owner full name', () => {
    expect(JSON.stringify([...FLAGSHIPS, ...SUITE, ...ARCHIVE])).not.toMatch(/Daniel/i)
  })
})
