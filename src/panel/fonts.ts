import { THEMES, type Theme } from './themes'

/** Adds a theme's font stylesheet once. Resolves when it has loaded or failed (never rejects). */
export function ensureFontsLink(href: string): Promise<void> {
  const existing = document.head.querySelector<HTMLLinkElement>(`link[data-panel-fonts="${href}"]`)
  if (existing) return Promise.resolve()
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  link.dataset.panelFonts = href
  const settled = new Promise<void>((resolve) => {
    link.addEventListener('load', () => resolve(), { once: true })
    link.addEventListener('error', () => resolve(), { once: true })
  })
  document.head.appendChild(link)
  return settled
}

/** First family named in a font stack var, e.g. "'Geist Mono', ui-monospace" -> "Geist Mono". */
const familyOf = (stack: string | undefined) => /^'([^']+)'/.exec(stack ?? '')?.[1]

function themeFamilies(theme: Theme): string[] {
  const names = ['--font-display', '--font-body', '--font-mono'].map((v) => familyOf(theme.vars[v as `--${string}`]))
  return [...new Set(names.filter((n): n is string => !!n))]
}

/**
 * Boot preloader: links every theme's fonts, then asks the browser to fetch each family
 * (regular and bold), so switching panels never swaps fonts mid-animation. Never rejects.
 */
export async function loadThemeFonts(themes: Theme[] = Object.values(THEMES)): Promise<void> {
  await Promise.all(themes.map((t) => (t.fontsHref ? ensureFontsLink(t.fontsHref) : undefined)))
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
  if (!fonts) return
  const loads = themes.flatMap(themeFamilies).flatMap((f) => [`1em '${f}'`, `700 1em '${f}'`])
  await Promise.all([...new Set(loads)].map((spec) => fonts.load(spec).catch(() => undefined)))
}
