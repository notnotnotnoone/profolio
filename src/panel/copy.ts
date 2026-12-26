import type { Theme } from './themes'

export type PanelCopy = { hook: string; pitch: string; spec: Array<[string, string]> }

/** Plain copy for each flagship, taken from the repos' READMEs. */
export const COPY: Record<Theme['id'], PanelCopy> = {
  flexrouter: {
    hook: 'One local endpoint for every free-tier LLM API.',
    pitch: 'It runs on your machine and works with anything built for OpenAI. Daily spend caps keep the bill at zero.',
    // Its picture takes the whole panel body: no spec table.
    spec: [],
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
  tokenshare: {
    hook: "Friends use the AI quota you'd waste.",
    // Its picture takes the whole panel body and carries its own words.
    pitch: '',
    spec: [],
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
    // Its clay world takes the whole panel body and carries its own words: no pitch or spec table.
    pitch: '',
    spec: [],
  },
}
