export type Theme = {
  id: 'flexrouter' | 'studio0' | 'completionist' | 'lynxhorizon'
  /** the strip's procedural texture (spec §6.4), named in the panel footer */
  texture: string
  vars: Record<`--${string}`, string>
  fontsHref?: string
}

const gf = (families: string) => `https://fonts.googleapis.com/css2?${families}&display=swap`

export const THEMES: Record<Theme['id'], Theme> = {
  // near-black, faint dot grid, sharp corners, mono with // labels, emerald + coral
  flexrouter: {
    id: 'flexrouter',
    texture: 'number grid',
    fontsHref: gf('family=Geist:wght@400;600&family=Geist+Mono:wght@400;500;600'),
    vars: {
      '--bg': '#0b0f14',
      '--surface': '#10161d',
      '--fg': '#f5f5f5',
      '--muted': '#8b95a1',
      '--accent': '#10b981',
      '--accent-ink': '#10b981',
      '--accent-2': '#ff6b5b',
      '--border': '#222b35',
      '--radius': '3px',
      '--font-display': "'Geist Mono', ui-monospace, 'Cascadia Mono', monospace",
      '--font-body': "'Geist', system-ui, sans-serif",
      '--font-mono': "'Geist Mono', ui-monospace, 'Cascadia Mono', monospace",
      '--bg-image': 'radial-gradient(#1c242d 1px, transparent 1px)',
      '--bg-size': '22px 22px',
      '--btn-shadow': 'none',
      '--frame': 'none',
    },
  },
  // sunlit white, pixel grid turned way down, chunky frosted cards, keycap buttons, dot-matrix display
  studio0: {
    id: 'studio0',
    texture: 'pixel dither',
    fontsHref: gf('family=Doto:wght@700;900&family=Inter+Tight:wght@500;700&family=JetBrains+Mono:wght@400;700'),
    vars: {
      '--bg': '#f7fbfd',
      '--surface': 'rgba(255, 255, 255, 0.78)',
      '--fg': '#12263a',
      '--muted': '#4d6579',
      '--accent': '#e8751a',
      '--accent-ink': '#b34a07',
      '--accent-2': '#2e7bff',
      '--border': '#cfdfe8',
      '--radius': '14px',
      '--font-display': "'Doto', 'JetBrains Mono', monospace",
      '--font-body': "'Inter Tight', system-ui, sans-serif",
      '--font-mono': "'JetBrains Mono', ui-monospace, monospace",
      '--bg-image':
        'linear-gradient(rgba(207,223,232,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(207,223,232,0.35) 1px, transparent 1px)',
      '--bg-size': '28px 28px',
      '--btn-shadow': '0 3px 0 #b9ccd8',
      '--frame': 'none',
    },
  },
  // dark asphalt, highway-green sign frame with white inner border and rivets, amber accents, road-sign sans
  completionist: {
    id: 'completionist',
    texture: 'contour lines',
    fontsHref: gf('family=Overpass:wght@400;600;800&family=Overpass+Mono:wght@400;600'),
    vars: {
      '--bg': '#1c1e21',
      '--surface': '#25282c',
      '--fg': '#f4f1e8',
      '--muted': '#a4abb3',
      '--accent': '#ff9f1c',
      '--accent-ink': '#ff9f1c',
      '--accent-2': '#1f9d6a',
      '--border': '#f4f1e8',
      '--radius': '10px',
      '--font-display': "'Overpass', 'Segoe UI', system-ui, sans-serif",
      '--font-body': "'Overpass', 'Segoe UI', system-ui, sans-serif",
      '--font-mono': "'Overpass Mono', ui-monospace, Consolas, monospace",
      '--bg-image': 'none',
      '--bg-size': 'auto',
      '--btn-shadow': 'none',
      '--frame': '#006b3f',
    },
  },
  // cream paper, ink, vermillion and cobalt; graph-paper grid, serif display over mono labels
  lynxhorizon: {
    id: 'lynxhorizon',
    texture: 'halftone chart',
    fontsHref: gf(
      'family=Instrument+Serif:ital@0;1&family=Newsreader:opsz,wght@6..72,400;6..72,600&family=IBM+Plex+Mono:wght@400;500;600',
    ),
    vars: {
      '--bg': '#F5F0E6',
      '--surface': '#FBF8F1',
      '--fg': '#1B1A17',
      '--muted': '#5F584C',
      '--accent': '#E4572E',
      '--accent-ink': '#B83E1C',
      '--accent-2': '#2B50AA',
      '--border': '#D6CCBB',
      '--radius': '3px',
      '--font-display': "'Instrument Serif', Georgia, serif",
      '--font-body': "'Newsreader', Georgia, serif",
      '--font-mono': "'IBM Plex Mono', ui-monospace, 'Cascadia Mono', monospace",
      '--bg-image':
        'linear-gradient(rgba(27,26,23,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(27,26,23,0.05) 1px, transparent 1px), linear-gradient(rgba(27,26,23,0.085) 1px, transparent 1px), linear-gradient(90deg, rgba(27,26,23,0.085) 1px, transparent 1px)',
      '--bg-size': '24px 24px, 24px 24px, 120px 120px, 120px 120px',
      '--btn-shadow': '0 2px 0 #cdbfa8',
      '--frame': 'none',
    },
  },
}
