import { useState } from 'react'
import { BrainTab } from './BrainTab'
import { TryTab } from './TryTab'
import './completionist.css'

/** Two road signs: the app to try, and the model trained for it. */
export function CompletionistDemo() {
  const [tab, setTab] = useState<'try' | 'brain'>('try')
  return (
    <div className="cdemo" data-tab={tab}>
      <div className="cm-signs">
        <button type="button" aria-pressed={tab === 'try'} onClick={() => setTab('try')}>
          Try the app
        </button>
        <button type="button" aria-pressed={tab === 'brain'} onClick={() => setTab('brain')}>
          The model I trained
        </button>
      </div>
      {tab === 'try' ? <TryTab /> : <BrainTab />}
    </div>
  )
}
