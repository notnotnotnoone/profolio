import vertSrc from './shaders/fullscreen.vert.glsl?raw'
import sceneSrc from './shaders/scene.frag.glsl?raw'
import blurSrc from './shaders/blur.frag.glsl?raw'
import compositeSrc from './shaders/composite.frag.glsl?raw'
import { DIGIT_COLUMNS } from './digits'
import { glyphAtlas, wordMasks } from './textures'

export type Layout = {
  /** The canvas, css px. */
  width: number
  height: number
  dpr: number
  /** Where the stage starts, css px; 0 when the panel is stacked. */
  stageX: number
  /** Each name's right edge (css px) and middle (fraction of the height). */
  names: Array<{ x: number; y: number }>
  /** Right edge of the widest line the strands pass under. */
  textRight: number
}

export type Frame = {
  time: number
  wipe: number
  wipeDir: number
  kick: number
  state: number
  prevState: number
  weights: number[]
  red: number[]
}

export type Renderer = {
  resize(layout: Layout): void
  /** Redraws the text textures, after a font has arrived late. */
  repaint(): void
  draw(frame: Frame): void
  dispose(): void
}

/** Scene, then two half-blurs at a quarter size and two at a twelfth. */
const TARGET_SCALES = [1, 4, 4, 12, 12]

/** Throws when WebGL2 or a shader is unavailable. */
export function createRenderer(canvas: HTMLCanvasElement, digits: Uint8Array, palette: string[]): Renderer {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false })
  if (!gl) throw new Error('no webgl2')
  const lose = () => gl.getExtension('WEBGL_lose_context')?.loseContext()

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
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(p)
      lose()
      throw new Error(log ?? 'link failed')
    }
    const found = new Map<string, WebGLUniformLocation | null>()
    const at = (name: string) => {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(p, name))
      return found.get(name)!
    }
    return { p, at }
  }

  const scene = program(sceneSrc)
  const blur = program(blurSrc)
  const composite = program(compositeSrc)
  gl.bindVertexArray(gl.createVertexArray())

  const texture = (filter: number) => {
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  const glyphs = texture(gl.LINEAR)
  const words = texture(gl.LINEAR)
  const recorded = texture(gl.NEAREST)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, DIGIT_COLUMNS, digits.length / DIGIT_COLUMNS, 0, gl.RED, gl.UNSIGNED_BYTE, digits)
  const targets = TARGET_SCALES.map((scale) => ({ scale, w: 1, h: 1, t: texture(gl.LINEAR), f: gl.createFramebuffer()! }))

  let layout: Layout | null = null
  const colors = palette.flatMap((hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 1.35)))

  const repaint = () => {
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, glyphs)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphAtlas())
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    if (!layout) return
    gl.bindTexture(gl.TEXTURE_2D, words)
    const stageWidth = Math.max(1, Math.round(layout.width - layout.stageX))
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wordMasks(stageWidth, Math.round(layout.height)))
  }

  const bind = (unit: number, t: WebGLTexture, at: WebGLUniformLocation | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.uniform1i(at, unit)
  }
  const into = (target: (typeof targets)[number] | null) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.f ?? null)
    gl.viewport(0, 0, target?.w ?? canvas.width, target?.h ?? canvas.height)
  }
  const triangle = () => gl.drawArrays(gl.TRIANGLES, 0, 3)

  return {
    resize(next) {
      layout = next
      canvas.width = Math.round(next.width * next.dpr)
      canvas.height = Math.round(next.height * next.dpr)
      for (const target of targets) {
        target.w = Math.max(1, Math.round(canvas.width / target.scale))
        target.h = Math.max(1, Math.round(canvas.height / target.scale))
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, target.t)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, target.w, target.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.f)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.t, 0)
      }
      repaint()
    },
    repaint,
    draw(frame) {
      if (!layout) return
      const { width, height, dpr, stageX, names, textRight } = layout
      const stageWidth = width - stageX
      const narrow = width < 500
      const { at } = scene
      gl.useProgram(scene.p)
      into(targets[0])
      gl.uniform2f(at('u_size'), width, height)
      gl.uniform2f(at('u_cell'), narrow ? 4.6 : 6, narrow ? 7 : 9)
      gl.uniform1f(at('u_dpr'), dpr)
      gl.uniform1f(at('u_time'), frame.time)
      gl.uniform1f(at('u_stageX'), stageX)
      gl.uniform1f(at('u_bendFrom'), Math.min(Math.max(stageX * 0.62, textRight + 12), stageX + 0.1 * stageWidth))
      gl.uniform1f(at('u_textRight'), textRight)
      gl.uniform1f(at('u_wipe'), frame.wipe)
      gl.uniform1f(at('u_wipeDir'), frame.wipeDir)
      gl.uniform1f(at('u_kick'), frame.kick)
      gl.uniform1i(at('u_state'), frame.state)
      gl.uniform1i(at('u_prevState'), frame.prevState)
      gl.uniform4fv(at('u_weight'), frame.weights)
      gl.uniform4fv(at('u_red'), frame.red)
      gl.uniform4fv(at('u_nameX'), names.map((n) => n.x))
      gl.uniform4fv(at('u_nameY'), names.map((n) => n.y))
      gl.uniform3fv(at('u_palette'), colors)
      bind(2, words, at('u_words'))
      bind(0, glyphs, at('u_glyphs'))
      bind(1, recorded, at('u_digits'))
      triangle()

      gl.useProgram(blur.p)
      for (const [from, to, x, y] of [
        [0, 1, 1, 0],
        [1, 2, 0, 1],
        [2, 3, 1, 0],
        [3, 4, 0, 1],
      ]) {
        into(targets[to])
        bind(0, targets[from].t, blur.at('u_image'))
        gl.uniform2f(blur.at('u_step'), (x / targets[to].w) * 0.8, (y / targets[to].h) * 0.8)
        triangle()
      }

      gl.useProgram(composite.p)
      into(null)
      bind(0, targets[0].t, composite.at('u_image'))
      bind(1, targets[2].t, composite.at('u_glow'))
      bind(2, targets[4].t, composite.at('u_halo'))
      triangle()
    },
    dispose: lose,
  }
}
