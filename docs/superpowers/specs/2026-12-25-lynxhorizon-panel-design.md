# lynxhorizon panel: a clay lynx and three giants

Status: approved by the developer on 2026-12-25 from a working mockup.
Source of truth for look, motion and copy: `2026-12-25-lynxhorizon-clay-mockup.html` (same folder, open it in a browser).

## Why

The old session replay was the weakest demo on the site. The new panel leads with the benchmark, and makes one point:
a tiny model guesses about as well as AI that burns thousands of times more compute.
lynxhorizon is the **model**. Lynxpace is the **app** that runs it. Copy must never blur the two.

## Goals

- One matte blue clay world, rendered live, filling the whole panel body (sidebar and stage).
- Four tabs that reshape the same clay. Visitor-driven, except one automatic move at the start.

## Non-goals

- No changes to the other three panels, the deck, opening, archive or finale. No shared demo framework.
- No physics toys, no network calls, no new dependencies.
- No Renaissance, engraved or paper look anywhere in this panel.

## The four tabs

| Tab | Picture | Text |
|---|---|---|
| Meet the model | the lynx up close; it blinks and turns its head to the cursor | as in the mockup |
| What a guess costs | camera pulls back, three lumps inflate; volume = estimated compute per guess: lynxhorizon lite 1×, DeepSeek 1,359×, Sonnet 5.5 4,274×, Kimi K3.1 Pro 28,930× | as in the mockup |
| How far off it is | the same clay becomes four columns; height from zero = median miss on the 100-row test: 23.0, 27.1, 22.7, 27.3 s; the lynx sits on its own | as in the mockup |
| Lynxpace | the lynx rides a progress bar while a countdown runs; tests fail, +24s, it slides back, then finishes; loops | as in the mockup |

It opens on the first tab and moves to the second by itself after 4.5 s, once, unless the visitor has interacted.
Dragging turns the scene; the light follows the cursor slightly.

Honesty rules: volumes and heights stay to scale (the lynx's volume equals one unit). Never say lite wins: Sonnet is
slightly better on this test, so lite "keeps up". Compute is labelled as estimated. The countdown is labelled an example.

## Fix while building (known mockup flaws)

1. A faint swirl in the shadow just behind the lynx in the close-up. The shadow must be smooth.
2. On phones "lynxhorizon" and "Kimi K3.1 Pro" are slightly wider than their columns. Every label must fit.
3. On phones the flat sidebar blue and the picture's blue meet at a visible line. Blend them.
4. Hold about 60 fps in all four tabs, including the moving close-up, at 1440×900 with a device pixel ratio of 1.25.

## Theme

The panel turns cobalt: Instrument Sans, white text, orange `#ff6a3d` accent. Update the `lynxhorizon` theme and its rules
in `panel.css`, and drop fonts nothing else uses. The closed strip must match the new look: recolour lynxhorizon's
palette and its strip texture where they are defined, without changing how any other project's strip looks. The logo keeps its
shape. Text must reach 4.5:1 contrast (3:1 for large text), including white labels on lit clay.

## Behaviour

- **Real shell stays:** header, logo, existing link labels (Weights, Repo), spine, footer, open/close animation. Use the existing
  `BODIES` / `body` hook that flexrouter's panel uses.
- **Pausing:** nothing draws and no timers run while closed, off screen, or in a hidden tab. While `deckMotion.busy`, one still
  frame. Start on the first tab when first really visible, not behind the opening.
- **Idle cost:** when nothing moves, stop drawing after the smoothing frames finish, as the mockup does.
- **No WebGL2, shader failure or lost context:** tabs and text still work, with a plain HTML version of each comparison
  and the countdown. Never a blank stage.
- **Reduced motion:** the site deliberately ignores the OS setting. Keep that convention.
- **Accessibility:** canvas `aria-hidden`; real buttons with visible focus and `aria-pressed`; the text in a polite live region; the
  numbers also available as text to screen readers; the ticking countdown must not chatter.
- **Phones** (existing breakpoint): sidebar content first, picture below. Vertical page scrolling must keep working over the picture.
- **Cleanup:** unmounting frees the WebGL context, textures, observers, listeners and animation frame.
- No React state per frame.

## Remove

The old demo: session replay, benchmark gallery and charts, live ETA, Lynxpace note, their CSS, data and tests, once unused.
`session.json` must go: it shows an agent searching a `.env` file. Keep any link or constant still needed. The four small
charts are replaced by the technical report link.

## Left to the builder

File layout and tests. Shaders go in `.glsl` files like the rest of the repo. Unit-test the pure parts: scale maths, the countdown
timeline, tab state and the fallback.
