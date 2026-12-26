import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { deckMotion } from '../../deck/motion'
import type { Mode } from './lens'
import { Glass, Popup, type Place } from './Popup'
import type { WordData } from './rank'
import { selfType } from './script'
import { Session } from './session'
import raw from './words.json'

const COARSE = '(pointer: coarse)'
const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock']
/** Popup height without word rows, and per row. */
const POPUP_BASE = 50
const POPUP_ROW = 31.3

/** Touch-first device (phones): there is no Tab key to press, so the hint says to tap instead. */
function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(() => window.matchMedia?.(COARSE).matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.(COARSE)
    if (!mq) return
    const on = () => setCoarse(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return coarse
}

/** Just under a character of the text box, measured on a hidden mirror with the same text metrics. */
function under(box: HTMLTextAreaElement, pos: number): Place {
  const mirror = document.createElement('div')
  const style = getComputedStyle(box)
  for (const prop of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'padding', 'boxSizing', 'width'] as const) {
    mirror.style[prop] = style[prop]
  }
  Object.assign(mirror.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word' })
  mirror.textContent = box.value.slice(0, pos)
  const marker = document.createElement('span')
  marker.textContent = '​'
  mirror.append(marker)
  document.body.append(mirror)
  const place = { x: marker.offsetLeft, y: marker.offsetTop + (parseFloat(style.lineHeight) || 28) + 6 }
  mirror.remove()
  return place
}

export function TryTab() {
  const [session] = useState(() => new Session(raw as WordData))
  const state = useSyncExternalStore(session.subscribe, session.snapshot)
  const coarse = useCoarsePointer()
  const root = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const [mode, setMode] = useState<Mode>('light')
  const [taken, setTaken] = useState(false)
  /** Same as `taken`, for the focus that follows a pick before the next render. */
  const own = useRef(false)
  const [at, setAt] = useState<Place>({ x: 0, y: 0 })
  const [room, setRoom] = useState({ w: 0, h: 0 })

  useEffect(() => {
    void import('./phrases.json').then((m) => (session.phrases = m.default))
    return () => session.halt()
  }, [session])

  // Types by itself while it is on screen, until someone takes over.
  useEffect(() => {
    const el = root.current
    if (taken || !el || typeof IntersectionObserver === 'undefined') return
    let timer: ReturnType<typeof setTimeout> | undefined
    let run = selfType(session)
    const next = () => {
      if (document.hidden || deckMotion.busy) {
        timer = setTimeout(next, 400)
        return
      }
      let step = run.next()
      if (step.done) {
        run = selfType(session)
        step = run.next()
      }
      timer = setTimeout(next, step.value ?? 500)
    }
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(timer)
      if (e.isIntersecting) timer = setTimeout(next, 900)
    })
    io.observe(el)
    return () => {
      clearTimeout(timer)
      io.disconnect()
      session.halt()
    }
  }, [taken, session])

  useEffect(() => {
    const el = root.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The box grows with its text, then the popup finds the word being typed.
  useLayoutEffect(() => {
    const el = box.current
    const page = root.current
    if (!el || !page) return
    el.style.height = '0'
    el.style.height = `${el.scrollHeight}px`
    const word = under(el, state.caret.start)
    // Offsets, not client rects: the panel may be scaled mid-animation.
    let { x, y } = word
    for (let n: HTMLElement | null = el; n && n !== page; n = n.offsetParent as HTMLElement | null) {
      x += n.offsetLeft
      y += n.offsetTop
    }
    setAt((p) => (p.x === x && p.y === y ? p : { x, y }))
    if (room.h) session.limit = Math.max(2, Math.min(5, Math.floor((room.h - y - POPUP_BASE) / POPUP_ROW)))
  }, [state.text, state.caret.start, room, session])

  // Text put in by the popup moves the caret to its end.
  useLayoutEffect(() => {
    const el = box.current
    if (el && document.activeElement === el) el.setSelectionRange(session.state.pos, session.state.pos)
  }, [state.moves, session])

  function takeOver(keep: boolean) {
    if (own.current) return
    own.current = true
    setTaken(true)
    session.halt()
    if (!keep) session.clear()
  }

  function pick(row: number) {
    takeOver(true) // picking from the self-typed text keeps that text
    session.press()
    session.accept(row)
    box.current?.focus()
  }

  function onKeyDown(e: KeyboardEvent) {
    const { open, phrase, selected } = session.state
    if (!MODIFIERS.includes(e.key)) session.press()
    if (e.ctrlKey && e.code === 'Space') {
      e.preventDefault()
      session.ask(true)
      return
    }
    if (!open) return
    // Enter is deliberately not handled: it stays a newline.
    if (e.ctrlKey && e.key === 'ArrowRight' && phrase) session.acceptWord()
    else if (e.key === 'Tab' && !e.shiftKey && selected !== null) session.accept()
    else if (e.key === 'ArrowDown') session.step(1)
    else if (e.key === 'ArrowUp') session.step(-1)
    else if (e.key === 'Escape') session.close()
    else return
    e.preventDefault()
  }

  const { text, presses, key, caret } = state
  return (
    <div className="cm-try" ref={root}>
      <div className="cm-win" data-mode={mode}>
        <div className="cm-bar">
          <span>Notes</span>
          <small>Phrases pre-written by my model, not live</small>
          <button type="button" onClick={() => setMode(mode === 'light' ? 'dark' : 'light')}>
            {mode === 'light' ? 'Dark page' : 'Light page'}
          </button>
        </div>
        <div className="cm-note" onClick={(e) => e.target !== box.current && box.current?.focus()}>
          <h3>Completionist</h3>
          <textarea
            ref={box}
            aria-label="Try Completionist: type here"
            spellCheck={false}
            value={text}
            placeholder="Start typing…"
            onChange={(e) => {
              takeOver(true)
              session.input(e.target.value, e.target.selectionStart)
            }}
            onFocus={() => takeOver(false)}
            onSelect={(e) => taken && session.moveCaret(e.currentTarget.selectionStart)}
            onKeyDown={onKeyDown}
          />
          <p>
            It opens at your cursor in <mark>any Windows text box</mark>: Notepad, Word, your browser, wherever you’re writing.
          </p>
          <p>
            Words come from your own PC. <mark data-ink="pink">No account, no key, no internet.</mark> Phrases use AI, and only if you turn them on.
          </p>
          <p>Use a new word three times and it learns it. Names, game terms, that one word nobody else spells right.</p>
          <p>
            It reads the tense of your sentence too, so <mark>“yesterday I”</mark> gets you “wrote” before “write”.
          </p>
        </div>
        <div className="cm-dock">
          <Glass mode={mode} />
          <span>
            <i /> Connected
          </span>
          <span className="cm-dock__tense">Tense {caret.tense ? caret.tense[0].toUpperCase() + caret.tense.slice(1) : '—'}</span>
        </div>
      </div>
      {state.open && <Popup state={state} mode={mode} at={at} room={room} coarse={coarse} onPick={pick} />}
      <div className="cm-score">
        <b>{Math.max(0, text.length - presses)}</b>
        <p>
          <strong>keystrokes saved</strong>
          {text.length} characters, {presses} key presses
        </p>
        <p className="cdemo__hint">
          {!taken ? (
            'Click the page and try it. Here the phrases are saved from my trained model; the app gets them live from AI.'
          ) : coarse ? (
            'Type a word, then tap a suggestion.'
          ) : (
            <>
              <kbd>Tab</kbd> takes the marked row, <kbd>Enter</kbd> never does. <kbd>Ctrl</kbd> <kbd>→</kbd> takes one word of a phrase, <kbd>Ctrl</kbd> <kbd>Space</kbd> asks for one.
            </>
          )}
        </p>
        {!taken && key && (
          <kbd className="cm-key" aria-hidden="true">
            {key}
          </kbd>
        )}
      </div>
    </div>
  )
}
