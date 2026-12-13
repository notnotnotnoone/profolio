/** Apply a wheel event to the road position. Only an end-of-road push is released back to the page. */
export function consumeWheel(pos: number, max: number, deltaX: number, deltaY: number): { pos: number; consumed: boolean } {
  const delta = deltaY + deltaX
  if (delta === 0) return { pos, consumed: true }
  if ((delta > 0 && pos >= max) || (delta < 0 && pos <= 0)) return { pos, consumed: false }
  return { pos: Math.min(max, Math.max(0, pos + delta)), consumed: true }
}
