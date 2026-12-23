/** The opening's renderer: draws whatever flight.ts says at progress p. No scroll or DOM logic here. */
import * as THREE from 'three'
import { ARCHIVE, FLAGSHIPS } from '../data/projects'
import patterns from '../gl/shaders/patterns.glsl?raw'
import { groundFirst, paletteUniform } from '../gl/uniforms'
import { hookTexture, nameTexture, wallpaper } from './art'
import {
  BEATS,
  beat,
  cameraPose,
  clamp01,
  COUNT,
  easeOut,
  floodMix,
  paperMix,
  quarterTurns,
  ringRadius,
  sheetLen,
  sheetPose,
  sheetWid,
  tokenMix,
  type Stage,
} from './flight'
import { WORDS } from './glyphs'
import { disposeDeep, keycap, keycapGeometry, smoothOutline, studioEnvironment } from './keycap'
import { Post } from './post'
import { wordField } from './sdf'
import floodFrag from './shaders/flood.frag.glsl?raw'
import floodVert from './shaders/flood.vert.glsl?raw'
import sheetFrag from './shaders/sheet.frag.glsl?raw'
import sheetVert from './shaders/sheet.vert.glsl?raw'
import { ORANGE, PAPER, WORLDS } from './worlds'

const RAD = Math.PI / 180
/** Seconds each word takes to fly in, and the delay between words. */
const ENTER_S = 1.15
const ENTER_STEP = 0.11
export const ENTER_TOTAL_MS = (ENTER_S + ENTER_STEP * (COUNT - 1)) * 1000

export type Frame = {
  p: number
  /** performance.now() in seconds: the clock the deck's strips use too. */
  now: number
  dt: number
  /** Seconds since the words started flying in. */
  since: number
  /** Viewport px, or null when there is no pointer over the page. */
  pointer: { x: number; y: number } | null
}

const linear = (hex: string) => new THREE.Color(hex)
const vec = (c: THREE.Color) => new THREE.Vector3(c.r, c.g, c.b)

export class Opening {
  private renderer: THREE.WebGLRenderer
  private post: Post
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(36, 1, 8, 9000)
  private sheets: THREE.ShaderMaterial[] = []
  private meshes: THREE.Mesh[] = []
  private fieldMax: number[] = [0, 0, 0, 0]
  private flood: THREE.ShaderMaterial
  private tokens: THREE.Mesh[] = []
  private tokenGroup = new THREE.Group()
  private env: THREE.Texture | null = null
  private aniso: number
  private melt = [0, 0, 0, 0]
  private meltAt = [0, 0, 0, 0].map(() => ({ x: 0, y: 0 }))
  private lastP = 0
  private speed = 0
  private hit = { at: -10, x: 0.5, y: 0.5 }
  private landed = [false, false, false, false]
  private scale = 1
  private slow = 0
  /** Fires as each sheet reaches its column. */
  onLand: ((i: number) => void) | null = null

