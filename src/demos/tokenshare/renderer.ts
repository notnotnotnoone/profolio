/** The WebGL2 side of the picture: one full-screen ray trace, averaged over a few jittered samples at rest. */
import vertSrc from './shaders/sheets.vert.glsl?raw'
import fragSrc from './shaders/sheets.frag.glsl?raw'
import { PLANS, WEEKS } from './data'
import { FLOOR_EXTENT } from './floor'
import { HALF, PITCH, WEEK_X, type Camera } from './scene'

/** Samples averaged into a resting picture. */
export const SAMPLES = 24

export type Renderer = {
  /** False while the shaders are still compiling. Throws if they fail. */
  ready(): boolean
  /** The words printed on the floor, far view first. */
  floor(prints: HTMLCanvasElement[]): void
  /** Adds one sample (or starts over) at `ratio` device px per CSS px, straight into the canvas. */
  draw(cam: Camera, texels: Float32Array, ratio: number, restart: boolean): void
  /** Samples in the picture now. */
  samples(): number
  dispose(): void
}

const HEADER = `#version 300 es
#define ROWS ${PLANS}
#define WEEKS ${WEEKS}
#define PITCH ${PITCH.toFixed(6)}
#define HALF ${HALF.toFixed(6)}
`

const UNIFORMS = ['R', 'J', 'Q', 'ro', 'U', 'V', 'W', 'X', 'ZM', 'Z', 'D', 'PRINT_FAR', 'PRINT_NEAR', 'EXTENT_FAR', 'EXTENT_NEAR', 'TH', 'DZ', 'HT', 'SO', 'RZ', 'AZ'] as const

/** Throws without WebGL2. */
export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  if (!gl) throw new Error('no webgl2')
  const parallel = gl.getExtension('KHR_parallel_shader_compile')

  const program = gl.createProgram()!
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertSrc],
    [gl.FRAGMENT_SHADER, HEADER + fragSrc],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)

  const texture = (unit: number) => {
    const t = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    return t
  }
  const data = texture(0)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  const prints = [texture(1), texture(2)]
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')

  let at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null> | null = null
  let count = 0

  /** Once the program has linked: looks up the uniforms and sets those that never change. */
  const link = () => {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'link failed')
    at = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as NonNullable<typeof at>
    gl.useProgram(program)
    gl.uniform1i(at.D, 0)
    gl.uniform1i(at.PRINT_FAR, 1)
    gl.uniform1i(at.PRINT_NEAR, 2)
    gl.uniform2f(at.EXTENT_FAR, ...FLOOR_EXTENT[0])
    gl.uniform2f(at.EXTENT_NEAR, ...FLOOR_EXTENT[1])
    gl.uniform1fv(at.X, WEEK_X)
    gl.uniform1i(at.Z, 0)
  }

  /** The nth point of a low-discrepancy sequence, centred on 0. */
  const spread = (n: number, k: number) => ((n * k) % 1) - 0.5

  return {
    ready() {
      if (at) return true
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false
      link()
      return true
    },
    floor(canvases) {
      canvases.forEach((source, j) => {
        gl.activeTexture(gl.TEXTURE1 + j)
        gl.bindTexture(gl.TEXTURE_2D, prints[j])
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)
      })
      count = 0
    },
    draw(cam, texels, ratio, restart) {
      if (!at) return
      const w = Math.max(1, Math.round(cam.width * ratio))
      const h = Math.max(1, Math.round(cam.height * ratio))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        count = 0
      }
      if (restart) count = 0
      const n = count
      gl.viewport(0, 0, w, h)
      gl.useProgram(program)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, data)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, WEEKS, PLANS * 2, 0, gl.RGBA, gl.FLOAT, texels)
      gl.uniform2f(at.R, w, h)
      gl.uniform2f(at.J, n ? spread(n, 0.7549) : 0, (n ? spread(n, 0.5698) : 0) + cam.shift * ratio)
      gl.uniform2f(at.Q, spread(n, 0.618) * 2, spread(n, 0.3247) * 2)
      gl.uniform3fv(at.ro, cam.ro)
      gl.uniform3fv(at.U, cam.U)
      gl.uniform3fv(at.V, cam.V)
      gl.uniform3fv(at.W, cam.W)
      gl.uniform1f(at.ZM, cam.zm)
      gl.uniform1f(at.TH, cam.TH)
      gl.uniform1f(at.DZ, cam.DZ)
      gl.uniform1f(at.HT, cam.HT)
      gl.uniform1f(at.SO, cam.solid)
      gl.uniform1fv(at.RZ, cam.RZ)
      gl.uniform1f(at.AZ, cam.AZ)
      if (n) {
        gl.enable(gl.BLEND)
        gl.blendColor(0, 0, 0, 1 / (n + 1))
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
      } else gl.disable(gl.BLEND)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      count++
    },
    samples: () => count,
    dispose: function release() {
      // Losing a context while its shader is still compiling freezes the page until the compile ends.
      if (parallel && !at && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))
        return void setTimeout(release, 200)
      gl.deleteTexture(data)
      prints.forEach((t) => gl.deleteTexture(t))
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
