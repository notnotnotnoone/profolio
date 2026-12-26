export type Theme = {
  id: 'flexrouter' | 'studio0' | 'tokenshare' | 'completionist' | 'lynxhorizon'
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
    fontsHref: gf('family=Geist:wght@400;600&family=Geist+Mono:wght@400;500;600;800'),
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
  // pale studio ground, ink type, one orange accent; the friends' colours live in the picture
  tokenshare: {
    id: 'tokenshare',
    texture: 'calendar of days',
    fontsHref: gf('family=Geist:wght@400..700'),
    vars: {
      '--bg': '#e9e8ea',
      '--surface': '#ffffff',
      '--fg': '#17161a',
      '--muted': '#55535c',
      '--accent': '#ff7a1a',
      '--accent-ink': '#a34700',
      '--accent-2': '#17161a',
      '--border': '#d3d2d8',
      '--radius': '10px',
      '--font-display': "'Geist', system-ui, sans-serif",
      '--font-body': "'Geist', system-ui, sans-serif",
      '--font-mono': "'Geist', system-ui, sans-serif",
      '--bg-image': 'none',
      '--bg-size': 'auto',
      '--btn-shadow': 'none',
      '--frame': 'none',
    },
  },
  // dark asphalt, highway-green sign frame with white inner border and rivets, amber accents, road-sign sans
  completionist: {
    id: 'completionist',
    texture: 'finished words',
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
  // one matte cobalt clay, white grotesk, a single orange accent
  lynxhorizon: {
    id: 'lynxhorizon',
    texture: 'halftone chart',
    fontsHref: gf('family=Instrument+Sans:wght@400;500;600;700'),
    vars: {
      '--bg': '#1c3fb0',
      '--surface': '#0f2470',
      '--fg': '#ffffff',
      '--muted': '#c9d6ff',
      '--accent': '#ff6a3d',
      '--accent-ink': '#ffb199',
      '--accent-2': '#ffffff',
      '--border': '#ffffff33',
      '--radius': '4px',
      '--font-display': "'Instrument Sans', system-ui, sans-serif",
      '--font-body': "'Instrument Sans', system-ui, sans-serif",
      '--font-mono': "ui-monospace, 'Cascadia Mono', Consolas, monospace",
      '--bg-image': 'none',
      '--bg-size': 'auto',
      '--btn-shadow': 'none',
      '--frame': 'none',
    },
  },
}
