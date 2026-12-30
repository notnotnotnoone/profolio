import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// jsdom does no layout, so this reads the stylesheet itself. The wavy edges are drawn far wider than a phone,
// and if only body clips them, mobile Chrome widens the whole page to fit them and the footer can no longer be
// scrolled to. The root element has to clip sideways overflow too.
const css = readFileSync(resolve(import.meta.dirname, 'frame.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function rulesFor(selector: string): string[] {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  return rules
    .filter(([, sel]) => sel.split(',').map((s) => s.trim()).includes(selector))
    .map(([, , body]) => body)
}

describe('frame.css', () => {
  it('stops the page scrolling sideways at the root, not only on body', () => {
    const html = rulesFor('html').join(';')
    expect(html).toMatch(/overflow-x:\s*clip/)
  })
})
