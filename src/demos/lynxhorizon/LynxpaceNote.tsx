import { LYNXPACE_URL } from './logic'
import './lynxpace-note.css'

/** Left-column note for the lynxhorizon flagship: the client the model was made for. */
export function LynxpaceNote() {
  return (
    <aside className="lx-note" aria-label="Made for Lynxpace">
      <span className="lx-note-stamp">MADE FOR LYNXPACE</span>
      <p className="lx-note-text">
        Lynxpace is the 100% local terminal HUD and ETA tracker for coding agents — the client this model was built
        for.
      </p>
      <a className="lx-note-link" href={LYNXPACE_URL} target="_blank" rel="noreferrer">
        github.com/zefa77/lynxpace ↗
      </a>
    </aside>
  )
}
