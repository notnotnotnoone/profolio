# notnotnotnoone portfolio: design

_Date: 2026-12-13 · Status: **approved by owner 2026-12-13** (owner will make the studio0 repo public around 2026-12-14/15) · Workspace: `C:\projects\products\profolio` (empty, not yet a git repo)_

## 1. Intent and why

A personal portfolio for **notnotnotnoone** (handle only, never a legal name; the owner is 14). It goes on **hackathon applications**, not job hunting. It is two things at once:

- a **launchpad**: one click to any live site or repo, and
- a **showcase**: proof that the owner builds real things and gives each one its own look.

What a judge should come away believing in the first five seconds: **this person has taste.** The page proves it by showing three projects that look nothing alike sitting in the exact same frame. It does not say "taste" anywhere.

Headline (locked): **"Apps and tools built to keep working. AI only where it earns its place."**

## 2. Goals, non-goals, anti-goals

**Goals**
- Three flagship projects, each in its own fully themed panel, each with one playable demo taken from the real app.
- An archive of the other projects that you can scan in two seconds.
- Every Live/Repo link is one click away and always in the same place.
- Looks and feels hand-made, not like a template.

**Non-goals**
- No résumé, skill bars, separate timeline section, testimonials, blog, or visitor counters.
- Not a job-hunting site, so no "hire me" framing.
- No multi-page site. It's one page (plus the API function).

**Anti-goals (the site fails if this happens, even if it technically works)**
- It looks like a 21st.dev or AI-default template: purple glow on black, bento grid, floating dock, "let's build the future."
- Effects get in the way: a judge waits on an animation, gets lost in scrolling, or can't find a link.
- A demo shows a blank, a spinner forever, or an error.
- The laptop fan spins up or the frame rate stutters.
- It's overloaded. **Taste means holding back**: every effect has to earn its spot. If opening the site for the tenth time is annoying, cut the effect in half.

## 3. Constraints

- **Deadline:** none for planning purposes. Plan the whole vision and don't cut scope to save time. Order the build by risk and by what depends on what.
- **Stack (owner approved, approach A):** React 18 + Vite + TypeScript + Tailwind v4, the same stack as `C:\projects\products\studio0`. Hosted on **Vercel** under the notnotnotnoone account. One serverless function for the AI demo.
- **Copy, don't link:** demo code is copied into this repo and trimmed down. Never import from the other projects' folders at runtime or build time. The portfolio must not break when those apps change.
- **Secrets:** the OpenRouter key lives only in Vercel env vars, server-side. It is never in the client bundle and never logged.
- **Performance:** steady 60fps on an ordinary laptop. All animation pauses when the tab is hidden (`visibilitychange`). `prefers-reduced-motion` means no breathing, no swirl, and the opening snaps straight to the open view.
- **Privacy:** the site's identity is the handle **notnotnotnoone**. Its own text and meta tags never use a full name. The owner confirmed (2026-12-13) that their first name, "Daniel", showing as the commit author on GitHub is **fine**. No history rewriting, and no git-author changes are needed. Age is optional and goes only in About if the owner wants it.

