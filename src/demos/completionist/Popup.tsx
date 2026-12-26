import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { dress, type Mode } from './lens'
import { firstWord, type State } from './session'

export type Place = { x: number; y: number }

/** The pane behind a popup's text. Its parent sets the size. */
export function Glass({ mode }: { mode: Mode }) {
  const back = useRef<HTMLDivElement>(null)
  const light = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const el = back.current
    if (!el) return
    const fit = () => light.current && dress(el, light.current, mode)
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [mode])
  return (
    <>
      <div className="cm-glass" ref={back} aria-hidden="true" />
      <canvas className="cm-light" ref={light} aria-hidden="true" />
    </>
  )
}

type Props = {
  state: State
  mode: Mode
  at: Place
  room: { w: number; h: number }
  coarse: boolean
  onPick: (row: number) => void
}

/** The app's own list: status, phrase, then words. Sizes are the app's, in its 96-dpi units. */
export function Popup({ state, mode, at, room, coarse, onPick }: Props) {
  const { rows, phrase, selected, status, caret } = state
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 330, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (el) setSize((s) => (s.w === el.offsetWidth && s.h === el.offsetHeight ? s : { w: el.offsetWidth, h: el.offsetHeight }))
  })
  const left = Math.max(4, Math.min(at.x, room.w - size.w - 4))
  const top = Math.max(0, Math.min(at.y, room.h - size.h))
  const word = firstWord(phrase)
  const gap = word.length - word.trimStart().length
  const row = (i: number) => ({
    role: 'option',
    'aria-selected': i === selected,
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault() // keeps focus in the text box
      onPick(i)
    },
  })
  const tab = (i: number) => (i === selected && !coarse ? <kbd>Tab</kbd> : null)
  return (
    <div className="cm-pop" data-mode={mode} ref={ref} style={{ left, top }}>
      <Glass mode={mode} />
      <div className="cm-pop__brand">Completionist</div>
      {status && (
        <div className="cm-pop__status">
          <span>{status}</span>
          <kbd>Ctrl+→</kbd>
        </div>
      )}
      <ul role="listbox" aria-label="Suggestions">
        {phrase && (
          <li className="cm-row cm-row--phrase" {...row(-1)}>
            <span>
              <b>{caret.word}</b>
              {word.slice(0, gap)}
              <u>{word.slice(gap)}</u>
              {phrase.slice(word.length)}
            </span>
            {tab(-1)}
          </li>
        )}
        {rows.map((r, i) => (
          <li className="cm-row" key={r.word} {...row(i)}>
            <span>{r.word}</span>
            <small>{r.origin}</small>
            {tab(i)}
          </li>
        ))}
      </ul>
    </div>
  )
}
