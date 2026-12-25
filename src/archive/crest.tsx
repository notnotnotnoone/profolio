/** The wavy leading edge of a rising ground. Every part moves by transform alone: nothing repaints. */
import { clamp, spring, type Spring } from './roll'

/** One tile, 1000 wide, repeating seamlessly; -1..1 about the baseline at y = 100. */
const wave = (parts: [turns: number, size: number, phase: number][]) => {
  const pts: string[] = []
  for (let x = 0; x <= 2000; x += 10) {
    const y = parts.reduce((sum, [turns, size, ph]) => sum + size * Math.sin((x / 1000) * Math.PI * 2 * turns + ph), 0)
    pts.push(`${x} ${(100 + y * 100).toFixed(1)}`)
  }
  return `M0 200L${pts.join('L')}L2000 200Z`
}
const LONG = wave([[1, 0.42, 0], [2, 0.26, 1.3], [5, 0.05, 0.4]])
const SHORT = wave([[1, 0.2, 2.6], [3, 0.24, 0.7], [4, 0.13, 4]])
/** Deepest trough and highest peak, as a share of the crest's height. */
const REACH = 0.74

export function Crest() {
  return (
    <span className="crest" aria-hidden="true">
      {[LONG, SHORT].map((d) => (
        <svg key={d} viewBox="0 0 2000 200" preserveAspectRatio="none">
          <path d={d} />
        </svg>
      ))}
      <i />
    </span>
  )
}

/** Water that surges with speed, then sloshes from side to side until it calms. */
export class Sea {
  private swell: Spring = { x: 0, v: 0 }
  private list: Spring = { x: 0, v: 0 }
  private drift = 0

  /** `push` is the edge's speed, signed, about -1..1. */
  step(push: number, side: number, dt: number): void {
    spring(this.swell, Math.min(1, Math.abs(push)), 9, 0.42, dt)
    spring(this.list, clamp(push, -1, 1) * side, 6.5, 0.24, dt)
    this.drift += dt * (0.05 + 0.5 * Math.abs(this.swell.x))
  }

  /**
   * Poses a crest on the edge it belongs to. `share` 0..1 flattens it away where it would show too
   * early. Returns how far below the edge the crest dips, px: the ground proper must start under it.
   */
  pose(el: HTMLElement, w: number, size: number, share = 1): number {
    const amp = clamp(0.2 + 0.8 * this.swell.x, 0.08, 1.15) * share
    const tilt = this.list.x * 0.06 * share
    const [a, b, body] = el.children as unknown as HTMLElement[]
    const roll = (n: number) => (((n % 1) + 1) % 1) * -50
    a.style.transform = `translateX(${roll(this.drift).toFixed(3)}%) scaleY(${amp.toFixed(4)})`
    b.style.transform = `translateX(${roll(-this.drift * 1.3 + 0.3).toFixed(3)}%) scaleY(${amp.toFixed(4)})`
    const dip = amp * REACH * size
    body.style.transform = `translateY(${dip.toFixed(1)}px)`
    el.style.transform = `rotate(${tilt.toFixed(5)}rad)`
    el.style.visibility = share > 0.001 ? 'visible' : 'hidden'
    return Math.ceil(dip + Math.abs(tilt) * w * 0.5) + 2
  }
}

/** Crest height for a page this tall, px either side of its baseline. */
export const crestSize = (h: number) => Math.round(Math.min(130, h * 0.14))
