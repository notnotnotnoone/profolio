import type { Theme } from './themes'

export type PanelCopy = { hook: string; pitch: string; spec: Array<[string, string]> }

/** TokenShare's own screen in the Token Suite. */
export const TOKENSHARE_COPY: PanelCopy = {
  hook: 'Share your unused AI coding plan with friends.',
  pitch:
    "AI plans reset on a timer, and what you didn't use is gone. TokenShare lets friends use it instead: invite them once, share a slice of your Claude Code or OpenCode, and it appears as a provider in their T3 Code — while your login stays on your computer.",
  spec: [
    ['stack', 'Electron, React 19, TypeScript, Iroh'],
    ['platform', 'Windows x64, Apple Silicon macOS'],
    ['privacy', 'no TokenShare server; encrypted peer-to-peer'],
    ['price', 'free, MIT licensed'],
  ],
}

/** TokenSolve's section. Its pitch has a link in it, so that lives with the notes. */
export const TOKENSOLVE_COPY: Omit<PanelCopy, 'pitch'> = {
  hook: 'Point your leftover plan at unsolved math.',
  spec: [
    ['stack', 'Electron, React, TypeScript, Lean 4'],
    ['agents', 'Claude, Gemini and DeepSeek'],
    ['needs', 'T3 Code, GitHub CLI and Node'],
    ['privacy', 'results stay local until you publish'],
  ],
}

export const TOKENBUILD_COPY: PanelCopy = {
  hook: 'Go to bed. Wake up to better apps.',
  pitch:
    "Your AI plan resets weekly, and what you didn't use is gone. TokenBuild spends it overnight on your projects: agents work in every project at once while a second tries to break each change. You wake to results and keep what you like.",
  spec: [
    ['stack', 'Electron, React, TypeScript'],
    ['agents', 'Claude Code'],
    ['needs', 'Windows, Node 22.18+, Git, a paid Claude plan'],
    ['guard', 'stops at your share, 95% of the week, or before reset'],
  ],
}

/** Plain copy for each flagship, taken from the repos' READMEs. */
export const COPY: Record<Theme['id'], PanelCopy> = {
  flexrouter: {
    hook: 'One local endpoint for every free-tier LLM API.',
    pitch:
      'Free AI tiers cut you off after a few dozen requests a minute. flexrouter runs on your machine and spreads your requests across providers. When one runs out, the next takes over, and spend caps keep the bill at zero.',
    spec: [
      ['stack', 'Python, OpenAI-style API'],
      ['does', 'failover and spend caps'],
      ['try', 'pip install flexrouter'],
    ],
  },
  studio0: {
    hook: 'Say your schoolwork out loud and watch Jev file it.',
    pitch:
      'STUDIO/0 is a study board. You talk to the voice pill, Jev picks a folder and task instrument for each thing you say, and carries the card there as you watch. Nothing happens in the backend without something on screen showing it.',
    spec: [
      ['stack', 'React 18, TypeScript, Vite, Tailwind v4'],
      ['server', 'Vercel function calling OpenRouter'],
      ['objects', 'run, countdown, habit, steps, drill, bring, focus, quest, waiting, ping, cas'],
    ],
  },
  tokensuite: {
    hook: 'Your unused AI plan could power all of this.',
    pitch:
      'Your plan resets every week, and what’s left is gone. TokenShare lends it to friends in T3 Code, TokenSolve aims it at unsolved math, and TokenBuild spends it improving your apps overnight. All three run on your computer.',
    spec: [
      ['out now', 'TokenShare'],
      ['next', 'TokenSolve and TokenBuild'],
    ],
  },
  completionist: {
    hook: 'Tab-to-accept autocomplete in every Windows text box.',
    pitch:
      'Completionist is a native Windows text service with a local Python ranking engine. As you type, a small suggestion list opens at the caret, ranked by English word frequency and nearby words. Tab accepts a suggestion and Enter always stays Enter. The word picker works offline with no API key.',
    spec: [
      ['stack', 'C++ (TSF), Python'],
      ['platform', 'Windows 10/11 x64'],
      ['privacy', 'ranking runs locally'],
    ],
  },
  lynxhorizon: {
    hook: 'A tiny model that guesses when your coding agent will finish.',
    pitch:
      "Coding agents don't say how long they'll take. lynxhorizon-1 reads the session log that Claude Code, Codex, OpenCode or Antigravity already writes and predicts how much work is left. Its live speed turns that into a countdown.",
    spec: [
      ['stack', 'Python, XGBoost + BGE-small, RWKV-7'],
      ['privacy', 'runs locally'],
      ['try', 'python predict.py session.jsonl --watch'],
    ],
  },
}
