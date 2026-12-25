import vertSrc from './shaders/quad.vert.glsl?raw'
import stripsSrc from './shaders/strips.frag.glsl?raw'
import patternsSrc from './shaders/patterns.glsl?raw'
import touchSrc from './shaders/touch.glsl?raw'
import edgeSrc from './shaders/edge.glsl?raw'
import type { PanelIndex } from '../deck/deckState'
import type { Edge } from './seams'
import type { FeelUniforms, Rect } from './uniforms'

/** Fills in a shader's shared parts. */
export const withShared = (src: string) =>
  src.replace('//#include <patterns>', patternsSrc).replace('//#include <touch>', touchSrc).replace('//#include <edge>', edgeSrc)

const fragSrc = withShared(stripsSrc)

const UNIFORMS = ['u_kind', 'u_pal', 'u_origin', 'u_size', 'u_dpr', 'u_time', 'u_canvas', 'u_feelStrip', 'u_feelMode', 'u_feelProgress', 'u_feelPos', 'u_splashT', 'u_edgeL', 'u_edgeR', 'u_vivid', 'u_bend', 'u_sway', 'u_life'] as const
type UniformName = (typeof UNIFORMS)[number]

export type GlBundle = {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  program: WebGLProgram
  vao: WebGLVertexArrayObject
  loc: Record<UniformName, WebGLUniformLocation | null>
}

/** One strip to draw: its rect (CSS px, relative to the canvas) and its uniforms. */
export type StripDraw = {
  kind: PanelIndex
  rect: Rect
  palette: Float32Array
  /** Swirling edges (seams.ts). The strip is drawn past each one by as far as it reaches. */
  left?: Edge | null
  right?: Edge | null
  /** 0 = the quiet strip, 1 = full-strength ink. */
  vivid?: number
  /** Px its middle trails behind its edges. */
  sway?: number
}

/** Where along the seams the deck was last struck (px), and how lively the resting textures are (0..1). */
export type StripsMood = { hit: number; life: number }

const setEdge = (gl: WebGL2RenderingContext, at: WebGLUniformLocation | null, e: Edge | null | undefined) =>
  e ? gl.uniform4f(at, e.x, e.ampPx, e.phase, e.cut ? 1 : 0) : gl.uniform4f(at, 0, 0, 0, 0)

let bundle: GlBundle | null = null
/** WebGL2 (or the program) could not be created: don't retry on every acquire. */
let failed = false

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader compile failed')
  return s
}

function create(): GlBundle | null {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' })
  if (!gl) return null
  try {
    const program = gl.createProgram()!
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertSrc))
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragSrc))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link failed')
    const loc = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as GlBundle['loc']
    return { canvas, gl, program, vao: gl.createVertexArray()!, loc }
  } catch (err) {
    console.warn('[gl] strip textures off, using CSS gradients:', err)
    return null
  }
}

/**
 * The shared context, created (and its program compiled) on first use. Null
 * when WebGL2 is unavailable; that answer is cached, so warmUp and the layer's
 * mount don't both pay for a failed attempt. A lost context is replaced.
 */
export function acquireGl(): GlBundle | null {
  if (bundle?.gl.isContextLost()) bundle = null
  if (!bundle && !failed) {
    bundle = create()
    failed = bundle === null
  }
  return bundle
}

/** Drop the shared context (it was lost, or a test is resetting). The next acquire starts fresh. */
export function disposeGl(): void {
  bundle = null
  failed = false
}

/** Boot preloader: compiles the programs before the deck opens. Resolves at once when GL is unavailable. */
export function warmUp(): Promise<void> {
  acquireGl()
  return Promise.resolve()
}

/**
 * Sizes the canvas to `cssW x cssH` at `dpr`, clears it to transparent and
 * draws each strip into its own scissored viewport.
 */
export function drawStrips(b: GlBundle, cssW: number, cssH: number, dpr: number, time: number, strips: StripDraw[], feel: FeelUniforms, mood: StripsMood = { hit: cssH / 2, life: 0 }): void {
  const { canvas, gl, loc } = b
  const W = Math.max(1, Math.round(cssW * dpr))
  const H = Math.max(1, Math.round(cssH * dpr))
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W
    canvas.height = H
  }
  gl.disable(gl.SCISSOR_TEST)
  gl.viewport(0, 0, W, H)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.useProgram(b.program)
  gl.bindVertexArray(b.vao)
  gl.enable(gl.SCISSOR_TEST)
  gl.uniform1f(loc.u_dpr, dpr)
  gl.uniform1f(loc.u_time, time)
  gl.uniform2f(loc.u_canvas, cssW, cssH)
  gl.uniform1i(loc.u_feelStrip, feel.strip)
  gl.uniform1i(loc.u_feelMode, feel.mode)
  gl.uniform1f(loc.u_feelProgress, feel.progress)
  gl.uniform2f(loc.u_feelPos, feel.pos[0], feel.pos[1])
  gl.uniform1f(loc.u_splashT, feel.splashT)
  gl.uniform1f(loc.u_life, mood.life)
  for (const s of strips) {
    const [x, y, w, h] = s.rect
    // Snap to device pixels; GL's origin is bottom-left.
    const x0 = Math.round(x * dpr)
    const x1 = Math.round((x + w) * dpr)
    const y0 = Math.round(H - (y + h) * dpr)
    const y1 = Math.round(H - y * dpr)
    if (x1 <= 0 || y1 <= 0 || x0 >= W || y0 >= H || x1 <= x0 || y1 <= y0) continue
    // The drawn area reaches past a swirling edge; the strip's own rect still anchors its texture.
    const dx0 = Math.max(0, Math.round((x - (s.left?.reachPx ?? 0)) * dpr))
    const dx1 = Math.min(W, Math.round((x + w + (s.right?.reachPx ?? 0)) * dpr))
    gl.viewport(dx0, y0, dx1 - dx0, y1 - y0)
    gl.scissor(dx0, y0, dx1 - dx0, y1 - y0)
    setEdge(gl, loc.u_edgeL, s.left)
    setEdge(gl, loc.u_edgeR, s.right)
    gl.uniform4f(loc.u_bend, s.left?.bend ?? 0, s.right?.bend ?? 0, mood.hit, cssH)
    gl.uniform1f(loc.u_sway, s.sway ?? 0)
    gl.uniform1i(loc.u_kind, s.kind)
    gl.uniform1f(loc.u_vivid, s.vivid ?? 0)
    gl.uniform3fv(loc.u_pal, s.palette)
    gl.uniform2f(loc.u_origin, x0, y0)
    gl.uniform2f(loc.u_size, (x1 - x0) / dpr, (y1 - y0) / dpr)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