## 4. Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| **A** | React + Vite (STUDIO/0's stack) | The STUDIO/0 sorter ports almost directly. It's a lean single page, the right fit for one big interactive screen. | **Chosen by owner** |
| B | Next.js (flexrouter showcase's stack) | flexrouter pieces port easier, but the framework is built for many-page, server-heavy sites. Porting STUDIO/0 takes more fiddling. | Rejected |
| C | Astro + React islands | Great for mostly-still pages, but nearly everything here is interactive, so its main advantage disappears and you get extra complexity. | Rejected |

Builder's call, stated to the owner: **one shared WebGL layer** draws all three strips' textures and the swirly edges, instead of a separate canvas per strip. It's lighter on the GPU, and the textures can actually meet and flow into each other at the edges.

## 5. Page structure

```
┌────────────────────────────────────────────────────────────────────────────┐
│ notnotnotnoone   Apps and tools built to keep working. AI only where…  [GH][✉]│  ← top bar, never moves
├───┬────────────────────────────────────────────────────────────────────┬───┤
│ 01│                                                                    │03 │
│ f │                    02 · STUDIO/0 (≈80%)                            │ C │  ← the deck, ≈90vh
│ l │                                                                    │ o │
│ e │                                                                    │ m │
│ x │                                                                    │ p │
├───┴────────────────────────────────────────────────────────────────────┴───┤
│ ARCHIVE ─────────── (header peeks above the fold, no bouncing arrow)        │
│ [AGORA] [STASH] [ai-sync] [Roadmap-Gen] [ytphone] [ClausBook]   newest first│
├────────────────────────────────────────────────────────────────────────────┤
│ About: two honest sentences · ● building this week: … · contact · replay boot│
└────────────────────────────────────────────────────────────────────────────┘
```

**The frame** (top bar, archive, footer) is quiet and neutral: **warm off-white paper**, hairline rules, small monospace labels, no brand color of its own. All the color comes from the projects. (Builder's call, stated to the owner. Dark was rejected because it's what every other portfolio does.)

## 6. The deck

### 6.1 Panels and order (locked)
- **Left, 01: flexrouter**
- **Middle, 02: STUDIO/0** (open by default)
- **Right, 03: Completionist** (main app plus roadmap)

When open, a panel is about 80% wide. Closed panels are thin strips of about 10% each (around 60–80px minimum so the sideways names stay readable). The deck is about 90vh tall, so the archive header peeks out at the bottom. **Panels don't scroll internally**, except for the Completionist roadmap strip (6.5).

### 6.2 Opening animation
1. The page loads as **three equal columns (33/33/33)**, with all three textures breathing.
2. After about **1.2s**, STUDIO/0 smoothly grows to 80% and the other two shrink into strips. The edges do one swirl as they move.
3. The pause is real work: preload fonts, warm up the shaders, and load the STUDIO/0 demo code. If loading finishes early, it still waits for the minimum. If it runs long, it waits only up to a hard cap (builder picks the cap, around 2.5s), then opens anyway.
4. **Clicking a column during the opening** cancels the default and opens the column that was clicked.
5. **Skip rules:** on a return visit in the same session (`sessionStorage`, e.g. back from a Live link), or with reduced motion, it starts in the open view with no animation.
6. A **"replay boot"** button in the footer plays the opening again.

### 6.3 Switching panels
| Input | Behavior |
|---|---|
| Click a strip | Opens it. Always works. |
| `←` / `→` keys | Previous / next panel. Always works. |
| **Fast fling** of the mouse that **stops inside** a strip | Splash: the texture bursts and the panel opens right away. A fling that passes through and out of the strip, or leaves the window, does nothing. |
| **Slow drift** into a strip | Bog: the texture sinks and swirls around the cursor. If the cursor stays about **1s**, the strip swallows it and the panel opens. Moving away before then undoes it. The visible sinking is the warning. (Starting values; tune by feel.) |
| Trackpad two-finger sideways swipe | Pushes against the edge with resistance. Gentle pressure sinks, a quick flick splashes through. |
| Phone swipe | Opens the next/previous panel (see 9). |

Second monitors are **explicitly out of scope** (owner's call). Don't add protection against flings toward a second screen beyond the "must stop inside the strip" rule.

Thresholds such as fling speed, the "stopped" check and the dwell time are left to the builder. Expose them as named constants so they can be tuned in the browser.

### 6.4 Strips: textures and colors
Each strip shows a **procedural texture**, colored from **that project's own palette**, plus a monospace index (`01/03`), a thin five-stop color rail, and the project name running sideways. Inspired by a set of gradient cards the owner loves. **Don't copy their palettes or names** ("Kyoto dusk" and the like). The textures are general techniques and fair to use.

| Strip | Texture | Why | Palette source |
|---|---|---|---|
| flexrouter | number grid (digits matrix) | data and telemetry tool | flexrouter UI: near-black, emerald, cyan, violet, coral |
| STUDIO/0 | pixel dither (Bayer 8×8) | echoes its own pixel grid | STUDIO/0: white, tangerine, butter yellow, sky blue, mint |
| Completionist | contour lines (topographic) | it's a road atlas | highway green, construction-cone amber, asphalt |

- **Always breathing:** slow, subtle movement that never makes the names harder to read. It pauses when the tab is hidden and stops under reduced motion.
- **The texture is the fluid.** The bog and splash are the texture warping (curl noise, ripples, a mask), not a real fluid simulation. When two panels meet, every pixel is **fully one side or the other**: no blended colors, and no muddy brown. Think ink marbling or a lava lamp.
- The swirly edge is the **riskiest piece**. Build it on top of a plain, working slide transition, so the site is always usable even if the swirl isn't done. Keep the swirl only if it feels calm and deliberate rather than like a tech demo.

### 6.5 Shared panel layout (the DNA)
All three panels use **one `FlagshipPanel` component**, themed entirely through CSS variables (`--bg`, `--fg`, `--accent`, `--font-display`, `--font-mono`, `--radius`, `--border`, etc.). Never copy the layout three times.

```
┌────┬──────────────────────────────────────────────────────────────┐
│ 01 │ [LOGO] NAME  v·date                          [LIVE ↗] [REPO ↗]│  ← Live/Repo at identical coordinates on every panel
│ ── ├───────────────────────┬──────────────────────────────────────┤
│ ▓▓ │ HOOK LINE             │                                      │
│ ▓▓ │ 2–3 plain sentences:  │           PLAYABLE STAGE             │
│ ▓▓ │ what it does + the    │           (≈62% width)               │
│ s  │ interesting twist.    │                                      │
│ p  │ stack / shipped / …   │                         [INTERACTIVE]│
│    ├───────────────────────┴──────────────────────────────────────┤
│    │ small monospace footer: theme · texture            ← / →     │
└────┴──────────────────────────────────────────────────────────────┘
```

**Missing links (builder's call):** the two link slots always appear in the same place. If a project has no live site, the first slot uses the best real alternative, labeled honestly: for Completionist that's **Download ↗** (its GitHub release), since it's a Windows desktop app. If there's truly nothing, the slot shows a dimmed, non-clickable label (e.g. "no live site"). The slot is never hidden, because hiding it would break the "same place every time" promise. The same rule applies to archive cards.

Each theme changes fonts, colors, corner radius, borders and surface style:
- **flexrouter:** near-black with a faint dot grid, sharp 2–4px corners, flat panels, a mono font with `//` labels, emerald and coral accents.
- **STUDIO/0:** sunlit white, its pastel pixel grid **turned down so the text reads clearly** (a must, since this is the first panel anyone sees), chunky frosted cards, keycap-style buttons, a dot-matrix display font.
- **Completionist:** dark asphalt, highway-green sign frames with a white inner border and corner rivets, amber accents, a highway-style sans font.

**Exception, Completionist only:** the panel adds a **roadmap strip** (a horizontal highway) in addition to the standard demo area.

### 6.6 The three demos

**02 · STUDIO/0: live note sorting (real AI)**
- The visitor **types** a note (or taps one of 3–4 example notes, e.g. "finish the lab report", "chapter 4 vocab"). A **mic button** offers voice for anyone who wants it, using the browser's mic permission.
- **Jev** (OpenRouter, `~typesafe/jev-latest`, ~100–300ms) picks the folder. The crew cursors carry the card into it, as in the real app.
- Source to port: `studio0/src/pill/` (`sorter.ts`, `brain.ts`, `director.ts`, `pill.css`, hold/replay), `studio0/src/folders/`, the grid in `studio0/src/grid.ts` / `field.ts`, and the server side in `studio0/api/brain.js` (the `decide` action only; drop `tidy`).
- **Key safety:** the key stays server-side, each visitor gets a few sorts (per IP or session, builder picks the method), and the owner sets an OpenRouter spending cap.
- **Fallback:** if Jev times out, errors, or the limit is hit, a local keyword sorter takes over quietly. The demo never shows a blank or an error.
- Note from the STUDIO/0 handoff: Jev sometimes misfiles notes. The demo only uses short typed notes, which is its strongest case. Pick example notes that sort cleanly.

**01 · flexrouter: "break a provider" (replays real logs)**
- A small provider list with live-looking request traffic, the segmented LED bars, and a **KILL** toggle on each provider. Killing one shows failures, requests rerouting to another provider, and the failover counter going up.
- The traffic **replays real data**. The existing `C:\projects\ai\flexrouter\logs-from-experiments` turned out to be empty: `events.csv` and `audit.csv` contain only headers, and all 2,157 health snapshots are "up" with zero traffic. So **the first build task is a recording run**, which the owner asked the builder to do. Run flexrouter locally with the owner's existing provider keys, send real traffic through it, deliberately take providers down partway through (bad key, blocked host or similar), and record the real failures, reroutes and failover counts. A trimmed static JSON of that recording drives the demo. No live keys in the portfolio. If the recording run proves impossible, stop and ask the owner. Never quietly switch to made-up data.
- Visual source: `C:\projects\ai\flexrouter\showcase` (Next.js). Copy the look, rebuilt in plain React and Tailwind.

**03 · Completionist: real word picker + roadmap**
- **Demo area:** a text box with the glass suggestion list (give the `Tab` badge proper room). As you type, real suggestions appear and `Tab` accepts one. This runs **entirely in the browser**: port the local ranking (English frequency plus recent-word context) from `C:\projects\Experiments\completionist\engine` into TypeScript, with a trimmed frequency list. No AI, no key. Optional grey AI phrase continuation is **left out**.
- Glass look reference: `completionist/tip/glass-spike`, `completionist/tip/renderer`, `completionist/docs/glass-material-parity.md`, and the README screenshots.
- **Roadmap strip:** the release atlas highway, based on the Roadmap-Gen output already in `completionist/docs/roadmap` (vanilla JS, `map-layout.js`, Day/Night themes). **Builder's call:** make a one-time copy of its data and layout, rebuilt in React and fitted into a horizontal strip, consistent with "copy, don't link". A small script the owner runs by hand can refresh the copied data later. The roadmap is never pulled in automatically at build time. **Scrolling over it moves along the road and never switches panels.** Dragging works too. Once the road ends, scrolling goes back to the page.

## 7. Archive

One list, **newest first**, AI and non-AI mixed with no "lesser" row. The owner doesn't only build AI things.

**AGORA · STASH · ai-sync · Roadmap-Gen · ytphone · ClausBook**

Each card has a custom logo, one plain sentence, the month and year shipped, and Live and/or Repo. Hovering lights up a thin five-stop rail in that project's colors, and that's the **only** effect in the archive. No physics.

Excluded on purpose (don't add these): nohtyp, Idea Gauntlet, CreatorOS, N, margin, WhatsApp cleaner, Gmail sync, early-archives.

Project sources: AGORA `C:\projects\ai\ai-tech-demos\agora` · STASH `C:\projects\products\stash` · ai-sync `C:\projects\tools\ai-sync` · Roadmap-Gen `C:\projects\tools\roadmap-gen` · ytphone `C:\projects\tools\youtube-downloader` · ClausBook `C:\projects\products\santa_workplace`.

## 7a. Links (from github.com/notnotnotnoone, checked 2026-12-13)

| Project | Live / alt slot | Repo | Notes |
|---|---|---|---|
| flexrouter | https://notnotnotnoone.github.io/ (scroll-story page) | github.com/notnotnotnoone/flexrouter | public |
| STUDIO/0 | https://studio0-gamma.vercel.app (responds 200) | github.com/notnotnotnoone/studio0 | **repo is PRIVATE**, see open question |
| Completionist | **Download ↗** → the GitHub Releases page (`prebuilt-2026-12-12`) | github.com/notnotnotnoone/completionist | public, Windows app |
| AGORA | none found (dimmed "no live site" for now) | github.com/notnotnotnoone/agora | public |
| STASH | none (runs locally) | github.com/notnotnotnoone/stash | public |
| ai-sync | none (CLI) | github.com/notnotnotnoone/ai-sync | public |
| Roadmap-Gen | none (CLI) | github.com/notnotnotnoone/roadmap-gen | public |
| ytphone | none (Windows TUI) | github.com/notnotnotnoone/ytphone | public |
| ClausBook | https://notnotnotnoone.github.io/santa-workplace/ | github.com/notnotnotnoone/santa-workplace | public |

## 8. Logos

**Each of the 9 projects gets its own custom SVG logo** (3 flagships plus 6 archive). Build on existing marks where they exist: flexrouter's branching node, Completionist's interstate shield "C", STUDIO/0's folder or `S/0` keycap. Each logo is drawn in its own project's style, not one shared icon style.

## 9. Phones

- The three panels stack as tall cards. Tapping one opens it full screen, and swiping moves between them.
- No fling or bog (no cursor). The swirly edge becomes a simple wipe.
- The demos work by touch. The roadmap strip pans by touch drag.
- The opening still runs (three stacked bands becoming one), under the same skip rules.

## 10. About and footer
Two honest sentences in plain language, a glowing dot with "building this week: …", contact links, and replay boot. Age goes here only if the owner chooses.

## 11. Decided by the owner (don't revisit)
Stack A · panel order flexrouter / STUDIO/0 / Completionist · headline text · typing plus mic for STUDIO/0 · real Jev with a key · textures always breathing · bog swallows on dwell · fling into the strip splashes · second monitors ignored · Completionist roadmap scrolls inside its strip and never switches panels, drag allowed · archive list as given · no separate side-quests row · no taste wording in the headline.

## 12. Builder's calls (stated to the owner, can be overruled)
Off-white frame · ~1.2s opening that does real preloading · replay boot · one shared WebGL layer · copy demo code instead of linking it · flexrouter replays real logs · Completionist word picker runs locally in the browser · newest-first archive · phone behavior in section 9 · Vercel hosting.

## 13. Left to the builder
Exact easing and timings, fling and dwell thresholds (as tunable constants), shader math, specific fonts within each theme's direction, file and component layout, the rate-limit method, how the logs are turned into JSON, the test strategy, and the build order. Order it by risk and dependencies: frame and panels with plain transitions first, swirl last.
