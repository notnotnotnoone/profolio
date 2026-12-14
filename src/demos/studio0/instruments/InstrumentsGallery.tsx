import { useState, type CSSProperties } from 'react'
import { CountdownFace, HabitFace, RunFace, StepsFace, WaitingFace } from './FacesA'
import { BringFace, CasDish, DrillFace, FocusFace, QuestFace } from './FacesB'
import { applyAct, buildDemoCas, buildDemoItems, isoToday, type Act } from './runtime'
import type { CasEntry, Item } from './types'
import './instruments.css'

export function InstrumentsGallery() {
  const [items, setItems] = useState<Item[]>(buildDemoItems)
  const [cas, setCas] = useState<CasEntry[]>(buildDemoCas)
  const [erase, setErase] = useState<{ id: string; x: number; y: number } | null>(null)

  const onAct = (id: string, act: Act) => {
    const today = isoToday()
    setItems((prev) => prev.map((it) => (it.id === id ? applyAct(it, act, today) : it)))
  }

  const onBumpCas = (id: string, delta: number) => {
    setCas((prev) => prev.map((c) => (c.id === id ? { ...c, hours: c.hours + delta } : c)))
  }

  return (
    <section className="s0-lab" aria-label="All 11 Studio Zero task object types">
      <header className="s0-lab-head">
        <h3>All 11 Object Types · Live Hardware Instruments</h3>
        <span>Every task type renders as its own interactive instrument</span>
      </header>
      <ul className="s0-lab-grid">
        {items.map((it) => {
          const pingable = it.kind === 'ping' && !it.done
          const erasing = erase?.id === it.id
          return (
            <li
              key={it.id}
              className={`tp-row ${erasing ? 'erasing' : ''}`}
              data-kind={it.kind}
              data-done={it.done ? '1' : undefined}
              style={{ '--fc': `var(${it.folderColor})` } as CSSProperties}
              onClick={(e) => {
                if (!pingable) return
                if ((e.target as HTMLElement).closest('button')) return
                const r = e.currentTarget.getBoundingClientRect()
                setErase({ id: it.id, x: e.clientX - r.left, y: e.clientY - r.top })
                window.setTimeout(() => {
                  onAct(it.id, { t: 'complete' })
                  setErase(null)
                }, 220)
              }}
            >
              <div className="tp-head">
                <span className="tp-title">{it.title}</span>
                <span className="tp-kind">{it.kind}</span>
              </div>
              {it.done ? (
                <div className="tp-done-banner">
                  <span className="tp-done-dot" aria-hidden="true" />
                  <span>DONE</span>
                  <button type="button" className="tp-reopen-btn" onClick={() => onAct(it.id, { t: 'reopen' })}>
                    REOPEN
                  </button>
                </div>
              ) : (
                <>
                  {it.kind === 'run' && <RunFace it={it} id={it.id} onAct={onAct} />}
                  {it.kind === 'countdown' && <CountdownFace it={it} />}
                  {it.kind === 'habit' && <HabitFace it={it} id={it.id} onAct={onAct} />}
                  {it.kind === 'steps' && <StepsFace it={it} id={it.id} onAct={onAct} />}
                  {it.kind === 'drill' && <DrillFace it={it} id={it.id} onAct={onAct} />}
                  {it.kind === 'bring' && <BringFace it={it} id={it.id} onAct={onAct} />}
                  {it.kind === 'focus' && <FocusFace it={it} id={it.id} onAct={onAct} />}
                  {it.kind === 'quest' && <QuestFace it={it} id={it.id} onAct={onAct} />}
                  {it.kind === 'waiting' && <WaitingFace it={it} id={it.id} onAct={onAct} />}
                  {it.kind === 'ping' && (
                    <div className="tp-face tp-ping">
                      <i className="tp-dot-idle" aria-hidden="true" />
                      <span className="tp-ping-hint">Tap card to erase</span>
                      {erasing && erase ? <i className="tp-wave" style={{ left: erase.x, top: erase.y }} /> : null}
                    </div>
                  )}
                </>
              )}
            </li>
          )
        })}
        <li className="tp-row" data-kind="cas" style={{ '--fc': 'var(--c-cas)' } as CSSProperties}>
          <div className="tp-head">
            <span className="tp-title">CAS Balance (Creativity · Activity · Service)</span>
            <span className="tp-kind">cas</span>
          </div>
          <CasDish entries={cas} onBump={onBumpCas} />
        </li>
      </ul>
    </section>
  )
}
