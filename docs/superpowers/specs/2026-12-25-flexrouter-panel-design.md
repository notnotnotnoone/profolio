# flexrouter panel: sidebar and demo as one picture

Status: approved by the developer on 2026-12-25 from a working mockup, with one addition: "a tiny bit more detail" (see Sidebar).

## Why

The rest of the site is spectacular and the demos were not. The old "Break a provider" stage looked like a
monitoring dashboard. The new panel makes one point a non-technical hackathon judge gets in seconds:
free AI tiers cut you off, and flexrouter keeps the AI in your app working for $0.

## Goals

- One continuous WebGL picture made of glowing digits, spanning the sidebar and the stage.
- Three beats, one idea each. Little text. The visitor triggers the fix.
- Match the approved mockup's look and motion closely. It is the source of truth for visuals.

## Non-goals and anti-goals

- No changes to the other three panels, the deck, opening, archive or finale. Each other demo gets its own
  style and formula later, so do not build a shared "demo framework" from this.
- No new traffic recording, no network calls, no API keys.
- No physics toys, particles, camera moves or cursor-chasing. It moves once, then drifts.
- No claim that a provider can be swapped in the middle of an answer: flexrouter switches before an answer starts.
- Not confusing: no captions that keep changing while the picture is moving.

## Approaches considered

1. **The panel's own digit texture becomes the demo (picked).** Original, tied to the project's identity.
2. Self-playing cinematic scenes. Watched rather than used, and the opening already does this.
3. Polished recreations of the product's interface. Clear but unsurprising, and close to what existed.

## The three beats

| Beat | Headline | Line under it | Picture | Moves on |
|---|---|---|---|---|
| 0 | Your app runs on free AI. | One provider answers every request. | groq's green strand swells into a river | by itself after 3 s |
| 1 | Then it cuts you off. | 429 means “too many requests”. The AI in your app stops working. | a red front sweeps right to left; a giant 429 made of 429s; groq's strand goes red and its name is struck through | waits for **Add flexrouter** |
| 2 | flexrouter keeps backups ready. | When one goes down, another answers. You still pay $0. | four strands pour from four names and build a giant $0; every few seconds one provider fails (red, struck through), its share closes and the others fill in, then it returns | **Replay** goes to beat 0 |

In beat 2 providers fail in the order mistral, googleai, llm7. The order is staged for clarity.
Copy must not say the sequence is recorded. Digits are response times from `recording.json`; llm7 has no
successful answers there, so its digits are drawn from the pooled values.

## Sidebar

Top to bottom:

1. Hook (unchanged): "One local endpoint for every free-tier LLM API."
2. "It runs on your machine and works with anything built for OpenAI. Daily spend caps keep the bill at zero."
3. The four provider names in their colours, each the source of its strand. Under each name, small and quiet,
   its free limit (the added detail), taken from the existing `FREE_TIER_SERVICES` data:
   - googleai: 20 Gemini requests a day
   - groq: about 1,000 requests a day
   - llm7: free models only
   - mistral: about 1 request a second
4. `pip install flexrouter`, then "Python 3.11+. Also works with Cerebras, OpenRouter, NVIDIA NIM, Ollama, SambaNova and SiliconFlow."

Gone: the ten provider boxes, the spec table and the pitch texture, for this panel only.
The limits must stay legible and never collide with a strand. Strands leave from the name's own line.

## Behaviour

- **Real shell stays:** panel header, logo, Live/Repo links, spine, footer, theme fonts, open/close animation.
- **Pausing:** no drawing or beat timers while the panel is closed, off screen, or the tab is hidden. While
  `deckMotion.busy` one still frame is enough, as `PitchTexture` does. Start at beat 0 when first really visible,
  not behind the opening.
- **No WebGL2, shader failure or lost context:** the text, names and button still tell all three beats, with a
  plain large "429" / "$0" in place of the canvas. Never a blank stage.
- **Reduced motion:** the site deliberately ignores the OS setting. Keep that convention.
- **Accessibility:** canvas `aria-hidden`; headline and line in one polite live region; real buttons with visible
  focus; a failed provider is announced by text for screen readers, not only by colour, without chattering every
  few seconds in the live region.
- **Phones** (the site's existing breakpoint): sidebar content first, names in two columns, no strands, picture below.
- **Cleanup:** unmounting frees the WebGL context, observers, timers and animation frame. Watch the total number
  of live WebGL contexts.
- **Performance:** 60 fps on a normal laptop. Device pixel ratio capped at 2. No React state per frame.

## Left to the builder

File layout, how one canvas spans both columns inside `FlagshipPanel`, and test structure. Prefer the smallest
change to `FlagshipPanel` that lets one panel own its whole body; other panels must render exactly as before.
Move shaders to `.glsl` files like the rest of the repo. Delete code, CSS, tests and data left unused by this change.
