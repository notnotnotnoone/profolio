// Shared animation-frame subscriber for STUDIO/0 Dynamic Island Voice Pill.
type FrameFn = (dt: number, t: number) => void
const fns = new Set<FrameFn>()
let raf = 0
let last = 0

function tick(now: number) {
  raf = requestAnimationFrame(tick)
  let dt = (now - last) / 1000
  last = now
  if (dt <= 0) return
  if (dt > 0.25) dt = 1 / 60
  const t = now / 1000
  dt = Math.min(dt, 0.1)
  for (const fn of [...fns]) {
    try {
      fn(dt, t)
    } catch {
      /* keep loop running */
    }
  }
  if (!fns.size) {
    cancelAnimationFrame(raf)
    raf = 0
  }
}

export function onFrame(fn: FrameFn): () => void {
  fns.add(fn)
  if (!raf) {
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }
  return () => {
    fns.delete(fn)
    if (!fns.size && raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
}
