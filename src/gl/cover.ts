import { FLAGSHIPS, type ProjectId } from '../data/projects'
import type { PanelIndex } from '../deck/deckState'
import { FLAGSHIP_LOOKS, type StripLook } from './looks'
import { CROSS_PX, type Sheet } from '../deck/motion'
import coverSrc from './shaders/cover.frag.glsl?raw'
import vertSrc from './shaders/quad.vert.glsl?raw'
import { withShared } from './gl'
import { SEAM_AMP_PX, type Seam } from './seams'
import { paletteUniform } from './uniforms'

const NAMES = [
  'u_kind', 'u_pal', 'u_size', 'u_dpr', 'u_time', 'u_vivid', 'u_mode', 'u_gap', 'u_mouse', 'u_canvas', 'u_axis', 'u_at', 'u_tex',
  'u_tear', 'u_from', 'u_calm', 'u_sway', 'u_life', 'u_edgeA', 'u_edgeB', 'u_hit', 'u_touch', 'u_under',
] as const
const MAX_DPR = 1.5

export type SheetScene = {
  axis: 'x' | 'y'
  seams: Seam[]
  /** Where across the seams the deck was struck, px. */
  hit: number
  life: number
}

export type Cover = {
  canvas: HTMLCanvasElement
  /** One texture behind a pitch, w x h CSS px; `time` is in seconds. */
  backdrop(kind: PanelIndex, w: number, h: number, time: number, gap: [number, number], mouse: [number, number, number]): void
  /** Every standing sheet of a w x h deck, in order. */
  sheets(list: Sheet[], w: number, h: number, time: number, scene: SheetScene): void
  dispose(): void
}

/** A canvas that can wear any flagship's texture. Null when WebGL2 isn't available. */
export function createCover(looks: StripLook[] = FLAGSHIP_LOOKS): Cover | null {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true })
  if (!gl) return null
  const program = gl.createProgram()!
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertSrc],
    [gl.FRAGMENT_SHADER, withShared(coverSrc)],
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
  // Two panels open on another ground than their strip's: Completionist's asphalt, the Token Suite's night.
  const grounds: Partial<Record<ProjectId, string>> = { completionist: '#2B2D31', tokensuite: '#0E0D13' }
  const backdrops = FLAGSHIPS.map((p, i) => {
    const ground = grounds[p.id]
    return ground ? paletteUniform([ground, ...p.palette.slice(1)] as typeof p.palette) : FLAGSHIP_LOOKS[i].palette
  })
  gl.bindVertexArray(gl.createVertexArray())
  gl.useProgram(program)

  let W = 0
  let H = 0
  const begin = (w: number, h: number, time: number) => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    W = Math.max(1, Math.round(w * dpr))
    H = Math.max(1, Math.round(h * dpr))
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W
      canvas.height = H
    }
    gl.viewport(0, 0, W, H)
    gl.disable(gl.SCISSOR_TEST)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(at.u_dpr, dpr)
    gl.uniform1f(at.u_time, time)
    return dpr
  }
  const edge = (loc: WebGLUniformLocation | null, s: Seam | undefined) =>
    s
      ? gl.uniform4f(loc, s.amp * SEAM_AMP_PX, s.phase, s.bend ?? 0, s.panel === 'none' ? 0 : s.panel === 'right' ? 1 : -1)
      : gl.uniform4f(loc, 0, 0, 0, 0)

  return {
    canvas,
    backdrop(kind, w, h, time, gap, mouse) {
      begin(w, h, time)
      gl.uniform1i(at.u_mode, 0)
      gl.uniform1i(at.u_kind, kind)
      gl.uniform3fv(at.u_pal, backdrops[kind])
      gl.uniform2f(at.u_size, w, h)
      gl.uniform1f(at.u_vivid, 1)
      gl.uniform2f(at.u_gap, ...gap)
      gl.uniform3f(at.u_mouse, ...mouse)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    sheets(list, w, h, time, scene) {
      const dpr = begin(w, h, time)
      const row = scene.axis === 'x'
      const cross = row ? h : w
      gl.enable(gl.SCISSOR_TEST)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform1i(at.u_mode, 1)
      gl.uniform2f(at.u_canvas, w, H / dpr)
      gl.uniform1i(at.u_axis, row ? 0 : 1)
      gl.uniform1f(at.u_life, scene.life)
      gl.uniform2f(at.u_hit, scene.hit, cross)
      for (const s of list) {
        const [x, y, sw, sh] = s.rect
        const [start, span] = row ? [x, sw] : [y, sh]
        // Drawn past its box as far as its edges can bow.
        const [from, to] = s.only ?? [start - CROSS_PX, start + span + CROSS_PX]
        const a = Math.max(0, Math.round(from * dpr))
        const b = Math.min(row ? W : H, Math.round(to * dpr))
        if (b <= a) continue
        if (row) gl.scissor(a, 0, b - a, H)
        else gl.scissor(0, H - b, W, b - a)
        edge(at.u_edgeA, scene.seams.find((m) => m.right === s.index))
        edge(at.u_edgeB, scene.seams.find((m) => m.left === s.index))
        const { kind, palette } = looks[s.index]
        gl.uniform1i(at.u_kind, kind)
        gl.uniform3fv(at.u_pal, palette)
        gl.uniform2f(at.u_size, sw, sh)
        gl.uniform2f(at.u_at, x, y)
        // The chart is drawn across its whole column, so it keeps to it; the rest are carried along.
        const slide = kind === 4 && row ? 0 : s.slide
        gl.uniform2f(at.u_tex, x + (row ? slide : 0), y + (row ? 0 : slide))
        gl.uniform1f(at.u_tear, s.tear)
        gl.uniform3f(at.u_from, s.origin, s.reach, scene.hit)
        gl.uniform1f(at.u_vivid, s.vivid)
        gl.uniform1i(at.u_under, s.under ? 1 : 0)
        gl.uniform1f(at.u_calm, s.calm)
        gl.uniform1f(at.u_sway, row ? s.sway : 0)
        gl.uniform4f(at.u_touch, s.struck[0], s.struck[1], s.twist, s.burst)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      gl.disable(gl.BLEND)
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    },
  }
}

// ---- a few kept ready for the pitches ----
// Making one opens a context and compiles a program, which is a stall in the middle of a switch.
// Two are enough: the panel arriving and the one it replaces.
const idle: Cover[] = []
const KEPT = 2

export function warmBackdrops(): void {
  while (idle.length < KEPT) {
    const c = createCover()
    if (!c) return
    c.backdrop(0, 64, 64, 0, [0, 0], [0, 0, 0])
    idle.push(c)
  }
}

export const borrowBackdrop = (): Cover | null => idle.pop() ?? createCover()

export function returnBackdrop(c: Cover): void {
  c.canvas.remove()
  if (idle.length < KEPT) idle.push(c)
  else c.dispose()
}
