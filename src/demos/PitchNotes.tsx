import type { ReactNode } from 'react'
import { TOKENBUILD, TOKENSHARE, TOKENSOLVE, type Project } from '../data/projects'
import { FREE_TIER_SERVICES } from './flexrouter/providers'
import { suiteDoor } from '../suite/door'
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

/** A feature list: a bold lead followed by one short, plain sentence. */
function Feats({ items }: { items: Array<[ReactNode, ReactNode]> }) {
  return (
    <ul className="pn-feats">
      {items.map(([lead, text], i) => (
        <li key={i}>
          <b>{lead}</b> {text}
        </li>
      ))}
    </ul>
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

/** An app's name that goes down to its ribbon and opens it. */
const GoTo = ({ app }: { app: Project }) => (
  <button type="button" className="pn-go" onClick={() => suiteDoor.open(app.id)}>
    {app.name}
  </button>
)

export const TokenSuiteNotes = () => (
  <Card title="Three apps, one leftover plan">
    <ul className="pn-apps">
      <li>
        <GoTo app={TOKENSHARE} /> — lend your plan to friends in T3 Code.
      </li>
      <li>
        <GoTo app={TOKENSOLVE} /> — aim it at unsolved math, checked twice.
      </li>
      <li>
        <GoTo app={TOKENBUILD} /> — spend it overnight improving your own apps.
      </li>
    </ul>
    <button type="button" className="pn-down" onClick={() => suiteDoor.open(TOKENSHARE.id)}>
      Go down to TokenShare ↓
    </button>
  </Card>
)

export const TokenshareNotes = () => (
  <Card title="What you get">
    <Feats
      items={[
        ['Limits on your terms', 'a 5-hour or weekly share, dollar or token caps, a time limit, a safety floor; one switch pauses all.'],
        ['Their T3 Code', 'your plan appears as a provider with what’s left in Usage → Limits; no restart or config files.'],
        ['Runs on your computer', 'your own signed-in CLI, in a copy of each project; commits land in their repo and pushes use their sign-in.'],
        ['No shared repo, squads that pick', 'projects travel encrypted machine to machine; each chat goes to whoever has the most left, and everyone sees the ledger.'],
        ['Every turn in view', 'live prompts, diffs, pictures, 30-day look-back, stop, usage chart, top-ups, shared Claude skills and 21st.dev.'],
      ]}
    />
  </Card>
)

export const TokensolvePitch = () => (
  <>
    TokenSolve hunts for unsolved math, prices the odds before you spend, and sends AI agents after your picks. A win
    takes two yeses: Lean checks the proof and a fresh Referee agrees it answers the question. You publish the credit
    yourself.
  </>
)

export const TokensolveNotes = () => (
  <Card title="Inside a hunt">
    <Feats
      items={[
        ['Three ways in', 'hunt open problems by aim, paste your own, or sweep papers for false claims and promote suspects.'],
        ['Odds before you spend', 'three guessers weigh solve, out of time and hard wall; sort by best odds, least tried or full solves.'],
        ['Budgets from your plans', 'share Claude, Gemini or OpenCode; Auto hires the cheapest model that fits and steps up on a miss.'],
        ['Shifts with a lifeline', 'a fresh Oracle once when stuck; out-of-time dives wait for Fund or Bury, and dead ends say why.'],
        ['Two yeses, then credit', 'Lean checks it, a fresh Referee signs off; Write it up drafts the post, and partial steps stay partial.'],
      ]}
    />
    <p className="pn-also">
      <b>Also:</b> shared History, a wins page scoring the scouts’ guesses, and examples from{' '}
      <a href="https://lefttosolve.com" target="_blank" rel="noreferrer">
        LeftToSolve
      </a>
      .
    </p>
  </Card>
)

export const TokenbuildNotes = () => (
  <Card title="How a night works">
    <Feats
      items={[
        ['Order the night', 'pick projects, say what you want and counts of Tidy up, Level up, Big swing and Go nuts; or ask in T3 Code.'],
        ['A plan first', 'a scout lists ideas, a second agent bins generic ones, and you untick, reject or hit “Just start it.”'],
        ['Every project at once', 'one lane per project on copies; at the 5-hour limit everyone rests, then picks up where they stopped.'],
        ['A second agent checks', 'broken work goes back once, a real downside drops it, and trade-offs name every loss.'],
        ['Review and safe apply', 'before-and-after, pick a direction, accept or reject; tests run first, and you can put it all back.'],
      ]}
    />
    <p className="pn-also">
      <b>Also:</b> your reasons teach the next run, a failed test is taken back out, and conflicts leave your own files alone.
    </p>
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
