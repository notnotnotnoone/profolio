// STUDIO/0 live note sorting. Type a note (or tap an example, or speak it): Jev picks the folder through /api/sort,
// then the crew carries the card there, as in the real app. If Jev is slow, down or rate limited, the local
// keyword sorter answers instead and nothing on screen says anything went wrong.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Cursor, type CursorState, type Role } from './Cursor'
import { Folder } from './Folder'
import { startGrid, type GridHandle, type Source } from './grid'
import { EXAMPLES, FOLDERS, sortNote } from './sortClient'
import './studio0.css'

/** folder colours from STUDIO/0's spectrum: tangerine, sky, butter yellow, leaf green */
const COLORS: Record<string, string> = { MATH: '#ff9f2e', SCIENCE: '#3ba8ff', ENGLISH: '#ffd23f', CAS: '#3ed46b' }
const SEED: Record<string, string[]> = {
  MATH: ['Problem set 6'],
  SCIENCE: ['Cell diagram'],
  ENGLISH: ['Read Gatsby ch. 3'],
  CAS: ['Beach cleanup 2h'],
}
/** idle spots near the top edge, like other people's cursors resting in a shared doc */
const REST: Record<Role, { x: number; y: number }> = { jev: { x: 0.5, y: 0.05 }, volt: { x: 0.05, y: 0.07 }, onyx: { x: 0.88, y: 0.07 } }
const ROLES: Role[] = ['jev', 'volt', 'onyx']
const rest = (r: Role): CursorState => ({ ...REST[r], shape: 'ptr', say: '', on: false })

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
  const gridRef = useRef<GridHandle | null>(null)
  const alive = useRef(true)
  const busyRef = useRef(false)
  const [reduced] = useState(prefersReduced)
  const [Speech] = useState(speechCtor)
  const recRef = useRef<InstanceType<SpeechCtor> | null>(null)

  const [notes, setNotes] = useState(SEED)
  const [pulses, setPulses] = useState<Record<string, number>>({})
  const [cursors, setCursors] = useState<Record<Role, CursorState>>(() => ({ jev: rest('jev'), volt: rest('volt'), onyx: rest('onyx') }))
  const [card, setCard] = useState<Card | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [status, setStatus] = useState('Type a note, tap an example, and watch it get filed.')

  /** a point inside the stage as fractions of its size (jsdom and hidden layouts fall back to a sane spot) */
  const pointOf = useCallback((el: Element | null | undefined, fy = 0.5, fallback = { x: 0.5, y: 0.5 }) => {
    const root = rootRef.current?.getBoundingClientRect()
    const r = el?.getBoundingClientRect()
    if (!root || !r || !root.width || !root.height) return fallback
    return { x: (r.left + r.width / 2 - root.left) / root.width, y: (r.top + r.height * fy - root.top) / root.height }
  }, [])

  // the grid: each folder is a colour source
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
    gridRef.current = startGrid(canvas, sources, reduced)
    return () => gridRef.current?.stop()
  }, [reduced])

  // CSS animations idle while the tab is hidden (the grid stops itself)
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

  const move = (role: Role, patch: Partial<CursorState>) => setCursors((c) => ({ ...c, [role]: { ...c[role], ...patch } }))
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, reduced ? Math.min(ms, 120) : ms))

  async function file(raw: string) {
    const note = raw.trim().replace(/\s+/g, ' ').slice(0, 80)
    if (!note || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setText('')
    const desk = pointOf(deskRef.current, 0.4, { x: 0.5, y: 0.64 })
    setCard({ text: note, ...desk, phase: 'rough' })
    move('jev', { x: desk.x + 0.12, y: desk.y - 0.02, on: true, say: 'reading…' })
    setStatus(`Sorting “${note}”…`)

    const [sorted] = await Promise.all([sortNote(note, FOLDERS), wait(500)])
    if (!alive.current) return
    const { folder, via } = sorted
    const i = FOLDERS.indexOf(folder)
    const worker: Role = i < FOLDERS.length / 2 ? 'volt' : 'onyx'
    move('jev', { say: via === 'jev' ? `→ ${folder}` : '' })
    move(worker, { ...desk, on: true, shape: 'open', say: 'got it' })
    await wait(650)
    if (!alive.current) return

    const target = pointOf(folderEls.current[folder], 0.4, { x: (i + 0.5) / FOLDERS.length, y: 0.3 })
    move(worker, { ...target, shape: 'grab', say: folder })
    setCard({ text: note, ...target, phase: 'carried' })
    move('jev', rest('jev'))
    await wait(800)
    if (!alive.current) return

    move(worker, { shape: 'open', say: '' })
    setCard((c) => (c ? { ...c, phase: 'drop' } : c))
    setNotes((n) => ({ ...n, [folder]: [...n[folder], note] }))
    setPulses((p) => ({ ...p, [folder]: (p[folder] ?? 0) + 1 }))
    boosts.current[folder] = performance.now()
    gridRef.current?.refresh()
    setStatus(`Filed in ${folder} · ${via === 'jev' ? 'sorted by Jev' : 'sorted on-device'}`)
    await wait(380)
    if (!alive.current) return

    setCard(null)
    move(worker, rest(worker))
    busyRef.current = false
    setBusy(false)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void file(text)
  }

  function toggleMic() {
    if (!Speech) return
    if (listening) {
      recRef.current?.stop()
      return
    }
    try {
      const rec = new Speech()
      rec.lang = 'en-US'
      rec.interimResults = true
      rec.continuous = false
      rec.onresult = (e) => {
        const results = Array.from(e.results)
        const said = results.map((r) => r[0]?.transcript ?? '').join(' ')
        setText(said)
        if (results.length && results[results.length - 1].isFinal) void file(said)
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
              type="button"
              className="s0-key s0-mic"
              aria-label={listening ? 'Stop voice input' : 'Speak a note (voice)'}
              aria-describedby="s0-mic-note"
              title="Voice uses your browser's speech service"
              aria-pressed={listening}
              disabled={busy}
              onClick={toggleMic}
            >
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
        {ROLES.map((r) => (
          <Cursor key={r} role={r} state={cursors[r]} />
        ))}
      </div>
    </div>
  )
}
