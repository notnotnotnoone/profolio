# notnotnotnoone Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-page portfolio with a three-panel flagship deck (flexrouter / STUDIO/0 / Completionist), each themed differently on one shared layout with a real playable demo, followed by a calm archive. It deploys to Vercel.

**Architecture:** One React app. Deck state lives in a pure reducer; gestures are classified by pure functions; one full-screen WebGL layer draws all strip textures, the bog/splash warps and the swirly edge. The demos are self-contained folders under `src/demos/`, copied from the source projects, never imported from them. One Vercel function (`api/sort.ts`) proxies Jev, with rate limiting.

**Tech Stack:** React 18, Vite, TypeScript, Tailwind v4, Vitest + Testing Library, raw WebGL2 (no three.js), Vercel serverless (Node).

**Spec:** `docs/superpowers/specs/2026-12-13-portfolio-design.md`. Read it alongside this plan. Section numbers below (§) refer to it.

## Global Constraints

- Stack: React 18 + Vite + TypeScript + Tailwind v4, the same as `C:\projects\products\studio0` (copy its versions from that project's `package.json`).
- Headline copy, verbatim: `Apps and tools built to keep working. AI only where it earns its place.`
- Handle: `notnotnotnoone`. Never write a full name in site text or meta tags.
- Panel order: index 0 `flexrouter`, 1 `studio0` (open by default), 2 `completionist`.
- Open widths: `[10, 80, 10]` (open panel 80%). Opening widths: `[33.333, 33.333, 33.333]`. Strip minimum 64px. Deck height `90vh`.
- Opening: minimum 1200ms, hard cap 2500ms.
- Copy, don't link: no imports from or build steps reading other project folders. Scripts may *read* them once to produce files committed here.
- `OPENROUTER_API_KEY` only in Vercel env, read only in `api/`. It never appears in `src/` and is never logged.
- All animation pauses on `document.hidden`. `prefers-reduced-motion: reduce` means no breathing, no swirl, no opening.
- No skill bars, timeline section, purple-glow-on-black, bento grid or floating dock (§2 anti-goals).
- Archive order is newest first: AGORA, STASH, ai-sync, Roadmap-Gen, ytphone, ClausBook (sort by `shipped` date; fill in dates from the repos' first-release or last-commit month).
- Commits end with: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

## Review Focus

1. **Typing in a demo text box**: arrow keys and `Tab` must not switch panels while focus is in an input/textarea/contenteditable. (Task 4)
2. **No WebGL2, or a context lost** (old laptop, GPU blocklist): the deck still works and the strips show a static CSS gradient of their palette. (Task 8)
3. **Jev down, slow (>1500ms), or rate limit hit**: the sorter falls back to the local sorter with no error text. (Task 11)
4. **Browser without speech recognition** (Firefox): the mic button is hidden, not broken. (Task 11)
5. **Window resized or rotated mid-opening or mid-transition**: the layout lands in a valid state for the new size, never stuck at 33/33/33. (Task 3)

---

### Task 0: Record real flexrouter failover traffic

The data the flexrouter demo replays (§6.6). Run this first. **If the run can't produce at least one real failure and one reroute, stop and ask the owner. Never fall back to made-up data.**

**Files:**
- Create: `scripts/record-flexrouter.py`
- Create: `src/demos/flexrouter/recording.json` (output, committed)
- Test: `src/demos/flexrouter/recording.test.ts`

**Interfaces:**
- Produces: `recording.json` matching
  ```ts
  type Recording = {
    recordedAt: string                      // ISO
    providers: string[]                     // real provider names from the run
    events: Array<{ t: number               // ms from start
                    provider: string; model: string
                    outcome: 'ok' | 'fail' | 'rerouted'
                    from?: string            // provider failed over from, when rerouted
                    ms: number }>            // latency
  }
  ```

- [ ] **Step 1:** Write `recording.test.ts`. Load the JSON and assert: `providers.length >= 3`; `events.length >= 200`; at least one `outcome === 'fail'`; at least one `outcome === 'rerouted'` with `from` set; `events` sorted by `t`; every `provider` is in `providers`. Run `npx vitest run src/demos/flexrouter/recording.test.ts` and expect FAIL (no file yet). This step happens after Task 1's scaffold exists, so do Task 1 first if needed.
- [ ] **Step 2:** Write `scripts/record-flexrouter.py`. It uses the installed `flexrouter` package (`from flexrouter import FlexRouter`) with the owner's existing key store (`flexrouter doctor` shows the paths). It sends about 300 short prompts at a steady pace. At about one-third and two-thirds of the way through, it takes one provider down by swapping its key to an invalid value in an overlay config (`router.reload()`). It restores the key at the end. It records each request's provider, model, outcome, failover origin and latency. Never print or write keys.
- [ ] **Step 3:** Run it with `python scripts/record-flexrouter.py --out src/demos/flexrouter/recording.json`. Confirm that `flexrouter status` afterwards shows every provider back to normal.
- [ ] **Step 4:** Run the test and expect PASS. If there are no fails or reroutes, stop and report to the owner.
- [ ] **Step 5:** Commit `scripts/record-flexrouter.py`, `recording.json` and the test.

---

### Task 1: Scaffold, data model, frame

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `vercel.json`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/styles/frame.css`
- Create: `src/data/projects.ts`
- Create: `src/frame/TopBar.tsx`, `src/frame/Footer.tsx`
- Test: `src/data/projects.test.ts`, `src/frame/TopBar.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  type ProjectId = 'flexrouter'|'studio0'|'completionist'|'agora'|'stash'|'ai-sync'|'roadmap-gen'|'ytphone'|'clausbook'
  type LinkSlot = { label: string; href?: string }   // no href = dimmed, non-clickable
  type Project = { id: ProjectId; name: string; line: string; shipped: string /* YYYY-MM */;
                   primary: LinkSlot; repo: LinkSlot; palette: [string,string,string,string,string] }
  export const FLAGSHIPS: [Project, Project, Project]  // flexrouter, studio0, completionist
  export const ARCHIVE: Project[]                       // sorted newest first
  ```
  The links come verbatim from spec §7a. Completionist `primary = { label: 'Download ↗', href: 'https://github.com/notnotnotnoone/completionist/releases' }`. Projects with no live site: `{ label: 'no live site' }`. Studio0 repo: `{ label: 'Repo ↗', href: 'https://github.com/notnotnotnoone/studio0' }` (the owner is making it public).

- [ ] **Step 1:** `git init`, then scaffold Vite React TS with Tailwind v4 and Vitest + @testing-library/react + jsdom. Add a `.gitignore` covering `node_modules`, `dist`, `.env*`, `.vercel`.
- [ ] **Step 2:** Write the tests. `projects.test.ts`: FLAGSHIPS ids are in the order `['flexrouter','studio0','completionist']`; ARCHIVE ids are exactly the six from the Global Constraints; ARCHIVE is sorted by `shipped` descending; every `href` starts with `https://`; no project field contains "Daniel". `TopBar.test.tsx`: it renders `notnotnotnoone` and the exact headline, plus GitHub (`https://github.com/notnotnotnoone`) and Contact links. Run and expect FAIL.
- [ ] **Step 3:** Implement `projects.ts`, `TopBar`, `Footer` (About placeholder with two sentences marked `TODO(owner)`, a "building this week" dot, contact, and a `Replay boot` button that takes `onReplay: () => void`) and `frame.css`: warm off-white paper (`--paper: #F6F3EC`-ish, builder's tune), hairline rules, mono labels.
- [ ] **Step 4:** Run `npx vitest run` and expect PASS. Run `npm run build` and expect it to be clean.
- [ ] **Step 5:** Commit.

---

### Task 2: Deck state and layout

**Files:**
- Create: `src/deck/deckState.ts`, `src/deck/Deck.tsx`, `src/deck/deck.css`
- Test: `src/deck/deckState.test.ts`, `src/deck/Deck.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  type DeckState = { phase: 'boot' | 'open'; open: 0 | 1 | 2 }
  type DeckAction = { type: 'BOOT_DONE' } | { type: 'OPEN'; index: 0|1|2 } | { type: 'NEXT' } | { type: 'PREV' } | { type: 'REPLAY' }
  export function deckReducer(s: DeckState, a: DeckAction): DeckState
  export function columnWidths(s: DeckState): [number, number, number]   // percents
  export const INITIAL: DeckState = { phase: 'boot', open: 1 }
  ```
  `Deck` props: `{ state: DeckState; dispatch: (a: DeckAction) => void; renderPanel: (i: 0|1|2, isOpen: boolean) => ReactNode }`

- [ ] **Step 1:** Tests: `columnWidths(INITIAL)` returns `[33.333,33.333,33.333]`. After `BOOT_DONE`, `open: 1` gives `[10,80,10]`. `OPEN 2` during boot gives `{phase:'open', open:2}`, because a click during the opening wins. `NEXT` from 2 stays at 2 and `PREV` from 0 stays at 0 (no wrap-around). `REPLAY` gives `{phase:'boot', open:1}`. `Deck.test.tsx`: clicking a closed column dispatches `OPEN` with its index, and every column renders with `style.flexBasis` equal to its width. Run and expect FAIL.
- [ ] **Step 2:** Implement. Width changes use CSS `flex-basis` transitions (builder picks the easing). Strips have `min-width: 64px`. The deck is `90vh`.
- [ ] **Step 3:** Run tests and expect PASS. Commit.

---

### Task 3: Opening controller

**Files:**
- Create: `src/deck/boot.ts`, `src/deck/useBoot.ts`
- Test: `src/deck/boot.test.ts`

**Interfaces:**
- Consumes: `DeckAction` (Task 2)
- Produces:
  ```ts
  export const BOOT_MIN_MS = 1200, BOOT_CAP_MS = 2500
  export function shouldSkipBoot(o: { seenThisSession: boolean; reducedMotion: boolean }): boolean
  export function bootDoneAt(o: { startedAt: number; readyAt: number | null; now: number }): boolean
        // true when now - startedAt >= BOOT_MIN_MS && readyAt !== null, or when now - startedAt >= BOOT_CAP_MS
  export function useBoot(dispatch, preload: () => Promise<void>): void   // sessionStorage key 'nnn.booted'
  ```

- [ ] **Step 1:** Tests: `shouldSkipBoot` is true when either flag is true. `bootDoneAt` returns false at 800ms even when ready, true at 1200ms when ready, false at 2000ms when not ready, and true at 2500ms when not ready. **Review Focus 5:** a test renders `Deck` in `boot`, fires a `resize` event and advances timers by 2500ms, then asserts `phase === 'open'` and widths `[10,80,10]`. Run and expect FAIL.
- [ ] **Step 2:** Implement. `preload` waits on `document.fonts.ready`, the WebGL warm-up promise (stub resolves now; Task 8 wires it in) and the STUDIO/0 demo's dynamic `import()`. Footer `onReplay` clears nothing and dispatches `REPLAY`.
- [ ] **Step 3:** Run tests and expect PASS. Commit.

---

### Task 4: Panel switching inputs

**Files:**
- Create: `src/input/constants.ts`, `src/input/classify.ts`, `src/input/useDeckInput.ts`
- Test: `src/input/classify.test.ts`, `src/input/useDeckInput.test.tsx`

**Interfaces:**
- Consumes: `DeckAction` (Task 2)
- Produces:
  ```ts
  // constants.ts (all tunable)
  export const FLING_PX_PER_MS = 1.2, STOP_PX_PER_MS = 0.15, STOP_WINDOW_MS = 120, DWELL_MS = 1000, WHEEL_BREAK = 220
  type Sample = { x: number; y: number; t: number }
  type Entry = 'fling' | 'drift' | 'pass'
  export function classifyEntry(samples: Sample[], strip: DOMRectLike, inside: boolean): Entry
     // 'fling': peak speed ≥ FLING_PX_PER_MS within the last 200ms AND the pointer is inside the strip AND speed over the last STOP_WINDOW_MS ≤ STOP_PX_PER_MS
     // 'pass': the pointer left the strip or the window before stopping
     // 'drift': inside the strip and the peak speed never reached the fling threshold
  export function wheelPush(acc: number, deltaX: number): { acc: number; broke: boolean }   // broke when |acc| ≥ WHEEL_BREAK
  export type StripFeel = { strip: 0|2|null; mode: 'idle'|'bog'|'splash'; progress: number /* 0..1 */; x: number; y: number }
  export function useDeckInput(state: DeckState, dispatch): StripFeel     // feeds the WebGL layer
  ```
- Scroll ownership: any event whose target is inside an element with `[data-scroll-owner]` is ignored for switching (the roadmap, Task 14).

- [ ] **Step 1:** `classify.test.ts`: a fast sweep (2px/ms) that ends stopped inside returns `fling`. The same sweep that exits the strip's far edge returns `pass`. A 0.3px/ms entry returns `drift`. `wheelPush` accumulates and reports `broke` at 220. `useDeckInput.test.tsx`: `ArrowRight` dispatches `NEXT`. **Review Focus 1:** `ArrowRight` and `Tab` while an `<input>` is focused dispatch nothing. A drift held for 1000ms (fake timers) dispatches `OPEN`, and leaving at 900ms dispatches nothing. A `wheel` with `deltaX` inside a `[data-scroll-owner]` element dispatches nothing. Run and expect FAIL.
- [ ] **Step 2:** Implement. Pointer samples are a ring buffer of the last 250ms. `mouseleave` of the window gives `pass`. Bog `progress = dwellElapsed / DWELL_MS`.
- [ ] **Step 3:** Run tests and expect PASS. Commit.

---

### Task 5: Shared FlagshipPanel and themes

**Files:**
- Create: `src/panel/FlagshipPanel.tsx`, `src/panel/panel.css`, `src/panel/themes.ts`, `src/panel/Strip.tsx`, `src/panel/LinkButton.tsx`
- Test: `src/panel/FlagshipPanel.test.tsx`

**Interfaces:**
- Consumes: `Project`, `LinkSlot` (Task 1)
- Produces:
  ```ts
  type Theme = { id: 'flexrouter'|'studio0'|'completionist'; vars: Record<`--${string}`, string>; fontsHref?: string }
  export const THEMES: Record<Theme['id'], Theme>
  // FlagshipPanel props
  { project: Project; theme: Theme; index: 0|1|2; isOpen: boolean; hook: string; pitch: string;
    spec: Array<[string,string]>; stage: ReactNode; extra?: ReactNode /* Completionist roadmap only */ }
  ```
  The CSS variables are at least `--bg --fg --muted --accent --accent-2 --font-display --font-mono --radius --border --surface`. Theme directions follow §6.5. The STUDIO/0 grid is toned down so text reads clearly.

- [ ] **Step 1:** Tests: rendering all three flagships, each panel's header contains the two `LinkButton`s as the last two children of the same `.panel-header` element (the same structure on every panel means the same position). A `LinkSlot` without `href` renders a non-link element with `aria-disabled="true"`. Completionist's primary reads `Download ↗`. A closed panel renders only `Strip` (index `01/03`, sideways name, five-stop rail) and hides the body from tab order. Run and expect FAIL.
- [ ] **Step 2:** Implement with layout per §6.5 (spine about 56px, pitch column about 38%, stage about 62%, footer hairline with `← / →` hint). Use placeholder stages until Tasks 11–13.
- [ ] **Step 3:** Run tests and expect PASS. Check by eye in `npm run dev`: switching panels never moves the Live/Repo buttons. Commit.

---

### Task 6: Archive cards and logos

**Files:**
- Create: `src/archive/Archive.tsx`, `src/archive/archive.css`, `src/logos/*.tsx` (9 components, one per `ProjectId`), `src/logos/index.ts`
- Test: `src/archive/Archive.test.tsx`

**Interfaces:**
- Consumes: `ARCHIVE`, `Project` (Task 1)
- Produces: `export const LOGOS: Record<ProjectId, (p: { size?: number }) => JSX.Element>`

- [ ] **Step 1:** Tests: Archive renders 6 cards in ARCHIVE order. Each card has its logo (`role="img"` with `aria-label` = project name), its line, its `shipped` formatted as `MMM YYYY`, and two link slots. Every ProjectId has a logo. Run and expect FAIL.
- [ ] **Step 2:** Implement the cards (the hover lights the five-stop rail, the only effect). Draw 9 SVG logos, each in its project's own style. Build on the existing marks: flexrouter's branching node, Completionist's interstate shield "C", STUDIO/0's folder or `S/0` keycap. Read each repo's README and assets for the existing marks.
- [ ] **Step 3:** Run tests and expect PASS. Commit.

---

### Task 7: Phone layout

**Files:**
- Modify: `src/deck/Deck.tsx`, `src/deck/deck.css`, `src/input/useDeckInput.ts`
- Test: `src/deck/Deck.mobile.test.tsx`

- [ ] **Step 1:** Tests (with `matchMedia('(max-width: 767px)')` mocked true): panels render stacked. Tapping one dispatches `OPEN`. A horizontal touch swipe of more than 60px dispatches `NEXT`/`PREV`. Fling/bog logic is off. Run and expect FAIL.
- [ ] **Step 2:** Implement. The opening on phones is three stacked bands becoming one, with the same skip rules. Edges use a simple wipe.
- [ ] **Step 3:** Run tests and expect PASS. Check at 375×812 in the browser. Commit.

---

### Task 8: WebGL texture layer (breathing strips)

**Files:**
- Create: `src/gl/Layer.tsx`, `src/gl/gl.ts`, `src/gl/shaders/strips.frag.glsl`, `src/gl/shaders/quad.vert.glsl`, `src/gl/uniforms.ts`
- Test: `src/gl/uniforms.test.ts`, `src/gl/Layer.test.tsx`

**Interfaces:**
- Consumes: `columnWidths` (Task 2), `StripFeel` (Task 4), `Project.palette` (Task 1)
- Produces:
  ```ts
  export function stripRects(widthsPct: [number,number,number], viewport: {w:number;h:number}): Array<[x:number,y:number,w:number,h:number]>
  export function paletteUniform(p: Project['palette']): Float32Array    // 15 floats, linear RGB
  export function warmUp(): Promise<void>                                // compiles programs; resolves immediately when GL is unavailable
  <Layer widths={...} feel={StripFeel} paused={boolean} reducedMotion={boolean} />
  ```
  Textures by region: 0 is the digits matrix, 1 is Bayer 8×8 dither, 2 is contour lines (§6.4). Breathing is a slow `time` uniform. `paused` (tab hidden) stops the RAF loop. `reducedMotion` renders once.

- [ ] **Step 1:** Tests: `stripRects([10,80,10], {w:1000,h:900})` gives x positions 0, 100 and 900 (respecting the 64px minimum at small widths). `paletteUniform` returns length 15 with values in 0..1. **Review Focus 2:** `Layer.test.tsx` mocks `getContext('webgl2')` to return null; it renders without throwing, and every strip gets a CSS `linear-gradient` background built from its palette. A `webglcontextlost` event switches to the same fallback. Run and expect FAIL.
- [ ] **Step 2:** Implement one full-screen canvas behind the deck (`pointer-events: none`), wired to `warmUp()` in Task 3's preload. Add `visibilitychange` to set `paused`.
- [ ] **Step 3:** Run tests and expect PASS. Check by eye: names readable, breathing slow, and the Performance panel shows a steady 60fps and no work while the tab is hidden. Commit.

---

### Task 9: Bog and splash warps

**Files:**
- Modify: `src/gl/shaders/strips.frag.glsl`, `src/gl/Layer.tsx`, `src/gl/uniforms.ts`

**Interfaces:**
- Consumes: `StripFeel` (Task 4)
- Produces: uniforms `u_feelStrip`, `u_feelMode` (0 idle, 1 bog, 2 splash), `u_feelProgress`, `u_feelPos`, `u_splashT`

- [ ] **Step 1:** Test in `uniforms.test.ts`: `feelUniforms({strip:2,mode:'bog',progress:0.5,x:950,y:400}, viewport)` returns the matching numeric values with position normalized to 0..1. Run and expect FAIL.
- [ ] **Step 2:** Implement. The bog is a texture warp (curl noise plus a sink around the cursor), scaled by `progress`. The splash is a one-shot radial burst over about 500ms. The texture is the fluid; there's no fluid simulation.
- [ ] **Step 3:** Run tests and expect PASS. Tune the Task 4 constants by feel in the browser. Commit.

---

### Task 10: Swirly immiscible edge (last of the effects)

**Files:**
- Modify: `src/gl/shaders/strips.frag.glsl`, `src/gl/Layer.tsx`

- [ ] **Step 1:** Implement the edge as a warped boundary mask between neighboring regions. Every pixel is fully one region's texture and color, with **no blending** (step, not mix), animated only during width transitions and while touched. It falls back to the plain slide when reduced motion is on or GL is unavailable.
- [ ] **Step 2:** Check by eye: no muddy colors at the edges, 60fps during transitions, and zero GPU work after it settles. If it reads as a tech demo rather than calm, tone it down before committing. Commit.

---

### Task 11: STUDIO/0 demo, live note sorting

**Files:**
- Create: `api/sort.ts`, `api/rateLimit.ts`
- Create: `src/demos/studio0/` (ported from `C:\projects\products\studio0\src\pill\` and `src\folders\`, trimmed), with `src/demos/studio0/localSort.ts` and `src/demos/studio0/sortClient.ts`
- Test: `api/sort.test.ts`, `src/demos/studio0/localSort.test.ts`, `src/demos/studio0/Studio0Demo.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  // api/sort.ts — POST { phrase: string, subjects: string[] } → { folder: string, via: 'jev' } | 429 | 502
  //   Port the 'decide' action only from studio0/api/brain.js (model '~typesafe/jev-latest'); drop 'tidy'.
  // api/rateLimit.ts
  export function allow(key: string, now: number, store: Map<string, number[]>): boolean   // 8 sorts per key per 10 min
  // src
  export function localSort(phrase: string, folders: string[]): string                     // keyword map; never throws; defaults to folders[0]
  export async function sortNote(phrase: string, folders: string[]): Promise<{ folder: string; via: 'jev' | 'local' }>
       // 1500ms timeout; any error, timeout, 429 or 502 → localSort
  export const EXAMPLES = ['finish the lab report', 'chapter 4 vocab', /* 2 more that sort cleanly with Jev */]
  ```

- [ ] **Step 1:** Tests: `allow` permits 8 calls and blocks the 9th within 10 minutes. `api/sort` without `OPENROUTER_API_KEY` returns 502 and never echoes env. `localSort('chapter 4 vocab', ['MATH','ENGLISH','SCIENCE'])` returns `'ENGLISH'`. **Review Focus 3:** `sortNote` with fetch mocked to (a) reject, (b) resolve after 2000ms, and (c) return 429 resolves `via: 'local'` each time, and the rendered demo shows no error text. **Review Focus 4:** with `SpeechRecognition` and `webkitSpeechRecognition` undefined, the mic button isn't rendered. Run and expect FAIL.
- [ ] **Step 2:** Implement and port: the folders, the crew cursors carrying the card, a typed input, the example chips and the mic (Web Speech API, only when available). Copy the grid at reduced opacity.
- [ ] **Step 3:** Run tests and expect PASS. Using `vercel dev` with a real key, check that the example notes sort into the right folders. Commit.

---

### Task 12: flexrouter demo, break a provider

**Files:**
- Create: `src/demos/flexrouter/replay.ts`, `src/demos/flexrouter/FlexrouterDemo.tsx`, `src/demos/flexrouter/demo.css`
- Test: `src/demos/flexrouter/replay.test.ts`

**Interfaces:**
- Consumes: `Recording` (Task 0)
- Produces:
  ```ts
  export function createReplay(rec: Recording): {
    tick(dtMs: number): Recording['events']   // events due in this step, looping at the end
    kill(provider: string): void; revive(provider: string): void
    failovers(): number
  }
  // While a provider is killed, its due 'ok' events are emitted as a 'fail' followed by a 'rerouted' event
  // onto the next live provider, using latencies drawn from that provider's real recorded events.
  ```

- [ ] **Step 1:** Tests: replaying the recording in order emits all events and loops. After `kill(p)`, no emitted event has outcome `'ok'` for `p`, and every one of `p`'s would-be events yields a `rerouted` event with `from === p`. `failovers()` counts reroutes. `revive` restores normal behavior. Run and expect FAIL.
- [ ] **Step 2:** Implement the UI, copying the look of `C:\projects\ai\flexrouter\showcase` (segmented LED bars, provider rows with KILL toggles, failover counter, coral fail ticks) and rebuilding it in plain React. The panel copy may say the traffic is real recorded traffic.
- [ ] **Step 3:** Run tests and expect PASS. Commit.

---

### Task 13: Completionist demo, word picker

**Files:**
- Create: `scripts/build-wordlist.py` (reads the engine's data once and writes the trimmed list)
- Create: `src/demos/completionist/words.json`, `src/demos/completionist/rank.ts`, `src/demos/completionist/CompletionistDemo.tsx`, `src/demos/completionist/glass.css`
- Test: `src/demos/completionist/rank.test.ts`, `src/demos/completionist/CompletionistDemo.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export function suggest(prefix: string, prevWords: string[], data: WordData, limit = 5): string[]
  // Port the ranking from C:\projects\Experiments\completionist\engine\src\completionist_engine\ (engine.py, counts.py, ngrams.py, fuzzy.py):
  // English frequency plus bigram context from the previous word. Leave out learning/personal/phrases (AI).
  type WordData = { freq: Record<string, number>; bigram: Record<string, Record<string, number>> }  // trimmed to ≤ 300 KB
  ```

- [ ] **Step 1:** Tests: `suggest('th', [], data)[0] === 'the'`; with no matches it returns `[]` and never throws; bigram context changes the order (pick a pair from the data where the previous word flips the top suggestion, and assert that). Demo test: typing `th` shows the glass list; `Tab` replaces the partial word with the top suggestion; `Enter` never accepts (matching the real app's "Enter stays Enter"). Run and expect FAIL.
- [ ] **Step 2:** Write and run `build-wordlist.py`, then implement `rank.ts` and the glass list, giving the `Tab` badge proper room (references: `completionist/tip/glass-spike`, `tip/renderer`, `docs/glass-material-parity.md`).
- [ ] **Step 3:** Run tests and expect PASS. Commit.

---

### Task 14: Completionist roadmap strip

**Files:**
- Create: `scripts/copy-roadmap.mjs` (run by hand; reads `C:\projects\Experiments\completionist\docs\roadmap` and writes `src/demos/completionist/roadmap.json`)
- Create: `src/demos/completionist/Roadmap.tsx`, `src/demos/completionist/roadmap.css`, `src/demos/completionist/roadmapScroll.ts`
- Test: `src/demos/completionist/roadmapScroll.test.ts`

**Interfaces:**
- Consumes: `[data-scroll-owner]` convention (Task 4)
- Produces:
  ```ts
  export function consumeWheel(pos: number, max: number, deltaX: number, deltaY: number): { pos: number; consumed: boolean }
  // Uses deltaY + deltaX. consumed=false only when already at an end and pushing further, so the page scrolls on.
  ```

- [ ] **Step 1:** Tests: in the middle, a wheel moves `pos` and is consumed. At `max`, pushing forward isn't consumed and `pos` stays the same. At 0, pushing back isn't consumed. Run and expect FAIL.
- [ ] **Step 2:** Write the copy script, run it, and rebuild the release atlas (exit signs, rivets, roadwork) as a horizontal strip with the `data-scroll-owner` root. Dragging pans it, and touch-drag pans it on phones. Pass it as `extra` to Completionist's `FlagshipPanel`.
- [ ] **Step 3:** Run tests and expect PASS. Check in the browser that scrolling over the road never switches panels. Commit.

---

### Task 15: Ship

**Files:**
- Modify: `index.html` (title `notnotnotnoone`, description = headline, OG image), `vercel.json`

- [ ] **Step 1:** Run `npx vitest run` and `npm run build` and expect both clean. Grep `dist/` for `OPENROUTER` and for any `sk-` string and expect no hits.
- [ ] **Step 2:** Do a full pass in the browser at 1440×900, 1366×768 and 375×812:
  - opening and skip-on-return
  - every input in the §6.3 table
  - all three demos
  - the archive links open correctly
  - reduced motion
  - tab hidden means no CPU
- [ ] **Step 3:** The owner links the Vercel project and sets `OPENROUTER_API_KEY` plus an OpenRouter spending cap. Then `vercel --prod`. Confirm the production URL loads without Vercel authentication.
- [ ] **Step 4:** Commit and tag `v1`.
