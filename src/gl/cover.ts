import { FLAGSHIPS } from '../data/projects'
import type { PanelIndex } from '../deck/deckState'
import coverSrc from './shaders/cover.frag.glsl?raw'
import patternsSrc from './shaders/patterns.glsl?raw'
import vertSrc from './shaders/quad.vert.glsl?raw'
import { groundFirst, paletteUniform } from './uniforms'

const NAMES = ['u_kind', 'u_pal', 'u_size', 'u_dpr', 'u_time', 'u_vivid', 'u_mode', 'u_t', 'u_side', 'u_gap', 'u_mouse'] as const
const MAX_DPR = 1.5

export type CoverFrame =
  | { mode: 'cover'; t: number; side: -1 | 1 }
  | { mode: 'backdrop'; gap: [number, number]; mouse: [number, number, number] }

export type Cover = {
  canvas: HTMLCanvasElement
  /** Draws at w x h CSS px; `time` is in seconds. */
  /** `shown` limits the work to the top-left part that is on view. */
  draw(kind: PanelIndex, w: number, h: number, time: number, f: CoverFrame, shown?: { w: number; h: number }): void
  clear(): void
  dispose(): void
}

/** A canvas that can wear any flagship's texture. Null when WebGL2 isn't available. */
export function createCover(): Cover | null {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true })
  if (!gl) return null
  const program = gl.createProgram()!
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertSrc],
    [gl.FRAGMENT_SHADER, coverSrc.replace('//#include <patterns>', patternsSrc)],
  ] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    gl.attachShader(program, s)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[cover] off:', gl.getProgramInfoLog(program))
    return null
  }
  const at = Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<
    (typeof NAMES)[number],
    WebGLUniformLocation | null
  >
  const palettes = FLAGSHIPS.map((p) => paletteUniform(groundFirst(p.palette)))
  gl.bindVertexArray(gl.createVertexArray())
  gl.useProgram(program)
  return {
    canvas,
    draw(kind, w, h, time, f, shown) {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      const W = Math.max(1, Math.round(w * dpr))
      const H = Math.max(1, Math.round(h * dpr))
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W
        canvas.height = H
      }
      gl.viewport(0, 0, W, H)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (shown) {
        const sw = Math.min(W, Math.ceil(shown.w * dpr))
        const sh = Math.min(H, Math.ceil(shown.h * dpr))
        gl.enable(gl.SCISSOR_TEST)
        gl.scissor(0, H - sh, sw, sh)
      } else gl.disable(gl.SCISSOR_TEST)
      gl.uniform1i(at.u_kind, kind)
      gl.uniform3fv(at.u_pal, palettes[kind])
      gl.uniform2f(at.u_size, w, h)
      gl.uniform1f(at.u_dpr, dpr)
      gl.uniform1f(at.u_time, time)
      gl.uniform1f(at.u_vivid, 1)
      if (f.mode === 'cover') {
        gl.uniform1i(at.u_mode, 1)
        gl.uniform1f(at.u_t, f.t)
        gl.uniform1f(at.u_side, f.side)
      } else {
        gl.uniform1i(at.u_mode, 0)
        gl.uniform2f(at.u_gap, ...f.gap)
        gl.uniform3f(at.u_mouse, ...f.mouse)
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    clear() {
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    },
  }
}
