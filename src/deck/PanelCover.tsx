import { useEffect, useLayoutEffect, useRef } from 'react'
import { createCover, warmBackdrops } from '../gl/cover'
import { play } from '../sound/sound'
import { PANEL_INDICES, type DeckState } from './deckState'
import { deckMotion, type Sheet } from './motion'

/**
 * The canvas over the deck that the panels' textures stand on. An opening panel is thrown open wearing
 * its strip's texture at full strength, which then tears away in the direction of the throw; a leaving
 * one has its own close over it again. deckMotion says where each sheet is; this only draws them.
 * It never takes the pointer, so the panel is usable from the first frame.
 */
export function PanelCover({ state }: { state: DeckState }) {
  const host = useRef<HTMLDivElement>(null)
  const prev = useRef(state)

  // Built and drawn once up front, while the opening is still loading: compiling it on the first
  // switch froze the page and let the bare panel flash by before its cover.
  useLayoutEffect(() => {
    const el = host.current!
    const c = createCover()
    if (!c) return
    el.append(c.canvas)
    let box = { w: el.clientWidth, h: el.clientHeight }
    const warm = PANEL_INDICES.map(
      (index): Sheet => ({
        index, tear: 0.5, rect: [0, 0, box.w, box.h], origin: 0, reach: box.w || 1, slide: 0,
        vivid: 1, calm: 0, sway: 0, struck: [0, 0], twist: 0, burst: 1, under: false,
      }),
    )
    c.sheets(warm, box.w, box.h, 0, { axis: 'x', seams: [], hit: 0, life: 0 })
    let shown = false
    const draw = (now: number) => {
      const list = deckMotion.sheets()
      if (list.length > 0) {
        c.sheets(list, box.w, box.h, now / 1000, { axis: deckMotion.axis, seams: deckMotion.seams, hit: deckMotion.impact, life: deckMotion.life })
      }
      if (shown === list.length > 0) return
      shown = !shown
      el.style.visibility = shown ? 'visible' : 'hidden'
    }
    const onResize = () => {
      box = { w: el.clientWidth, h: el.clientHeight }
    }
    window.addEventListener('resize', onResize)
    const stop = deckMotion.onFrame(draw)
    deckMotion.hasCover = true
    return () => {
      window.removeEventListener('resize', onResize)
      stop()
      deckMotion.hasCover = false
      c.dispose()
    }
  }, [])
  useEffect(() => warmBackdrops(), [])

  useEffect(() => {
    const before = prev.current
    prev.current = state
    if (state.phase !== 'open') return
    if (before.phase === 'open' && before.open === state.open) return
    play('open', state.open)
  }, [state])

  return <div ref={host} className="panel-cover" aria-hidden="true" />
}
