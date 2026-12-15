// OG STUDIO/0 study board: soft folder-tint graph paper, 4 frosted glass folders, single JEV cursor,
// note bar + hardware mic keycap. Clicking the microphone button expands the Dynamic Island Voice Pill.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Cursor, type CursorState } from './Cursor'
import { Folder } from './Folder'
import { startOgGrid, type OgGridHandle, type Source } from './gridOg'
import { EXAMPLES, FOLDERS, sortNote } from './sortClient'
import { VoicePill } from './VoicePill'
import './studio0.css'

const COLORS: Record<string, string> = { MATH: '#ff9f2e', SCIENCE: '#3ba8ff', ENGLISH: '#ffd23f', CAS: '#3ed46b' }
const SEED: Record<string, string[]> = {
  MATH: ['Problem set 6'],
  SCIENCE: ['Cell diagram'],
  ENGLISH: ['Read Gatsby ch. 3'],
  CAS: ['Beach cleanup 2h'],
}
const REST = { x: 0.88, y: 0.14 }
const restJev = (): CursorState => ({ ...REST, shape: 'ptr', say: '', on: false })

type Card = { text: string; x: number; y: number; phase: 'rough' | 'carried' | 'drop' }

type SpeechCtor = new () => {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start(): void
  stop(): void
}
function speechCtor(): SpeechCtor | undefined {
  const g = globalThis as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor }
  return g.SpeechRecognition ?? g.webkitSpeechRecognition
}
const prefersReduced = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Studio0Demo() {
  const rootRef = useRef<HTMLDivElement>(null)
  const deskRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const folderEls = useRef<Record<string, HTMLLIElement | null>>({})
  const boosts = useRef<Record<string, number>>({})
  const gridRef = useRef<OgGridHandle | null>(null)
  const micRef = useRef<HTMLButtonElement>(null)
  const alive = useRef(true)
  const busyRef = useRef(false)
  const [reduced] = useState(prefersReduced)
  const [Speech] = useState(speechCtor)
  const recRef = useRef<InstanceType<SpeechCtor> | null>(null)

  const [notes, setNotes] = useState(SEED)
  const [pulses, setPulses] = useState<Record<string, number>>({})
  const [jev, setJev] = useState<CursorState>(restJev)
  const [card, setCard] = useState<Card | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [pillOpen, setPillOpen] = useState(false)
  const [status, setStatus] = useState('Click an example or type a note — watch Jev file it.')

  const pointOf = useCallback((el: Element | null | undefined, fy = 0.5, fallback = { x: 0.5, y: 0.5 }) => {
    const root = rootRef.current?.getBoundingClientRect()
    const r = el?.getBoundingClientRect()
    if (!root || !r || !root.width || !root.height) return fallback
    return { x: (r.left + r.width / 2 - root.left) / root.width, y: (r.top + r.height * fy - root.top) / root.height }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const sources = (): Source[] => {
      const c = canvas.getBoundingClientRect()
      const now = performance.now()
      return FOLDERS.flatMap((name) => {
        const r = folderEls.current[name]?.getBoundingClientRect()
        if (!r || !r.width) return []
        const t = boosts.current[name]
        const boost = t ? Math.max(0, 1 - (now - t) / 1400) : 0
        return [{ x: r.left + r.width / 2 - c.left, y: r.top + r.height * 0.45 - c.top, color: COLORS[name], boost }]
      })
    }
    gridRef.current = startOgGrid(canvas, sources, reduced)
    return () => gridRef.current?.stop()
  }, [reduced])

  const [hidden, setHidden] = useState(() => document.hidden)
  useEffect(() => {
    const sync = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      recRef.current?.stop()
    }
  }, [])

  const moveJev = (patch: Partial<CursorState>) => setJev((c) => ({ ...c, ...patch }))
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, reduced ? Math.min(ms, 120) : ms))

  async function file(raw: string) {
    const note = raw.trim().replace(/\s+/g, ' ').slice(0, 80)
    if (!note || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setText('')
    const desk = pointOf(deskRef.current, 0.4, { x: 0.5, y: 0.64 })
    setCard({ text: note, ...desk, phase: 'rough' })
    moveJev({ x: desk.x + 0.1, y: desk.y - 0.04, on: true, shape: 'ptr', say: 'reading…' })
    setStatus(`Sorting “${note}”…`)

    const [sorted] = await Promise.all([sortNote(note, FOLDERS), wait(500)])
    if (!alive.current) return
    const { folder, via } = sorted
    const i = FOLDERS.indexOf(folder)
    moveJev({ ...desk, on: true, shape: 'open', say: via === 'jev' ? `→ ${folder}` : folder })
    await wait(550)
    if (!alive.current) return

    const target = pointOf(folderEls.current[folder], 0.4, { x: (i + 0.5) / FOLDERS.length, y: 0.3 })
    moveJev({ ...target, shape: 'grab', say: folder })
    setCard({ text: note, ...target, phase: 'carried' })
    await wait(780)
    if (!alive.current) return

    moveJev({ shape: 'open', say: 'filed!' })
    setCard((c) => (c ? { ...c, phase: 'drop' } : c))
    setNotes((n) => ({ ...n, [folder]: [...n[folder], note] }))
    setPulses((p) => ({ ...p, [folder]: (p[folder] ?? 0) + 1 }))
    boosts.current[folder] = performance.now()
    gridRef.current?.refresh()
    setStatus(`Filed in ${folder} · ${via === 'jev' ? 'sorted by Jev' : 'sorted on-device'}`)
    await wait(380)
    if (!alive.current) return

    setCard(null)
    moveJev(restJev())
    busyRef.current = false
    setBusy(false)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (pillOpen) {
      recRef.current?.stop()
      setListening(false)
      setPillOpen(false)
      restoreMicFocus()
    }
    void file(text)
  }

  /**
   * The pill's controls unmount on close; put focus back on the mic key that opened it. While a
   * phrase is being filed the mic key is disabled, so hand focus to the note field instead.
   */
  function restoreMicFocus() {
    requestAnimationFrame(() => {
      const mic = micRef.current
      if (mic && !mic.disabled) {
        mic.focus()
        return
      }
      rootRef.current?.querySelector<HTMLInputElement>('.s0-form input')?.focus()
    })
  }

  function closePill() {
    recRef.current?.stop()
    setListening(false)
    setPillOpen(false)
    restoreMicFocus()
  }

  function toggleMic() {
    if (!Speech) return
    if (pillOpen || listening) {
      closePill()
      return
    }
    setPillOpen(true)
    try {
      const rec = new Speech()
      rec.lang = 'en-US'
      rec.interimResults = true
      rec.continuous = false
      rec.onresult = (e) => {
        const results = Array.from(e.results)
        const said = results.map((r) => r[0]?.transcript ?? '').join(' ')
        setText(said)
        if (results.length && results[results.length - 1].isFinal) {
          setListening(false)
          setPillOpen(false)
          void file(said)
        }
      }
      rec.onend = () => setListening(false)
      rec.onerror = () => setListening(false)
      recRef.current = rec
      rec.start()
      setListening(true)
    } catch {
      setListening(false)
    }
  }

  return (
    <div className="s0" ref={rootRef} data-reduced={reduced || undefined} data-hidden={hidden || undefined}>
      <canvas className="s0-grid" ref={canvasRef} aria-hidden="true" />

      {pillOpen && (
        <VoicePill
          text={text}
          setText={setText}
          onSubmit={onSubmit}
          busy={busy}
          listening={listening}
          onClose={closePill}
          reduced={reduced}
        />
      )}

      <ul className="s0-folders">
        {FOLDERS.map((name, i) => (
          <Folder
            key={name}
            name={name}
            index={i}
            color={COLORS[name]}
            notes={notes[name]}
            pulse={pulses[name] ?? 0}
            folderRef={(el) => {
              folderEls.current[name] = el
            }}
          />
        ))}
      </ul>

      <div className="s0-desk" ref={deskRef}>
        <p role="status" aria-live="polite">
          {status}
        </p>
      </div>

      <div className="s0-chips">
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" className="s0-chip" disabled={busy} onClick={() => void file(ex)}>
            {ex}
          </button>
        ))}
      </div>

      <form className="s0-form" onSubmit={onSubmit}>
        <input
          aria-label="Note"
          placeholder="type a note, e.g. essay due monday"
          value={text}
          maxLength={80}
          autoComplete="off"
          onChange={(e) => setText(e.target.value)}
        />
        {Speech && (
          <>
            <span id="s0-mic-note" className="s0-sr-only">
              Voice uses your browser's speech service
            </span>
            <button
              ref={micRef}
              type="button"
              className={`s0-key s0-mic${pillOpen ? ' is-live' : ''}`}
              aria-label={pillOpen ? 'Stop voice input' : 'Speak a note (voice)'}
              aria-describedby="s0-mic-note"
              title="Voice uses your browser's speech service"
              aria-pressed={pillOpen}
              disabled={busy}
              onClick={toggleMic}
            >
              <i className="s0-mic-led" aria-hidden="true" />
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" />
              </svg>
            </button>
          </>
        )}
        <button type="submit" className="s0-key s0-sort" disabled={busy || !text.trim()}>
          SORT
        </button>
      </form>

      <div className="s0-crew" aria-hidden="true">
        {card && (
          <div className={`s0-card ${card.phase}`} style={{ left: `${card.x * 100}%`, top: `${card.y * 100}%` }}>
            {card.text}
          </div>
        )}
        <Cursor role="jev" state={jev} />
      </div>
    </div>
  )
}
