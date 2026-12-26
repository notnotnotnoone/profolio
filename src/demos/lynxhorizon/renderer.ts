import vertSrc from './shaders/fullscreen.vert.glsl?raw'
import claySrc from './shaders/clay.frag.glsl?raw'
import resolveSrc from './shaders/resolve.frag.glsl?raw'
import type { Uniforms } from './scene'

/** Samples averaged into a resting picture. */
export const SAMPLES = 14

export type Renderer = {
  /** False while the shaders are still compiling. Throws if they fail. */
  ready(): boolean
  resize(width: number, height: number, dpr: number): void
  /** Adds one sample (or starts over) at `quality` times the canvas resolution, and shows the average. */
  draw(u: Uniforms, quality: number, restart: boolean): void
  /** Samples in the picture now. */
  samples(): number
  dispose(): void
}

/** Throws when WebGL2 is unavailable, or for a `background` compile that would stall the page. */
export function createRenderer(canvas: HTMLCanvasElement, background = false): Renderer {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) throw new Error('no webgl2')
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  if (background && !parallel) {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    throw new Error('no parallel shader compile')
  }
  const float = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')

  const program = (fragSrc: string) => {
    const p = gl.createProgram()!
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vertSrc],
      [gl.FRAGMENT_SHADER, fragSrc],
    ] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      gl.attachShader(p, s)
      gl.deleteShader(s)
    }
    gl.linkProgram(p)
    return p
  }
  const clay = program(claySrc)
  const resolve = program(resolveSrc)

  const found = new Map<string, WebGLUniformLocation | null>()
  const at = (p: WebGLProgram, name: string) => {
    const key = `${p === clay ? 'c' : 'r'}.${name}`
    if (!found.has(key)) found.set(key, gl.getUniformLocation(p, name))
    return found.get(key)!
  }

  const texture = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const target = gl.createFramebuffer()!
  gl.blendFunc(gl.ONE, gl.ONE)

  let linked = false
  let width = 1
  let height = 1
  let dpr = 1
  // The texture is made once at full size; lower quality draws into a corner of it.
  let tw = 0
  let th = 0
  let lastW = 0
  let lastH = 0
  let count = 0

  return {
    ready() {
      if (linked) return true
      if (parallel && !gl.getProgramParameter(clay, parallel.COMPLETION_STATUS_KHR)) return false
      for (const p of [clay, resolve])
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link failed')
      linked = true
      return true
    },
    resize(w, h, ratio) {
      width = w
      height = h
      dpr = ratio
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      count = 0
    },
    draw(u, quality, restart) {
      const scale = dpr * quality
      const w = Math.max(1, Math.round(width * scale))
      const h = Math.max(1, Math.round(height * scale))
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      if (canvas.width !== tw || canvas.height !== th) {
        tw = canvas.width
        th = canvas.height
        gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.RGBA16F : gl.RGBA8, tw, th, 0, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        count = 0
      }
      if (w !== lastW || h !== lastH) {
        lastW = w
        lastH = h
        count = 0
      }
      // Without a float target there is nothing to add up in: every sample replaces the last.
      if (restart || !float) count = 0
      // Sub-pixel offsets, so the added samples antialias the edges.
      const jx = count ? ((count * 0.7548776662) % 1) - 0.5 : 0
      const jy = count ? ((count * 0.569840291) % 1) - 0.5 : 0

      gl.useProgram(clay)
      gl.viewport(0, 0, w, h)
      gl.uniform2f(at(clay, 'J'), jx, jy)
      gl.uniform2f(at(clay, 'C'), u.centerX * scale, h / 2)
      gl.uniform1f(at(clay, 'S'), (height / 2) * scale)
      gl.uniform1f(at(clay, 'F'), u.focal)
      gl.uniform3fv(at(clay, 'ro'), u.ro)
      gl.uniform3fv(at(clay, 'R'), u.right)
      gl.uniform3fv(at(clay, 'U'), u.up)
      gl.uniform3fv(at(clay, 'W'), u.forward)
      gl.uniform4fv(at(clay, 'A'), u.base)
      gl.uniform4fv(at(clay, 'P'), u.shape)
      gl.uniform4fv(at(clay, 'L'), u.lynx)
      gl.uniform3fv(at(clay, 'hd'), u.head)
      gl.uniform3fv(at(clay, 'K'), u.light)
      gl.uniform2fv(at(clay, 'B'), u.bar)
      gl.uniform1f(at(clay, 'seed'), u.seed)
      if (count) gl.enable(gl.BLEND)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.disable(gl.BLEND)
      count++

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(resolve)
      gl.uniform2f(at(resolve, 'r'), (canvas.width * tw) / w, (canvas.height * th) / h)
      gl.uniform2f(at(resolve, 'edge'), (w - 0.5) / tw, (h - 0.5) / th)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    samples: () => count,
    dispose: function release() {
      // Losing a context while its shader is still compiling freezes the page until the compile ends.
      if (parallel && !linked && !gl.isContextLost() && !gl.getProgramParameter(clay, parallel.COMPLETION_STATUS_KHR))
        return void setTimeout(release, 200)
      gl.deleteTexture(texture)
      gl.deleteFramebuffer(target)
      gl.deleteProgram(clay)
      gl.deleteProgram(resolve)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
