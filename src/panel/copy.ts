import type { Theme } from './themes'

export type PanelCopy = { hook: string; pitch: string; spec: Array<[string, string]> }

/** Plain copy for each flagship, taken from the repos' READMEs. */
export const COPY: Record<Theme['id'], PanelCopy> = {
  flexrouter: {
    hook: 'One local endpoint for every free-tier LLM API.',
    pitch:
      'Free tiers are useful but small: a few dozen requests a minute before a 429. flexrouter runs on your machine as one OpenAI-compatible endpoint and spreads traffic across providers and keys. When one fails or runs out, it moves to the next, and daily spend caps keep the bill at zero.',
    spec: [
      ['stack', 'Python 3.11+, OpenAI-compatible API'],
      ['does', 'failover, key rotation, spend caps, live dashboard'],
      ['status', 'feature-complete, lightly maintained'],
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
    hook: 'How much longer? An ETA for your coding agent.',
    pitch:
      "lynxhorizon-1 reads the session log Claude Code, Codex, OpenCode, or Antigravity already writes and estimates what's left: tokens, tool steps, seconds, and cost. It never predicts seconds directly — it predicts the work, then divides by the speed measured from your live session, so the countdown tightens as the agent runs.",
    spec: [
      ['stack', 'Python, XGBoost + BGE-small, RWKV-7'],
      ['runs', 'lite locally on CPU; flash and pro on Hugging Face'],
      ['try', 'python predict.py session.jsonl --watch'],
    ],
  },
}
