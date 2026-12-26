# TokenShare: the fifth flagship

Status: approved by the developer on 2026-12-25 from a working mockup.
Source of truth for look, motion and behaviour: `2026-12-25-tokenshare-panel-mockup.html` (same folder, open it in a browser).

## Why

Tons of AI quota is wiped at every weekly reset. TokenShare lets friends use what you don't. The panel shows exactly
that, with no metaphor: five people's plans, 52 weeks each, how much was deleted, and what changes when they share.

## Part 1: a fifth panel in the deck

Order: flexrouter, STUDIO/0, **TokenShare**, Completionist, lynxhorizon. STUDIO/0 stays the panel that opens by default.

- **Project:** id `tokenshare`, name `TokenShare`, shipped `2026-12`, primary `Download ↗` →
  `https://github.com/notnotnotnoone/tokenshare/releases/latest`, repo `tokenshare`.
  Palette starting point: `['#17161a', '#ff7a1a', '#9d74ff', '#8fd925', '#3fa9ff']`. Reorder it if the logo, keycap or strip needs that.
- **Deck:** `PANEL_COUNT` 5. Open panel about 72%, closed strips about 7%. Derive widths and counts from one place: today
  4, 76, 8, `/04` and `/4` are repeated in `deck/`, `gl/seams`, `intro/`, `world/` (flight, art, faces, shaders) and tests.
  Panel bodies get narrower: check every panel at 1366×768, 1440×900 and 1920×1080, and phones at 375×812.
- **Opening:** the handle splits into five words, **not / not / not / no / one**, one per flagship, each cut from its own
  strip texture. The opening, parade, stack, fan and deal must work with five sheets and land on the five real columns as cleanly
  as today with four. The handle still reads `notnotnotnoone`. Check whether the finale wall and footer should follow the
  same split; keep them as they are if they read well.
- **World:** flood colour pink `#ff5fa2` with ink `#17161a`, so it stands apart from its neighbours (sky blue, amber).
- **Strip texture:** a new pattern kind, "acrylic sheets": on a pale studio ground, weeks as rounded translucent bands, each
  filled part-way with the five people's colours, the rest clear. Slow drift like the other strips. The strip's
  label must stay readable. No other project's strip may change.
- **Logo:** in `src/logos/`, on the shared 48×48 frame, as plain and geometric as the others. Idea: upright rounded sheets with
  orange filling the bottom of each and a friend's colour taking the space above. It must read at 16–40 px on its keycap,
  on the panel and on the strip.
- **Theme:** Geist, ground `#e9e8ea`, ink `#17161a`, orange accent. Header, buttons, spine and footer must suit the pale panel.

## Part 2: the panel body

Uses the existing `BODIES` / `body` hook, as flexrouter and lynxhorizon do. Port the mockup into typed modules in
`src/demos/tokenshare/` (data, scene maths, renderer, shader files, component), written properly, not pasted in.

- **Squad view:** five solid-coloured rows, one per person. The deleted part is a faint outline. Big number: weeks deleted.
- **Zoom:** clicking a row or a person's tile flies into that plan. The others sink into the floor, the row grows, and solid colour
  turns to glass. "All five plans" button and Esc go back.
- **One plan:** each friend's tile is a range input that sets how much of that plan they may use per week. The year and the number follow
  live. Pointing at a week lifts it and shows who used what. Three pins (Launch week, Vacation, Exams) on your own plan.
- **Share / Stop sharing** acts on whatever is in view.
- **Autoplay once:** wasted year, then sharing after about 3.6 s, then zoom into your plan at about 8.5 s. Any interaction cancels it.
  It starts when the panel is first really visible, not behind the opening.
- **Copy:** as in the mockup. Hook for the poster and page metadata: "Friends use the AI quota you'd waste."
  Always keep "Example year": the numbers are invented. Weeks shown must add up.
- **Pinch / ctrl + wheel** zooms both ways; it is untested in the mockup. It must not fight the deck's own input, and a plain
  wheel, swipe or arrow key must keep doing what it does today, except arrow keys while a range input has focus.

## Behaviour (same bar as the other panels)

- Nothing draws and no timers run while closed, off screen or in a hidden tab. While `deckMotion.busy`, at most one still frame.
- When nothing moves, stop drawing once the smoothing samples are in.
- About 60 fps at 1440×900 with a device pixel ratio of 1.25, including mid-zoom. Lower the resolution while moving if a machine can't keep up.
- No WebGL2, shader failure or lost context: the number, tiles, sharing and limits still work, with a plain HTML version of the rows. Never a blank stage.
- Release every GL resource on unmount. Opening and closing ten times must not leak contexts.
- No new dependencies and no network calls beyond the site's existing Google Fonts pattern.
- Everything works by keyboard, with visible focus, labelled controls and a text summary of the picture for screen readers.
  Text contrast at least 4.5:1 (3:1 for large text), including tile text across the coloured and grey parts of a limit.

## Non-goals

- No changes to the flexrouter, STUDIO/0, Completionist or lynxhorizon demos beyond what narrower panels need.
- Nothing about any provider's terms of service.

## Done when

- `npm test`, `npx tsc --noEmit` and `npm run build` pass. Tests that hard-code four are updated to the new truth, not weakened.
- New tests cover: the example data adding up, limits never exceeding a plan, share on and off, zoom in and out, autoplay cancelling, the fallback.
- Screenshots looked at: the opening at several scroll points, all five strips, every panel open, both TokenShare views shared and
  unshared, a mid-zoom frame, phone, and the no-WebGL fallback.
