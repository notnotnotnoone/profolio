import { afterEach, describe, expect, it, vi } from 'vitest'
import { ensureFontsLink, loadThemeFonts } from './fonts'
import { THEMES } from './themes'

const stubFonts = (load: () => Promise<unknown>) =>
  Object.defineProperty(document, 'fonts', { value: { load }, configurable: true })

afterEach(() => {
  document.head.querySelectorAll('link[data-panel-fonts]').forEach((l) => l.remove())
  // @ts-expect-error restore jsdom default (no FontFaceSet)
  delete document.fonts
})

describe('ensureFontsLink', () => {
  it('adds one stylesheet link per href, however often it is asked', () => {
    ensureFontsLink('https://fonts.googleapis.com/css2?family=A')
    ensureFontsLink('https://fonts.googleapis.com/css2?family=A')
    expect(document.head.querySelectorAll('link[data-panel-fonts]')).toHaveLength(1)
  })
})

describe('loadThemeFonts (boot preloader)', () => {
  it('links every theme stylesheet, then loads each theme font family', async () => {
    const load = vi.fn(() => Promise.resolve([]))
    stubFonts(load)
    const done = loadThemeFonts()
    const links = [...document.head.querySelectorAll<HTMLLinkElement>('link[data-panel-fonts]')]
    expect(links.map((l) => l.href).sort()).toEqual(Object.values(THEMES).map((t) => t.fontsHref).sort())
    links.forEach((l) => l.dispatchEvent(new Event('load')))
    await done
    const families = load.mock.calls.map((c) => (c as unknown as [string])[0])
    for (const name of ['Geist', 'Geist Mono', 'Doto', 'Inter Tight', 'JetBrains Mono', 'Overpass', 'Overpass Mono', 'Instrument Serif', 'Newsreader', 'IBM Plex Mono'])
      expect(families.some((f) => f.endsWith(`'${name}'`))).toBe(true)
  })

  it('settles even when a stylesheet fails to load', async () => {
    const load = vi.fn(() => Promise.reject(new Error('no font')))
    stubFonts(load)
    const done = loadThemeFonts()
    document.head.querySelectorAll('link[data-panel-fonts]').forEach((l) => l.dispatchEvent(new Event('error')))
    await expect(done).resolves.toBeUndefined()
  })
})
