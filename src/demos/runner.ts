/** Time for a demo that tells a story: it only moves when the stage draws, so a story off screen waits where it was. */

/** Thrown into whatever was waiting when a story is cancelled. */
export class Gone extends Error {}

type Wait = { t: number; seconds: number; f: (t: number) => void; done: () => void; gone: (e: Gone) => void }
export type Loop = (f: (dt: number, t: number) => void) => () => void
export type Runner = ReturnType<typeof createRunner>

export function createRunner(pace = 1) {
  let run = 0
  let answerWith: (v: unknown) => void = () => {}
  const waits = new Set<Wait>()
  const loops = new Set<(dt: number) => void>()

  /** Calls f(0..1) over some seconds. */
  const tween = (seconds: number, f: (t: number) => void = () => {}): Promise<void> => {
    const p = new Promise<void>((done, gone) => waits.add({ t: 0, seconds, f, done, gone }))
    // Not every one is waited for, and being cancelled is never an error.
    p.catch(() => {})
    return p
  }

  return {
    tween,
    pause: (seconds: number) => tween(seconds),
    /** Waits for the next answer(). */
    press: <T>(): Promise<T> => {
      const id = run
      return new Promise((done) => (answerWith = (v) => id === run && done(v as T)))
    },
    answer: (v: unknown) => answerWith(v),
    /** Runs f every frame until stopped. A cancelled story leaves these running. */
    loop: ((f) => {
      let t = 0
      const go = (dt: number) => f(dt, (t += dt))
      loops.add(go)
      return () => void loops.delete(go)
    }) as Loop,
    cancel() {
      run++
      const old = [...waits]
      waits.clear()
      for (const w of old) w.gone(new Gone())
    },
    step(dt: number) {
      for (const w of [...waits]) {
        if (!waits.has(w)) continue
        w.t = Math.min(1, w.t + (dt * pace) / w.seconds)
        w.f(w.t)
        if (w.t < 1) continue
        waits.delete(w)
        w.done()
      }
      for (const go of [...loops]) go(dt)
    },
  }
}

/** Runs a story, and lets it end quietly when it is cancelled. */
export const quietly = (story: Promise<void>) =>
  void story.catch((e) => {
    if (!(e instanceof Gone)) throw e
  })
