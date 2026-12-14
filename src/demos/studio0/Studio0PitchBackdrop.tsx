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
        return [
          { x: w * 0.2, y: h * 0.18, color: '#ff9f2e', boost: 0.25 },
          { x: w * 0.82, y: h * 0.24, color: '#3ba8ff', boost: 0.25 },
          { x: w * 0.24, y: h * 0.78, color: '#ffd23f', boost: 0.25 },
          { x: w * 0.8, y: h * 0.76, color: '#3ed46b', boost: 0.25 },
        ]
      },
      prefersReduced(),
    )
    return () => handle.stop()
  }, [])

  return <canvas ref={canvasRef} className="s0-pitch-canvas" aria-hidden="true" />
}
