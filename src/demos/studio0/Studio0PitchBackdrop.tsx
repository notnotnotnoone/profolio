import { useEffect, useRef } from 'react'
import { startGrid } from './grid'

const prefersReduced = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Studio0PitchBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const handle = startGrid(
      canvas,
      () => {
        const w = canvas.clientWidth || 360
        const h = canvas.clientHeight || 520
        // 3 authentic STUDIO/0 territories (warm tasks top-left, cool decks top/mid-right, green cas bottom)
        return [
          { x: w * 0.16, y: h * 0.14, color: '#ff9f2e', boost: 0.2 },
          { x: w * 0.88, y: h * 0.34, color: '#3ba8ff', boost: 0.2 },
          { x: w * 0.34, y: h * 0.88, color: '#3ed46b', boost: 0.2 },
        ]
      },
      prefersReduced(),
    )
    return () => handle.stop()
  }, [])

  return <canvas ref={canvasRef} className="s0-pitch-canvas" aria-hidden="true" />
}
