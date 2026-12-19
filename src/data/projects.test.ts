import { describe, it, expect } from 'vitest'
import { FLAGSHIPS, ARCHIVE } from './projects'

describe('projects data', () => {
  it('flagships are in panel order', () => {
    expect(FLAGSHIPS.map((p) => p.id)).toEqual(['flexrouter', 'studio0', 'completionist', 'lynxhorizon'])
  })

  it('archive holds the seven other projects, newest first', () => {
    expect(ARCHIVE.map((p) => p.id)).toEqual(['reshuffle', 'coma', 'ytphone', 'synced', 'roadmap', 'stash', 'agora'])
  })

  it('uses the agreed public names: flagships keep their casing, archive is lowercase', () => {
    expect(FLAGSHIPS.map((p) => p.name)).toEqual(['flexrouter', 'STUDIO/0', 'Completionist', 'lynxhorizon-1'])
    expect(ARCHIVE.map((p) => p.name)).toEqual(['reshuffle', 'coma', 'ytphone', 'synced', 'roadmap', 'stash', 'agora'])
  })

  it('archive is sorted by shipped, newest first', () => {
    const shipped = ARCHIVE.map((p) => p.shipped)
    expect(shipped).toEqual([...shipped].sort().reverse())
  })

  it('every project has five hex palette colors and a YYYY-MM date', () => {
    for (const p of [...FLAGSHIPS, ...ARCHIVE]) {
      expect(p.palette).toHaveLength(5)
      for (const c of p.palette) expect(c).toMatch(/^#[0-9A-Fa-f]{6}$/)
      expect(p.shipped).toMatch(/^\d{4}-\d{2}$/)
    }
  })

  it('every href starts with https://', () => {
    for (const p of [...FLAGSHIPS, ...ARCHIVE]) {
      for (const slot of [p.primary, p.repo]) {
        if (slot.href !== undefined) expect(slot.href.startsWith('https://')).toBe(true)
      }
    }
  })

  it('uses the verbatim links for completionist and studio0', () => {
    expect(FLAGSHIPS[2].primary).toEqual({
      label: 'Download ↗',
      href: 'https://github.com/notnotnotnoone/completionist/releases',
    })
    expect(FLAGSHIPS[1].repo).toEqual({ label: 'Repo ↗', href: 'https://github.com/notnotnotnoone/studio0' })
  })

  it('routes lynxhorizon-1 to the weights and the agent-eta repo', () => {
    expect(FLAGSHIPS[3].primary).toEqual({
      label: 'Weights ↗',
      href: 'https://huggingface.co/notnotnotnoone/lynxhorizon-1',
    })
    expect(FLAGSHIPS[3].repo).toEqual({ label: 'Repo ↗', href: 'https://github.com/notnotnotnoone/agent-eta' })
    expect(FLAGSHIPS[3].shipped).toBe('2026-12')
  })

  it('never contains the owner full name', () => {
    expect(JSON.stringify([...FLAGSHIPS, ...ARCHIVE])).not.toMatch(/Daniel/i)
  })
})
