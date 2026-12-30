import type { CSSProperties } from 'react'
import type { Project } from '../data/projects'
import { PANEL_COUNT, type PanelIndex } from '../deck/deckState'
import { useGlStatus } from '../gl/GlStatus'
import { groundFirst } from '../gl/uniforms'

/**
 * Fallback when WebGL is off: the strip's ground, with its inks washing in
 * faintly from the top and fading out before the name at the bottom.
 */
function fallbackBackground(palette: Project['palette']): CSSProperties {
  const [ground, a, b, c, d] = groundFirst(palette)
  return {
    backgroundColor: ground,
    backgroundImage: `linear-gradient(180deg, ${a}4d 0%, ${b}40 22%, ${c}33 44%, ${d}1f 66%, ${ground}00 88%)`,
  }
}

/**
 * Closed column. Display only: Deck wraps it in role="button", so nothing
 * interactive inside. With WebGL up it is transparent and the texture layer
 * shows through; otherwise it paints a palette gradient.
 */
export function Strip({ project, index, total = PANEL_COUNT }: { project: Project; index: PanelIndex; total?: number }) {
  const { available } = useGlStatus()
  // The labels' halo is the strip's own ground (what the texture is drawn on), not the panel theme's --bg.
  const halo = { '--halo': groundFirst(project.palette)[0] } as CSSProperties
  const style = available ? halo : { ...halo, ...fallbackBackground(project.palette) }
  return (
    <div className="strip" data-gl={available ? 'on' : 'off'} style={style}>
      <span className="strip-index">{`${String(index + 1).padStart(2, '0')}/${String(total).padStart(2, '0')}`}</span>
      <span className="strip-name">{project.name}</span>
      <span className="strip-rail" aria-hidden="true">
        {project.palette.map((c, i) => (
          <i key={i} style={{ background: c }} />
        ))}
      </span>
    </div>
  )
}
