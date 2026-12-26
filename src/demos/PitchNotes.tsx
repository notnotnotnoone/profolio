import type { ReactNode } from 'react'
import { FREE_TIER_SERVICES } from './flexrouter/providers'
import './pitch-notes.css'

/** The card between a pitch and its spec table. */
function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="pn-card" aria-label={title}>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

export const FlexrouterNotes = () => (
  <Card title={`${FREE_TIER_SERVICES.length} free providers built in`}>
    <ul className="pn-chips">
      {FREE_TIER_SERVICES.map((s) => (
        <li key={s.id}>{s.name}</li>
      ))}
    </ul>
  </Card>
)

export const TokenshareNotes = () => (
  <Card title="How it works">
    <ol>
      <li>
        <b>Invite:</b> send a friend one code. You only do it once.
      </li>
      <li>
        <b>Share:</b> pick the tools, how much, and for how long.
      </li>
      <li>
        <b>Work:</b> they pick your plan in T3 Code and start building.
      </li>
    </ol>
  </Card>
)

export const LynxhorizonNotes = () => (
  <Card title="Three sizes">
    <ul>
      <li>
        <b>lite:</b> XGBoost over BGE-small. Runs on a laptop CPU.
      </li>
      <li>
        <b>flash:</b> fine-tuned RWKV-7, 0.4B.
      </li>
      <li>
        <b>pro:</b> fine-tuned RWKV-7, 1.5B.
      </li>
    </ul>
  </Card>
)
