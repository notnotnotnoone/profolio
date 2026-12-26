import { useState, type CSSProperties } from 'react'
import guesses from './guesses.json'
import { Glass } from './Popup'
import { suggest, type WordData } from './rank'
import raw from './words.json'

const data = raw as WordData
const COMMON = Object.keys(data.freq)
  .sort((a, b) => data.freq[b] - data.freq[a])
  .slice(0, 3)

/** Keystrokes saved per 100 words on the project's 600-word test, when 65% of suggestions are right. */
const SAVED: [name: string, saved: number][] = [
  ['Word list', 26],
  ['GPT-2', 143],
  ['Before training', 178],
  ['After training', 185],
]

/** Loss on held-out text, from the training log. */
const LOSS = [
  [0, 3.21],
  [100, 3.0849],
  [200, 2.9151],
  [300, 2.8729],
  [400, 2.8305],
  [500, 2.8299],
  [600, 2.8001],
  [700, 2.7386],
  [800, 2.7468],
  [900, 2.753],
  [976, 2.7484],
]
const x = (step: number) => 6 + (step / 976) * 190
const y = (loss: number) => 12 + ((3.25 - loss) / 0.55) * 74

function Guesser({ name, rows, answer }: { name: string; rows: [word: string, chance?: number][]; answer: string }) {
  return (
    <div className="cm-pop cm-pop--still" data-mode="light">
      <Glass mode="light" />
      <div className="cm-pop__brand">{name}</div>
      <ul aria-label={`${name} guesses`}>
        {rows.map(([word, chance]) => (
          <li className="cm-row" key={word} data-right={word === answer}>
            <span>{word}</span>
            {chance !== undefined && <small>{chance < 0.01 ? 'under 1%' : `${Math.round(chance * 100)}%`}</small>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The model trained for the app, shown with its real guesses from the 600-word test. */
export function BrainTab() {
  const [at, setAt] = useState(0)
  const [typed, setTyped] = useState(1)
  const { before, word, guesses: model } = guesses[at]
  const prefix = word.slice(0, typed)
  const list = typed ? suggest(prefix, [], data, 3) : COMMON
  return (
    <div className="cm-brain">
      <h3>It got its own Llama.</h3>
      <p>
        A 362-million-parameter Llama-type model, small enough to run on a laptop CPU. It was fine-tuned on 2 million tokens of real writing to do one thing: finish your word.
      </p>
      <div className="cm-win cm-duel" data-mode="light">
        <p className="cm-duel__line">
          {before} <b>{prefix}</b>
        </p>
        <div className="cm-duel__two">
          <Guesser name="Word list" rows={list.map((w) => [w])} answer={word} />
          <Guesser name="Trained model" rows={model[typed] as [string, number][]} answer={word} />
        </div>
      </div>
      <div className="cm-steps">
        <span>The writer’s next word was “{word}”.</span>
        <button type="button" disabled={typed === 0} onClick={() => setTyped(typed - 1)}>
          One letter less
        </button>
        <button type="button" disabled={typed >= model.length - 1} onClick={() => setTyped(typed + 1)}>
          Type a letter
        </button>
        <button
          type="button"
          onClick={() => {
            setAt((at + 1) % guesses.length)
            setTyped(1)
          }}
        >
          Next sentence
        </button>
      </div>
      <p className="cm-saved">These are the model’s real guesses, saved from a test run. It isn’t running in your browser.</p>
      <div className="cm-results">
        <div>
          <h4>Keystrokes saved per 100 words</h4>
          <dl className="cm-bars">
            {SAVED.map(([name, saved]) => (
              <div key={name} data-mine={name === 'After training'}>
                <dt>{name}</dt>
                <dd style={{ '--w': saved / 185 } as CSSProperties}>{saved}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h4>Training loss</h4>
          <svg viewBox="0 0 230 112" role="img" aria-label="Loss on unseen text fell from 3.21 to 2.75 over 976 training steps">
            <path d="M6 92H196" stroke="#5a5f66" />
            <path d={`M${LOSS.map(([s, l]) => `${x(s).toFixed(1)} ${y(l).toFixed(1)}`).join('L')}`} fill="none" stroke="#ff9f1c" strokeWidth="3" strokeLinejoin="round" />
            <text x="14" y="16">3.21</text>
            <text x="200" y={y(2.7484) + 4}>2.75</text>
            <text x="6" y="108">start</text>
            <text x="196" y="108" textAnchor="end">976 steps</text>
          </svg>
        </div>
      </div>
      <p className="cm-facts">
        Picked from 35 small models, all given the same 600 blanks to fill. Trained in under 8 minutes on one Colab T4 GPU. It isn’t in the Completionist download yet.{' '}
        <a href="https://huggingface.co/notnotnotnoone/completionist-brain" target="_blank" rel="noreferrer">
          Get the weights
        </a>
      </p>
    </div>
  )
}
