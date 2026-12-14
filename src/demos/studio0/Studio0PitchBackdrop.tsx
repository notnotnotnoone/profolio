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
          { x: w * 0.18, y: h * 0.14, color: '#ff8a24', boost: 0.15 },
          { x: w * 0.84, y: h * 0.22, color: '#2e7bff', boost: 0.15 },
          { x: w * 0.52, y: h * 0.48, color: '#ff5692', boost: 0.15 },
          { x: w * 0.2, y: h * 0.82, color: '#3ed46b', boost: 0.15 },
          { x: w * 0.84, y: h * 0.84, color: '#10d1ee', boost: 0.15 },
        ]
      },
      prefersReduced(),
    )
    return () => handle.stop()
  }, [])

  return <canvas ref={canvasRef} className="s0-pitch-canvas" aria-hidden="true" />
}
