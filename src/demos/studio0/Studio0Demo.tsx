// STUDIO/0 live study board: Dynamic Island Voice Pill (primary input), saturated OKLCH dot-matrix
// water field, single JEV cursor filing into frosted glass folders, and all 11 live task instruments.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Cursor, type CursorState } from './Cursor'
import { Folder } from './Folder'
import { startGrid, type GridHandle, type Source } from './grid'
import { InstrumentsGallery } from './instruments/InstrumentsGallery'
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
const REST: { x: number; y: number } = { x: 0.86, y: 0.04 }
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
  const boardRef = useRef<HTMLDivElement>(null)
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
  const [jev, setJev] = useState<CursorState>(restJev)
  const [card, setCard] = useState<Card | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [status, setStatus] = useState('Speak into the pill, tap an example, or type a note.')

  const pointOf = useCallback((el: Element | null | undefined, fy = 0.5, fallback = { x: 0.5, y: 0.5 }) => {
    const board = boardRef.current?.getBoundingClientRect()
    const r = el?.getBoundingClientRect()
    if (!board || !r || !board.width || !board.height) return fallback
    return { x: (r.left + r.width / 2 - board.left) / board.width, y: (r.top + r.height * fy - board.top) / board.height }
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
    gridRef.current = startGrid(canvas, sources, reduced)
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
    const desk = pointOf(deskRef.current, 0.4, { x: 0.5, y: 0.85 })
    setCard({ text: note, ...desk, phase: 'rough' })
    moveJev({ x: desk.x + 0.08, y: desk.y - 0.08, on: true, shape: 'ptr', say: 'reading…' })
    setStatus(`Sorting “${note}”…`)

    const [sorted] = await Promise.all([sortNote(note, FOLDERS), wait(450)])
    if (!alive.current) return
    const { folder, via } = sorted
    const i = FOLDERS.indexOf(folder)
    moveJev({ ...desk, on: true, shape: 'open', say: via === 'jev' ? `→ ${folder}` : folder })
    await wait(450)
    if (!alive.current) return

    const target = pointOf(folderEls.current[folder], 0.4, { x: (i + 0.5) / FOLDERS.length, y: 0.4 })
    moveJev({ ...target, shape: 'grab', say: folder })
    setCard({ text: note, ...target, phase: 'carried' })
    const folderRect = folderEls.current[folder]?.getBoundingClientRect()
    if (folderRect) gridRef.current?.splash(folderRect.left + folderRect.width / 2, folderRect.top + folderRect.height * 0.45, 2.8)
    await wait(720)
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
      <div className="s0-grid-pin" aria-hidden="true">
        <canvas className="s0-grid" ref={canvasRef} />
      </div>

      <VoicePill
        text={text}
        setText={setText}
        onSubmit={onSubmit}
        busy={busy}
        listening={listening}
        hasSpeech={!!Speech}
        onToggleMic={toggleMic}
        status={status}
        reduced={reduced}
      />

      <div className="s0-board" ref={boardRef}>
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

        <div className="s0-crew" aria-hidden="true">
          {card && (
            <div className={`s0-card ${card.phase}`} style={{ left: `${card.x * 100}%`, top: `${card.y * 100}%` }}>
              {card.text}
            </div>
          )}
          <Cursor role="jev" state={jev} />
        </div>
      </div>

      <div className="s0-chips">
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" className="s0-chip" disabled={busy} onClick={() => void file(ex)}>
            {ex}
          </button>
        ))}
      </div>

      <InstrumentsGallery />
    </div>
  )
}
