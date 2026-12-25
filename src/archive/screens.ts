/** The drum of screenshots beside the archive text: bent, lit panes that roll past as you scroll. */
import * as THREE from 'three'
import { ARCHIVE } from '../data/projects'

const VERT = `
uniform vec2 u_size;
uniform float u_bend;     // 1 / radius of the pane's own curl
uniform float u_angle;    // place on the drum, radians, + is below
uniform float u_drum;     // drum radius
uniform vec2 u_tilt;
uniform vec2 u_at;
uniform float u_lag;      // how far the inner edge trails the outer one round the drum, radians
uniform float u_back;     // the whole drum recoils from the viewer
varying vec2 v_uv;
varying vec3 v_n;
varying vec3 v_w;
void main() {
  v_uv = uv;
  float s = position.y * u_size.y;
  float a = u_bend * s;
  float y = u_bend < 1e-6 ? s : sin(a) / u_bend;
  float z = u_bend < 1e-6 ? 0.0 : -(1.0 - cos(a)) / u_bend;
  vec3 p = vec3(position.x * u_size.x, y, z);
  vec3 n = vec3(0.0, sin(a), cos(a));
  float cx = cos(u_tilt.y), sx = sin(u_tilt.y);
  p = vec3(p.x * cx + p.z * sx, p.y, -p.x * sx + p.z * cx);
  n = vec3(n.x * cx + n.z * sx, n.y, -n.x * sx + n.z * cx);
  // Nod about the pane's own middle; about the drum's it would slide off its place.
  float cy = cos(u_tilt.x), sy = sin(u_tilt.x);
  p = vec3(p.x, p.y * cy - p.z * sy, p.y * sy + p.z * cy);
  n = vec3(n.x, n.y * cy - n.z * sy, n.y * sy + n.z * cy);
  float t = u_angle + u_lag * (0.5 - uv.x) * (0.65 + 0.35 * cos(position.y * 3.0));
  float ct = cos(t), st = sin(t);
  p.z += u_drum;
  p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct);
  n = vec3(n.x, n.y * ct - n.z * st, n.y * st + n.z * ct);
  p.z -= u_drum + u_back;
  p.xy += u_at;
  v_n = n;
  v_w = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`

const FRAG = `
precision highp float;
uniform sampler2D u_map;
uniform vec2 u_size;
uniform vec4 u_crop;      // offset xy, scale zw
uniform float u_ready;
uniform float u_split;
uniform float u_dim;
varying vec2 v_uv;
varying vec3 v_n;
varying vec3 v_w;
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec2 q = abs((v_uv - 0.5) * u_size) - u_size * 0.5 + 14.0;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 14.0;
  float aa = fwidth(d);
  float a = clamp(0.5 - d / aa, 0.0, 1.0);
  if (a < 0.01) discard;
  vec3 N = normalize(v_n);
  vec3 V = normalize(cameraPosition - v_w);
  vec2 uv = u_crop.xy + v_uv * u_crop.zw;
  vec2 off = vec2(0.0, u_split * 0.016);
  // Bias keeps the sharper mip; the four taps then undo the softness of stretching it to size.
  vec3 c = texture2D(u_map, uv, -1.0).rgb;
  if (u_split > 0.01) {
    c.r = texture2D(u_map, uv + off, -1.0).r;
    c.b = texture2D(u_map, uv - off, -1.0).b;
  } else {
    vec2 dx = dFdx(uv) * 0.75, dy = dFdy(uv) * 0.75;
    vec3 around = texture2D(u_map, uv + dx, -1.0).rgb + texture2D(u_map, uv - dx, -1.0).rgb
      + texture2D(u_map, uv + dy, -1.0).rgb + texture2D(u_map, uv - dy, -1.0).rgb;
    c = clamp(c + (c - around * 0.25) * 0.55, 0.0, 1.0);
  }
  c = mix(vec3(0.02), c, u_ready);
  vec3 R = reflect(-V, N);
  float soft = smoothstep(0.12, 0.42, R.y) * (1.0 - smoothstep(0.62, 0.95, R.y));
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  c *= mix(1.0, 0.82 + 0.2 * max(dot(N, normalize(vec3(-0.3, 0.5, 0.8))), 0.0), smoothstep(0.0, 0.2, u_dim));
  // Gloss belongs to the roll; a screen being read is just the picture.
  c += soft * (0.05 + 0.5 * fres) * smoothstep(0.0, 0.2, u_dim);
  c *= 1.0 - u_dim;
  gl_FragColor = vec4(toSrgb(clamp(c, 0.0, 1.0)) * a, a);
}`

