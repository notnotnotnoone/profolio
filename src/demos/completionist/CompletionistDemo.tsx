import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, KeyboardEvent, SyntheticEvent } from 'react'
import { suggest, type WordData } from './rank'
import raw from './words.json'
import './glass.css'

const data = raw as WordData
const WORD_AT_END = /[A-Za-z](?:[A-Za-z']*)$/
const SENTENCE_END = /[.!?\n]/

type Caret = { word: string; start: number; prev: string[] }

function readCaret(text: string, pos: number): Caret | null {
  const before = text.slice(0, pos)
  const match = WORD_AT_END.exec(before.slice(-100))
  if (!match) return null
  const start = pos - match[0].length
  const sentence = before.slice(0, start).split(SENTENCE_END).pop() ?? ''
  const prev = sentence.toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []
  return { word: match[0], start, prev: prev.slice(-2) }
}

/** Where the caret sits inside the textarea, measured on a hidden mirror with the same text metrics. */
function caretOffset(box: HTMLTextAreaElement, pos: number): { left: number; top: number } {
  const mirror = document.createElement('div')
  const style = getComputedStyle(box)
  for (const prop of ['fontFamily', 'fontSize', 'lineHeight', 'letterSpacing', 'padding', 'borderWidth', 'boxSizing', 'width'] as const) {
    mirror.style[prop] = style[prop]
  }
  Object.assign(mirror.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word' })
  mirror.textContent = box.value.slice(0, pos)
  const marker = document.createElement('span')
  marker.textContent = '​'
  mirror.appendChild(marker)
  document.body.appendChild(mirror)
  const left = marker.offsetLeft - box.scrollLeft
  const top = marker.offsetTop - box.scrollTop
  mirror.remove()
  return { left, top }
}

const COARSE = '(pointer: coarse)'
/** Space between the caret line and the top of the glass list (was CSS margin-top). */
const GLASS_OFFSET = 30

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

export function CompletionistDemo() {
  const coarse = useCoarsePointer()
  const boxRef = useRef<HTMLTextAreaElement>(null)
  const glassRef = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')
  const [caret, setCaret] = useState<Caret | null>(null)
  const [selected, setSelected] = useState(0)
  const [dismissed, setDismissed] = useState(false)
  const [anchor, setAnchor] = useState({ left: 0, top: 0 })

  const words = useMemo(() => (caret ? suggest(caret.word, caret.prev, data) : []), [caret])
  const open = words.length > 0 && !dismissed

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!open || !box || !caret) return
    const raw = caretOffset(box, caret.start + caret.word.length)
    const page = box.parentElement
    const glass = glassRef.current
    if (!page || !glass) {
      setAnchor(raw)
      return
    }
    // Keep the glass fully inside the page: near the right edge it used to spill past the panel
    // clip and hide the Tab badge; near the last line it ran under the roadmap.
    const MARGIN = 4
    const left = Math.min(Math.max(raw.left, MARGIN), Math.max(MARGIN, page.clientWidth - glass.offsetWidth - MARGIN))
    const top = Math.min(Math.max(raw.top + GLASS_OFFSET, 0), Math.max(0, page.clientHeight - glass.offsetHeight - MARGIN))
    setAnchor((prev) => (prev.left === left && prev.top === top ? prev : { left, top }))
  }, [open, caret, text])

  function sync(box: HTMLTextAreaElement, value: string) {
    setText(value)
    setCaret(readCaret(value, box.selectionStart))
    setSelected(0)
    setDismissed(false)
  }

  function onChange(e: ChangeEvent<HTMLTextAreaElement>) {
    sync(e.target, e.target.value)
  }

  function onSelect(e: SyntheticEvent<HTMLTextAreaElement>) {
    const box = e.currentTarget
    setCaret(readCaret(box.value, box.selectionStart))
  }

  function accept(index: number) {
    const box = boxRef.current
    if (!box || !caret) return
    const end = caret.start + caret.word.length
    const next = text.slice(0, caret.start) + words[index] + text.slice(end)
    const pos = caret.start + words[index].length
    setText(next)
    setCaret(null)
    // stays closed until the next keystroke: moving the caret after the accepted word fires select,
    // which would otherwise reopen the list on the word just accepted
    setDismissed(true)
    requestAnimationFrame(() => {
      box.focus()
      box.setSelectionRange(pos, pos)
    })
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!open) return
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault() // accept the suggestion, do not move focus
      accept(selected)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelected((selected + 1) % words.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected((selected + words.length - 1) % words.length)
    } else if (e.key === 'Escape') {
      setDismissed(true)
    }
    // Enter is deliberately not handled: it stays a newline.
  }

  return (
    <div className="cdemo">
      <p className="cdemo__hint">
        {coarse ? (
          <>Type a word, e.g. <code>th</code>, then tap a suggestion.</>
        ) : (
          <>Type a word, e.g. <code>th</code>. <kbd>Tab</kbd> accepts, <kbd>Enter</kbd> never does.</>
        )}
      </p>
      <div className="cdemo__page">
        <textarea
          ref={boxRef}
          className="cdemo__box"
          aria-label="Try Completionist: type here"
          spellCheck={false}
          rows={6}
          value={text}
          placeholder="Start typing a sentence…"
          onChange={onChange}
          onSelect={onSelect}
          onKeyDown={onKeyDown}
        />
        {open && (
          <div ref={glassRef} className="glass" style={{ left: anchor.left, top: anchor.top }}>
            <div className="glass__mast">Completionist</div>
            <ul className="glass__list" role="listbox" aria-label="Suggestions">
              {words.map((word, i) => (
                <li
                  key={word}
                  role="option"
                  aria-selected={i === selected}
                  className="glass__row"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    accept(i)
                  }}
                >
                  <span className="glass__word">
                    <b>{word.slice(0, caret?.word.length)}</b>
                    {word.slice(caret?.word.length)}
                  </span>
                  <span className="glass__key">{i === selected && !coarse ? <kbd className="glass__tab">Tab</kbd> : null}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
