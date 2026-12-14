// A glass folder, trimmed from studio0/src/folders/Folders.tsx: the candy back panel with its tab, up to three
// paper slips in the pocket (newest nearest the glass), and the frosted front with the name and count.
// Same geometry (makeGeo), drawn as three stacked SVG/HTML layers instead of clip-paths so it scales on its own.
import type { CSSProperties } from 'react'

function makeGeo(W: number, H: number, FT: number, tab: number) {
  const r = 15, ty = 24, f0 = tab - 20, fy = 22
  const FH = H - FT
  const back = `M0 ${ty + r}A${r} ${r} 0 0 1 ${r} ${ty}L${tab} ${ty}C${tab + 17} ${ty} ${tab + 18} 0 ${tab + 36} 0L${W - r} 0A${r} ${r} 0 0 1 ${W} ${r}L${W} ${H - r}A${r} ${r} 0 0 1 ${W - r} ${H}L${r} ${H}A${r} ${r} 0 0 1 0 ${H - r}Z`
  const front = `M0 ${r}A${r} ${r} 0 0 1 ${r} 0L${f0} 0C${f0 + 18} 0 ${f0 + 20} ${fy} ${f0 + 38} ${fy}L${W - r} ${fy}A${r} ${r} 0 0 1 ${W} ${fy + r}L${W} ${FH - r}A${r} ${r} 0 0 1 ${W - r} ${FH}L${r} ${FH}A${r} ${r} 0 0 1 0 ${FH - r}Z`
  return { W, H, FT, back, front }
}
const G = makeGeo(240, 200, 64, 103)

type Props = {
  name: string
  color: string
  notes: string[]
  pulse: number
  index: number
  folderRef: (el: HTMLLIElement | null) => void
}

export function Folder({ name, color, notes, pulse, index, folderRef }: Props) {
  const n = notes.length
  const slips = notes.slice(-3)
  return (
    <li
      ref={folderRef}
      className="s0-folder"
      aria-label={`${name}, ${n} ${n === 1 ? 'note' : 'notes'}`}
      style={{ '--fc': color, '--bd': `${index * -1.3}s`, aspectRatio: `${G.W} / ${G.H}` } as CSSProperties}
    >
      {pulse > 0 && <i key={pulse} className="s0-ring" aria-hidden="true" />}
      <svg className="s0-back" viewBox={`0 0 ${G.W} ${G.H}`} aria-hidden="true">
        <path d={G.back} />
      </svg>
      <ul className="s0-slips">
        {slips.map((text, v) => (
          <li key={`${n - slips.length + v}`} style={{ '--depth': slips.length - 1 - v, zIndex: v + 1 } as CSSProperties}>
            {text}
          </li>
        ))}
      </ul>
      <svg className="s0-front" viewBox={`0 0 ${G.W} ${G.H - G.FT}`} style={{ top: `${(G.FT / G.H) * 100}%` }} aria-hidden="true">
        <path d={G.front} />
      </svg>
      <div className="s0-label" aria-hidden="true">
        <b>{name}</b>
        <span>
          {n} {n === 1 ? 'NOTE' : 'NOTES'}
        </span>
      </div>
    </li>
  )
}