/** Radians between neighbours, and the extra that keeps a waiting one wholly under the page. */
const STEP = 0.92
const TUCK = 0.36
const MAX_WIDTH = 1600

/** Decodes and shrinks off the main thread; a full-size screenshot would stall the scroll. */
async function decode(src: string): Promise<ImageBitmap> {
  const blob = await (await fetch(src)).blob()
  const full = await createImageBitmap(blob, { imageOrientation: 'flipY' })
  if (full.width <= MAX_WIDTH) return full
  const small = await createImageBitmap(full, { resizeWidth: MAX_WIDTH, resizeQuality: 'high' })
  full.close()
  return small
}

export type ScreensFrame = {
  /** Continuous position: 0 = first project, 1 = second. -1 and past the last, nothing is shown. */
  at: number
  /** Signed, about -1..1 at a normal roll. */
  speed: number
  now: number
  /** Where the front screen sits, px from the canvas's top-left. */
  slot: { x: number; y: number; w: number; h: number }
  /** -1..1 */
  pointer: { x: number; y: number }
}

export class Screens {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(32, 1, 10, 9000)
  private panes: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = []
  private ratios: number[] = []
  private videos: (HTMLVideoElement | null)[] = []
  private size = { w: 1, h: 1 }
  private dead = false

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true })
    this.renderer.setClearColor(0, 0)
    const plane = new THREE.PlaneGeometry(1, 1, 16, 40)
    let uploads: Promise<unknown> = Promise.resolve()
    ARCHIVE.forEach((p, i) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        premultipliedAlpha: true,
        uniforms: {
          u_size: { value: new THREE.Vector2(1, 1) },
          u_bend: { value: 0 },
          u_angle: { value: 0 },
          u_drum: { value: 1 },
          u_tilt: { value: new THREE.Vector2() },
          u_at: { value: new THREE.Vector2() },
          u_lag: { value: 0 },
          u_back: { value: 0 },
          u_map: { value: null },
          u_crop: { value: new THREE.Vector4(0, 0, 1, 1) },
          u_ready: { value: 0 },
          u_split: { value: 0 },
          u_dim: { value: 0 },
        },
      })
      const mesh = new THREE.Mesh(plane, mat)
      mesh.frustumCulled = false
      this.panes.push(mesh)
      this.scene.add(mesh)
      this.ratios[i] = 1.6
      this.videos[i] = null
      const adopt = (t: THREE.Texture, w: number, h: number) => {
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 8
        this.renderer.initTexture(t)
        ;(mat.uniforms.u_map.value as THREE.Texture | null)?.dispose()
        mat.uniforms.u_map.value = t
        mat.uniforms.u_ready.value = 1
        this.ratios[i] = w / h
      }
      if (p.screenshot.endsWith('.gif')) {
        // The recording plays from an mp4 twin of the gif: a texture can't animate a gif.
        const v = document.createElement('video')
        Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', src: p.screenshot.replace('.gif', '.mp4') })
        // The still stands in until the recording has a frame to show.
        v.requestVideoFrameCallback?.(() => {
          if (this.dead) return
          const t = new THREE.VideoTexture(v)
          // It only uploads on the next new frame, and is black until then: hand it this one.
          t.needsUpdate = true
          adopt(t, v.videoWidth, v.videoHeight)
        })
        this.videos[i] = v
      }
      const ready = decode(p.screenshot)
      // One upload per frame, so they never pile into the same one.
      uploads = uploads
        .then(() => Promise.all([ready, new Promise(requestAnimationFrame)]))
        .then(([bmp]) => {
          if (this.dead) return bmp.close()
          // The recording got there first.
          if (mat.uniforms.u_map.value) return bmp.close()
          const t = new THREE.Texture(bmp)
          t.flipY = false
          t.needsUpdate = true
          adopt(t, bmp.width, bmp.height)
        })
        .catch((err) => console.warn('[archive] screenshot missing:', p.name, err))
    })
  }

  /**
   * Builds the shaders ahead of the first frame that needs them, and draws once: some drivers put
   * off the real work until the first draw.
   */
  async warm(w: number, h: number): Promise<void> {
    this.resize(w, h)
    await this.renderer.compileAsync(this.scene, this.camera)
    if (this.dead) return
    this.renderer.render(this.scene, this.camera)
    this.renderer.clear()
  }

  resize(w: number, h: number): void {
    this.size = { w, h }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.position.z = h / 2 / Math.tan((this.camera.fov * Math.PI) / 360)
    this.camera.updateProjectionMatrix()
  }

  render(f: ScreensFrame): void {
    const rush = Math.min(1.25, Math.abs(f.speed))
    const lean = Math.max(-1.25, Math.min(1.25, f.speed))
    const { w, h } = this.size
    const x = f.slot.x + f.slot.w / 2 - w / 2
    const y = h / 2 - (f.slot.y + f.slot.h / 2)
    // Upright screens need a wider drum, or the next pane rests on top of the project's name.
    const drum = h * (w < h ? 1.45 : 1.05)
    this.panes.forEach((m, i) => {
      const off = i - f.at
      m.visible = Math.abs(off) < 1.45
      const v = this.videos[i]
      if (v) {
        if (Math.abs(off) < 0.7) void v.play().catch(() => {})
        else if (!v.paused) v.pause()
      }
      if (!m.visible) return
      const u = m.material.uniforms
      const near = 1 - Math.min(1, Math.abs(off))
      // Turning brings the outer edge closer, so leave it room before the side of the page.
      const fit = w < h ? 1 : 0.93
      // Drawn out along the way it is going, and thinner for it.
      u.u_size.value.set(f.slot.w * fit * (1 - rush * 0.04), f.slot.h * fit * (1 + rush * 0.09))
      u.u_at.value.set(x, y)
      u.u_drum.value = drum
      u.u_angle.value = off * (STEP + TUCK * Math.min(1, Math.abs(off)))
      u.u_lag.value = lean * 0.34
      u.u_back.value = rush * h * 0.16
      // Flat when it is the one being read; rolled round the drum on its way in and out.
      u.u_bend.value = (0.12 + 0.88 * Math.min(1, Math.abs(off) * 1.6) + rush * 0.7) / drum
      u.u_tilt.value.set(f.pointer.y * 0.07 * near + lean * 0.1, (-0.16 + f.pointer.x * 0.14) * (0.4 + 0.6 * near))
      u.u_split.value = rush
      u.u_dim.value = Math.min(0.5, Math.abs(off) * 0.4)
      // Cover-fit from the top; a very tall page pans slowly instead of being cut off.
      const pane = f.slot.w / f.slot.h
      const img = this.ratios[i]
      const c = u.u_crop.value as THREE.Vector4
      if (img < pane) {
        const span = img / pane
        const room = 1 - span
        const pan = img < 0.8 ? 0.5 - 0.5 * Math.cos(f.now * 0.16) : 0
        c.set(0, room * (1 - pan), 1, span)
      } else c.set((1 - pane / img) / 2, 0, pane / img, 1)
    })
    this.renderer.render(this.scene, this.camera)
  }

  pause(): void {
    for (const v of this.videos) v?.pause()
  }

  dispose(): void {
    this.dead = true
    this.pause()
    for (const m of this.panes) {
      ;(m.material.uniforms.u_map.value as THREE.Texture | null)?.dispose()
      m.material.dispose()
    }
    this.panes[0]?.geometry.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