  constructor(
    canvas: HTMLCanvasElement,
    private stage: Stage,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.setClearColor(linear(ORANGE), 1)
    this.aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    this.post = new Post(this.renderer)

    const wall = wallpaper(this.aniso)
    this.flood = new THREE.ShaderMaterial({
      vertexShader: floodVert,
      fragmentShader: floodFrag,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        u_view: { value: new THREE.Vector2(1, 1) },
        u_time: { value: 0 },
        u_turn: { value: 0 },
        u_flood: { value: 0 },
        u_paper: { value: 0 },
        u_hero: { value: vec(linear(ORANGE)) },
        u_page: { value: vec(linear(PAPER)) },
        u_world: { value: WORLDS.map((w) => vec(linear(w.flood))) },
        u_type: { value: WORLDS.map((w) => vec(linear(w.tone))) },
        u_names: { value: wall.map },
        u_nameAspect: { value: new THREE.Vector4(...wall.aspects) },
        u_shadow: { value: 0 },
      },
    })
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.flood)
    back.frustumCulled = false
    back.renderOrder = -10
    this.scene.add(back)

    // y runs down the sheet, so flip the plane's own y.
    const plane = new THREE.PlaneGeometry(1, 1, 128, 6).scale(1, -1, 1)
    const aspect = sheetLen(stage) / sheetWid(stage)
    const frag = sheetFrag.replace('//#include <patterns>', patterns)
    WORLDS.forEach((w, i) => {
      const pal = paletteUniform(groundFirst(FLAGSHIPS[i].palette))
      const mat = new THREE.ShaderMaterial({
        vertexShader: sheetVert,
        fragmentShader: frag,
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: {
          u_pos: { value: new THREE.Vector3() },
          u_shape: { value: new THREE.Vector4(1, 1, 0, 0) },
          u_turn: { value: new THREE.Vector2() },
          u_wave: { value: new THREE.Vector3(0, i * 1.9, 0) },
          u_time: { value: 0 },
          u_kind: { value: i },
          u_pal: { value: Array.from({ length: 5 }, (_, k) => new THREE.Vector3(pal[k * 3], pal[k * 3 + 1], pal[k * 3 + 2])) },
          u_size: { value: new THREE.Vector2(1, 1) },
          u_dpr: { value: 1 },
          u_vivid: { value: 1 },
          u_field: { value: null },
          u_grow: { value: 0 },
          u_melt: { value: new THREE.Vector4(0, 0, 100, 0) },
          u_front: { value: hookTexture(w, aspect, this.aniso) },
          u_back: { value: nameTexture(w, aspect, this.aniso) },
          u_label: { value: new THREE.Vector2() },
          u_labelSize: { value: new THREE.Vector2(1, 1) },
          u_ink: { value: vec(linear(w.ink)) },
          u_lit: { value: 0 },
          u_edge: { value: 1 },
        },
      })
      const mesh = new THREE.Mesh(plane, mat)
      mesh.frustumCulled = false
      this.sheets.push(mat)
      this.meshes.push(mesh)
      this.scene.add(mesh)
    })
    this.scene.add(this.tokenGroup)
    this.resize(stage)
  }

  /** Compiles everything and loads the logo tokens, so the first scroll doesn't stutter. */
  async prepare(): Promise<void> {
    this.env = studioEnvironment(this.renderer)
    this.scene.environment = this.env
    const geo = keycapGeometry()
    this.tokens = await Promise.all([...ARCHIVE].reverse().map((p) => keycap(p, geo, this.aniso)))
    for (const t of this.tokens) {
      smoothOutline(t)
      this.tokenGroup.add(t)
    }
    await this.renderer.compileAsync(this.scene, this.camera)
  }

  resize(stage: Stage): void {
    this.stage = stage
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * this.scale
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(stage.w, stage.h, false)
    this.camera.aspect = stage.w / stage.h
    this.post.resize()
    this.flood.uniforms.u_view.value.set(stage.w, stage.h)
    this.sheets.forEach((mat, i) => {
      const band = sheetPose(i, 0, stage)
      const f = wordField(WORDS[i], band.len, band.wid)
      const half = new Uint16Array(f.data.length)
      for (let k = 0; k < half.length; k++) half[k] = THREE.DataUtils.toHalfFloat(f.data[k])
      const tex = new THREE.DataTexture(half, f.w, f.h, THREE.RedFormat, THREE.HalfFloatType)
      tex.minFilter = tex.magFilter = THREE.LinearFilter
      tex.needsUpdate = true
      ;(mat.uniforms.u_field.value as THREE.Texture | null)?.dispose()
      mat.uniforms.u_field.value = tex
      mat.uniforms.u_dpr.value = 1
      mat.uniforms.u_labelSize.value.set(sheetLen(stage), sheetWid(stage))
      this.fieldMax[i] = f.max
    })
  }

  /** Which archive token is under the pointer, and where to label it (viewport px). */
  tokenAt(pointer: { x: number; y: number }): { id: string; x: number; y: number } | null {
    if (!this.tokenGroup.visible) return null
    const ndc = new THREE.Vector2((pointer.x / this.stage.w) * 2 - 1, 1 - (pointer.y / this.stage.h) * 2)
    const ray = new THREE.Raycaster()
    ray.setFromCamera(ndc, this.camera)
    const found = ray.intersectObjects(this.tokens, false)[0]
    if (!found) return null
    const at = found.object.position.clone().project(this.camera)
    return { id: found.object.name, x: ((at.x + 1) / 2) * this.stage.w, y: ((1 - at.y) / 2) * this.stage.h }
  }

  render(f: Frame): void {
    const { p, now, dt } = f
    const s = this.stage
    const raw = dt > 0 ? Math.abs(p - this.lastP) / dt : 0
    this.lastP = p
    this.speed += (Math.min(1, raw * 3.2) - this.speed) * Math.min(1, dt * 7)

    const cam = cameraPose(p, s)
    this.camera.position.set(cam.x, -cam.y, cam.z)
    this.camera.rotation.set(-cam.pitch * RAD, 0, cam.roll * RAD, 'YXZ')
    this.camera.fov = cam.fov
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()

    const hero = 1 - beat(p, [0.01, 0.11])
    const settle = 1 - beat(p, [BEATS.land[0], BEATS.land[1] - 0.02])
    this.sheets.forEach((mat, i) => {
      const u = mat.uniforms
      const o = sheetPose(i, p, s)
      const k = easeOut(clamp01((f.since - i * ENTER_STEP) / ENTER_S))
      const from = (i % 2 ? 1 : -1) * (1 - k)
      u.u_pos.value.set(o.x + from * s.w * 1.25, o.y, o.z + (1 - k) * 260)
      u.u_shape.value.set(o.len, o.wid, o.kappa, o.climb)
      u.u_size.value.set(o.len, o.wid)
      u.u_turn.value.set((o.heading + from * 38) * RAD, o.roll * RAD)
      u.u_wave.value.x = 9 * hero + 5 * settle * (1 - hero)
      u.u_wave.value.z = (1 - k) * 210
      u.u_time.value = now
      u.u_vivid.value = o.vivid
      u.u_lit.value = o.lit
      u.u_edge.value = o.lit > 0.001 ? 1 : 0
      // The shader places the sheet itself; this only tells the painter's sort how deep it is.
      this.meshes[i].position.set(o.x, -o.y, o.z)
      u.u_label.value.set(o.front, o.back)
      u.u_grow.value = o.swell >= 1 ? 9999 : o.swell * (this.fieldMax[i] + 3)

      // The letters melt shut around the pointer.
      const lx = f.pointer ? f.pointer.x - (s.w / 2 + o.x - o.len / 2) : 0
      const ly = f.pointer ? f.pointer.y - (s.h / 2 + o.y - o.wid / 2) : 0
      const near = f.pointer && hero > 0.01 && ly > -o.wid * 0.6 && ly < o.wid * 1.6 ? hero : 0
      this.melt[i] += (near - this.melt[i]) * Math.min(1, dt * 6)
      const m = this.meltAt[i]
      if (near) {
        m.x += (lx - m.x) * Math.min(1, dt * 9)
        m.y += (ly - m.y) * Math.min(1, dt * 9)
      }
      u.u_melt.value.set(m.x, m.y, o.wid * 0.52, this.melt[i] * o.wid * 0.17)

      const l = beat(p, [BEATS.land[0], BEATS.land[1]])
      const done = p > BEATS.land[1] - (COUNT - 1 - i) * 0.018 - 0.008
      if (done && !this.landed[i] && l > 0) {
        const col = s.columns[i]
        this.hit = { at: now, x: (col.x + col.w / 2) / s.w, y: 1 - (col.y + col.h / 2) / s.h }
        this.onLand?.(i)
      }
      this.landed[i] = done
    })

    const turn = quarterTurns(p)
    const fu = this.flood.uniforms
    fu.u_time.value = now
    fu.u_turn.value = turn
    fu.u_flood.value = floodMix(p)
    fu.u_paper.value = paperMix(p)
    fu.u_shadow.value = beat(p, BEATS.curl) * settle

    const mix = tokenMix(p)
    this.tokenGroup.visible = mix > 0.002
    if (this.tokenGroup.visible) {
      const R = ringRadius(s)
      const size = R * 0.24
      this.tokens.forEach((t, j) => {
        const a = (j / this.tokens.length) * Math.PI * 2 + turn * 0.62 + now * 0.07
        const r = R * (1.52 + 0.16 * Math.sin(j * 2.4)) * (1 + (1 - mix) * 1.6)
        // Passing in front they swing high or low, so they frame the sheet instead of covering its text.
        const near = Math.max(0, Math.cos(a))
        const lane = j % 2 ? 1 : -1
        const y = R * (0.5 * Math.sin(j * 2.39996 + now * 0.25) * (1 - near) + lane * near * 0.86)
        t.position.set(Math.sin(a) * r, y, Math.cos(a) * r)
        t.rotation.set(0.35 * Math.sin(now * 0.6 + j), 0.75 * Math.sin(now * 0.45 + j * 2 + turn), 0.25 * Math.sin(now * 0.5 + j * 1.3))
        t.scale.setScalar(size * mix)
      })
    }

    const age = now - this.hit.at
    const strength = age < 0.7 ? Math.pow(1 - age / 0.7, 2) : 0
    const fx = 1 - paperMix(p)
    this.post.render(this.scene, this.camera, {
      fx,
      smear: this.speed * fx,
      hit: [this.hit.x, this.hit.y, age * 1.7, strength],
      time: now,
    })
    this.adapt(dt)
  }

  /** If frames run long for a while, draw fewer pixels rather than fewer frames. */
  private adapt(dt: number): void {
    if (dt <= 0) return
    this.slow = dt > 0.024 ? this.slow + 1 : Math.max(0, this.slow - 0.5)
    if (this.slow > 24 && this.scale > 0.6) {
      this.slow = 0
      this.scale *= 0.82
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * this.scale)
      this.renderer.setSize(this.stage.w, this.stage.h, false)
      this.post.resize()
    }
  }

  dispose(): void {
    disposeDeep(this.scene)
    this.env?.dispose()
    this.post.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
