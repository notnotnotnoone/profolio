import { useEffect, type RefObject } from 'react'
import { suiteMotion } from '../deck/motion'
import { isPhone } from '../deck/usePhone'

export type Stage = {
  frame: (dt: number) => void
  /** False while its picture is still being made. */
  drawn?: () => boolean
  dispose: () => void
}

/** Builds a stage as its panel opens, and only lets it run while someone can see it. */
export function useStage(ref: RefObject<HTMLElement>, make: (box: HTMLElement) => Stage) {
  useEffect(() => {
    const box = ref.current!
    let stage: Stage | null = null
    let raf = 0
    let last = 0
    let onScreen = typeof IntersectionObserver !== 'function'

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      // While the columns are being thrown the stage holds still: one picture under the cover is enough.
      const busy = suiteMotion.busy
      if (busy && stage && (stage.drawn?.() ?? true)) return
      stage ??= make(box)
      stage.frame(busy ? 0 : dt)
    }
    const wake = () => {
      cancelAnimationFrame(raf)
      last = 0
      if (onScreen && !document.hidden) raf = requestAnimationFrame(tick)
    }
    const seen =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            (looks) => {
              onScreen = looks[looks.length - 1].intersectionRatio >= 0.1 // a busy page reports several at once
              wake()
            },
            { threshold: [0, 0.1] },
          )
        : null
    seen?.observe(box)
    // Half a stage tells half a story: using it brings all of it into view.
    const onClick = () => {
      const whole = (!isPhone() && box.closest('.deck')) || box
      whole.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
    }
    box.addEventListener('click', onClick)
    document.addEventListener('visibilitychange', wake)
    wake()

    return () => {
      cancelAnimationFrame(raf)
      seen?.disconnect()
      box.removeEventListener('click', onClick)
      document.removeEventListener('visibilitychange', wake)
      stage?.dispose()
    }
  }, [ref, make])
}
