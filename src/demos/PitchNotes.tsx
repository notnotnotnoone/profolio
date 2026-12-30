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
  <Card title="Three apps">
    <ul>
      <li>
        <GoTo app={TOKENSHARE} /> lends it to friends who ran out.
      </li>
      <li>
        <GoTo app={TOKENSOLVE} /> puts it to work on math problems.
      </li>
      <li>
        <GoTo app={TOKENBUILD} /> spends it on your own projects.
      </li>
    </ul>
    <button type="button" className="pn-down" onClick={() => suiteDoor.open(TOKENSHARE.id)}>
      Go down to TokenShare ↓
    </button>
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

export const TokensolvePitch = () => (
  <>
    TokenSolve finds problems nobody has solved, guesses the odds, and sets AI agents on the ones you pick. Most tries fail, and it tells you why.
    The three here are from{' '}
    <a href="https://lefttosolve.com" target="_blank" rel="noreferrer">
      LeftToSolve
    </a>
    , a public list of open math problems.
  </>
)

export const TokensolveNotes = () => (
  <Card title="What counts as solved">
    <ul>
      <li>
        <b>Lean</b>, a proof checker, accepts every step.
      </li>
      <li>
        <b>A Referee</b> agrees it answers the real question.
      </li>
      <li>
        <b>You</b> send it. It always says AI did the math.
      </li>
    </ul>
  </Card>
)

export const TokenbuildNotes = () => (
  <Card title="How a night works">
    <ul>
      <li>
        <b>You order it,</b> in the app or from any T3 Code chat.
      </li>
      <li>
        <b>A crew works</b> in every project at once, on copies.
      </li>
      <li>
        <b>A second agent</b> bins lazy ideas and tries to break the work.
      </li>
      <li>
        <b>Every downside is named</b> before you decide.
      </li>
      <li>
        <b>Your tests run first,</b> and you can put it all back.
      </li>
    </ul>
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
