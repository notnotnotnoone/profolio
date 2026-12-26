/** The opening's renderer: draws whatever flight.ts says at progress p. No scroll or DOM logic here. */
import * as THREE from 'three'
import { ARCHIVE, FLAGSHIPS } from '../data/projects'
import patterns from '../gl/shaders/patterns.glsl?raw'
import { groundFirst, paletteUniform } from '../gl/uniforms'
import { hookTexture, wallpaper } from './art'
import {
  BEATS,
  beat,
  blastMix,
  cameraPose,
  cardShadow,
  cardWid,
  clamp01,
  COUNT,
  floodMix,
  HITS,
  nameMix,
  pageTurns,
  paintOrder,
  paperMix,
  quarterTurns,
  ringRadius,
  rotation,
  sheetLen,
  sheetPose,
  sheetWid,
  SLAPS,
  smooth,
  tableMix,
  tokenMix,
  type Camera,
  type Sheet,
  type Stage,
} from './flight'
import { WORDS } from './glyphs'
import { disposeDeep, keycap, keycapGeometry, smoothOutline, studioEnvironment } from './keycap'
import { Post } from './post'
import { wordField } from './sdf'
import floodFrag from './shaders/flood.frag.glsl?raw'
import floodVert from './shaders/flood.vert.glsl?raw'
import sheetFrag from './shaders/sheet.frag.glsl?raw'
import shadowFrag from './shaders/shadow.frag.glsl?raw'
import shadowVert from './shaders/shadow.vert.glsl?raw'
import sheetVert from './shaders/sheet.vert.glsl?raw'
import { ORANGE, PAPER, WORLDS } from './worlds'

const RAD = Math.PI / 180
/** Seconds each word takes to fly in, and the delay between words. */
const ENTER_S = 1.2
const ENTER_STEP = 0.085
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

/** 0..1: in at full speed, a little past the mark, and back. */
const slam = (t: number) => 1 - (1 - t) ** 2 * Math.exp(-5.5 * t) * Math.cos(7 * t)

/** A sheet as two printed faces and the four cut edges between them. The front face comes last, so a thin sheet draws that alone. */
function stock(): { geometry: THREE.BufferGeometry; front: number; total: number } {
  const at: number[] = []
  const wall: number[] = []
  const index: number[] = []
  const grid = (nx: number, ny: number, put: (u: number, v: number) => number[], out: [number, number]) => {
    const base = at.length / 3
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        at.push(...put(i / nx - 0.5, j / ny - 0.5))
        wall.push(...out)
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i
        index.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1)
      }
  }
  grid(96, 6, (u, v) => [u, v, -0.5], [0, 0])
  grid(96, 1, (u, v) => [u, -0.5, v], [0, -1])
  grid(96, 1, (u, v) => [u, 0.5, v], [0, 1])
  grid(6, 1, (u, v) => [-0.5, u, v], [-1, 0])
  grid(6, 1, (u, v) => [0.5, u, v], [1, 0])
  const front = index.length
  grid(96, 6, (u, v) => [u, v, 0.5], [0, 0])
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  geometry.setAttribute('a_wall', new THREE.Float32BufferAttribute(wall, 2))
  geometry.setIndex(index)
  return { geometry, front, total: index.length }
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
  private shadows: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = []
  private fieldMax: number[] = WORLDS.map(() => 0)
  private flood: THREE.ShaderMaterial
  private tokens: THREE.Mesh[] = []
  private tokenGroup = new THREE.Group()
  private env: THREE.Texture | null = null
  private aniso: number
  private melt = WORLDS.map(() => 0)
  private meltAt = WORLDS.map(() => ({ x: 0, y: 0 }))
  private lastP = 0
  /** Scroll speed, signed and smoothed, about -1..1: what the loose parts respond to. */
  private pull = 0
  private speed = 0
  private look = { x: 0, y: 0 }
  private poses: Sheet[] = []
  private order: number[] = []
  private rot: number[] = []
  private cast: number[] = []
  private faces = { front: 0, total: 0 }
  private shock: [number, number, number, number] = [0.5, 0.5, 0, 0]
  private closed = false
  private hit = { at: -10, x: 0.5, y: 0.5 }
  private landed = WORLDS.map(() => false)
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
        u_nameAspect: { value: wall.aspects },
        u_shadow: { value: 0 },
        u_ink: { value: 1 },
        u_card: { value: WORLDS.map(() => new THREE.Vector4()) },
        u_cast: { value: WORLDS.map(() => new THREE.Vector3()) },
      },
    })
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.flood)
    back.frustumCulled = false
    back.renderOrder = -10
    this.scene.add(back)

    const { geometry, front, total } = stock()
    this.faces = { front, total }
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
          u_rot: { value: new THREE.Matrix3() },
          u_warp: { value: 0 },
          u_thick: { value: 0 },
          u_paint: { value: vec(linear(w.flood)) },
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
          u_label: { value: 0 },
          u_labelSize: { value: new THREE.Vector2(1, 1) },
          u_ink: { value: vec(linear(w.ink)) },
          u_lit: { value: 0 },
          u_edge: { value: 1 },
        },
      })
      // Shared buffers, but its own draw range.
      const own = new THREE.BufferGeometry()
      own.setAttribute('position', geometry.getAttribute('position'))
      own.setAttribute('a_wall', geometry.getAttribute('a_wall'))
      own.setIndex(geometry.getIndex())
      const mesh = new THREE.Mesh(own, mat)
      mesh.frustumCulled = false
      this.sheets.push(mat)
      this.meshes.push(mesh)
      this.scene.add(mesh)
    })
    const plane = new THREE.PlaneGeometry(1, 1)
    this.shadows = WORLDS.map(() => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: shadowVert,
        fragmentShader: shadowFrag,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { u_half: { value: new THREE.Vector2() }, u_mid: { value: new THREE.Vector2() }, u_soft: { value: 1 }, u_dark: { value: 0 } },
      })
      const mesh = new THREE.Mesh(plane, mat)
      mesh.frustumCulled = false
      this.scene.add(mesh)
      return mesh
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
    // Drawn once now, unseen, so no texture is still waiting to be sent when the keycaps first appear.
    this.camera.position.z = this.stage.h * 2
    this.post.render(this.scene, this.camera, { fx: 1, smear: 0, hit: this.shock, time: 0 })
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
    // Once cards are stacking up the caps are mostly behind them.
    if (!this.tokenGroup.visible || this.lastP > SLAPS[0]) return null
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
    const raw = dt > 0 ? Math.max(-1, Math.min(1, ((p - this.lastP) / dt) * 3)) : 0
    this.lastP = p
    this.pull += (raw - this.pull) * (1 - Math.exp(-dt * 6))
    this.speed = Math.abs(this.pull)
    // Everything driven by time or speed is let go of as the cards are dealt.
    const loose = 1 - beat(p, [BEATS.fan[1], HITS[0]], smooth)

    for (let i = 0; i < COUNT; i++) this.poses[i] = sheetPose(i, p, s)
    const cam = cameraPose(p, s)
    this.aim(f, cam, loose)
    paintOrder(this.poses, cam, p, this.order)
    for (let k = 0; k < COUNT; k++) this.meshes[this.order[k]].renderOrder = k
    for (let i = 0; i < COUNT; i++) this.sheet(i, f, loose)

    this.ground(p)

    const fu = this.flood.uniforms
    for (let i = 0; i < COUNT; i++) {
      const c = cardShadow(this.poses[i], cam, s, p, this.cast)
      fu.u_card.value[i].set(c[0], c[1], c[2], c[3])
      fu.u_cast.value[i].set(c[4], c[5], c[6])
    }
    fu.u_time.value = now
    fu.u_turn.value = pageTurns(p)
    fu.u_flood.value = floodMix(p)
    fu.u_paper.value = paperMix(p)
    fu.u_ink.value = nameMix(p)
    fu.u_shadow.value = beat(p, BEATS.curl) * (1 - beat(p, [BEATS.fan[0], BEATS.fan[1]]))

    this.caps(p, now, quarterTurns(p))

    const shut = p >= SLAPS[COUNT - 1]
    if (shut && !this.closed && p < BEATS.fan[0]) this.hit = { at: now, x: 0.5, y: 0.5 }
    this.closed = shut
    const age = now - this.hit.at
    const fx = 1 - paperMix(p)
    this.shock[0] = this.hit.x
    this.shock[1] = this.hit.y
    this.shock[2] = age * 1.7
    this.shock[3] = age < 0.7 ? Math.pow(1 - age / 0.7, 2) * (p < HITS[0] ? 1 : 0) * (1 - beat(p, [0.982, 1], smooth)) : 0
    this.post.render(this.scene, this.camera, { fx, smear: this.speed * 0.6 * fx, hit: this.shock, time: now })
    this.adapt(dt)
  }

  /** The camera: the choreography's, plus a slight lean toward the pointer. */
  private aim({ p, dt, since, pointer }: Frame, cam: Camera, loose: number): void {
    const s = this.stage
    const ease = 1 - Math.exp(-dt * 4)
    this.look.x += ((pointer ? pointer.x / s.w - 0.5 : 0) - this.look.x) * ease
    this.look.y += ((pointer ? pointer.y / s.h - 0.5 : 0) - this.look.y) * ease
    const lean = beat(p, BEATS.curl) * loose
    const yaw = (this.look.x * 7 * lean) * RAD
    const pitch = (this.look.y * 5 * lean) * RAD
    // Swing the camera round the origin and turn it by the same amount, so the subject stays put.
    const x = cam.x * Math.cos(yaw) + cam.z * Math.sin(yaw)
    const z = -cam.x * Math.sin(yaw) + cam.z * Math.cos(yaw)
    this.camera.position.set(x, -cam.y + pitch * z, z)
    // The words landing give it a knock.
    const knock = since > 0.1 && since < 1.4 ? Math.sin((since - 0.1) * 17) * Math.exp(-(since - 0.1) * 6) * (1 - p) ** 12 : 0
    this.camera.rotation.set(-cam.pitch * RAD - pitch, cam.yaw * RAD + yaw, (cam.roll + this.pull * 2.2 * lean + knock * 1.1) * RAD, 'YXZ')
    this.camera.fov = cam.fov
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
  }

  private sheet(i: number, f: Frame, loose: number): void {
    const { p, now, dt } = f
    const s = this.stage
    const u = this.sheets[i].uniforms
    const o = this.poses[i]
    const hero = 1 - beat(p, [0.005, 0.09])
    const k = slam(clamp01((f.since - i * ENTER_STEP) / ENTER_S))
    const from = (i % 2 ? 1 : -1) * (1 - k)
    o.heading += from * 34
    o.roll += from * 7
    // Cards only ever sway in their own plane, so they cannot touch.
    const fanned = beat(p, BEATS.fan, smooth) * loose
    const slot = i - (COUNT - 1) / 2
    o.roll += fanned * (0.9 * Math.sin(now * 1.1 + i * 0.9) + slot * this.pull * 5)
    o.x += fanned * slot * this.pull * 26
    u.u_pos.value.set(o.x + from * s.w * 1.2, o.y + o.card * loose * 4 * Math.sin(now * 1.3), o.z + (1 - k) * 260)
    u.u_shape.value.set(o.len, o.wid, o.kappa, o.climb)
    u.u_size.value.set(o.len, o.wid)
    u.u_warp.value = o.warp
    u.u_thick.value = o.thick
    if (o.thick > 0) this.meshes[i].geometry.setDrawRange(0, this.faces.total)
    else this.meshes[i].geometry.setDrawRange(this.faces.front, this.faces.total - this.faces.front)
    const m = rotation(o, this.rot)
    u.u_rot.value.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8])
    u.u_wave.value.x = (9 * hero + (5 + 16 * this.speed) * (1 - hero)) * (1 - o.card)
    u.u_wave.value.z = (1 - k) * 230
    u.u_time.value = now
    u.u_vivid.value = o.vivid
    u.u_lit.value = o.lit
    u.u_edge.value = Math.min(1, Math.max(o.lit, tableMix(p)) * 5)
    u.u_label.value = o.front
    u.u_grow.value = o.swell >= 1 ? 9999 : o.swell * (this.fieldMax[i] + 3)

    // The letters melt shut around the pointer.
    const lx = f.pointer ? f.pointer.x - (s.w / 2 + o.x - o.len / 2) : 0
    const ly = f.pointer ? f.pointer.y - (s.h / 2 + o.y - o.wid / 2) : 0
    const near = f.pointer && hero > 0.01 && ly > -o.wid * 0.6 && ly < o.wid * 1.6 ? hero : 0
    this.melt[i] += (near - this.melt[i]) * Math.min(1, dt * 6)
    const at = this.meltAt[i]
    if (near) {
      at.x += (lx - at.x) * Math.min(1, dt * 9)
      at.y += (ly - at.y) * Math.min(1, dt * 9)
    }
    u.u_melt.value.set(at.x, at.y, o.wid * 0.52, this.melt[i] * o.wid * 0.17)

    const done = p >= HITS[i]
    if (done && !this.landed[i]) {
      const col = s.columns[i]
      this.hit = { at: now, x: (col.x + col.w / 2) / s.w, y: 1 - (col.y + col.h / 2) / s.h }
      this.onLand?.(i)
    }
    this.landed[i] = done
  }

  /** Shadows on the table: wide and faint from high up, small and dark once the card is down. */
  private ground(p: number): void {
    const table = tableMix(p)
    const down = HITS.filter((at) => p >= at).length
    this.shadows.forEach((mesh, i) => {
      const o = this.poses[i]
      mesh.visible = table > 0.01
      if (!mesh.visible) return
      const high = Math.max(0, o.z) / this.stage.h
      const u = mesh.material.uniforms
      u.u_half.value.set(o.len / 2, o.wid / 2)
      u.u_mid.value.set(o.x + o.z * 0.1, o.y + o.z * 0.06)
      u.u_soft.value = 9 + high * 180
      u.u_dark.value = (table * 0.62) / (1 + high * 1.6)
      mesh.renderOrder = p < HITS[i] ? down - 0.5 : -0.5
    })
  }

  /** The archive's keycaps: loose in the ring's wake, drawn in as it winds up, thrown clear when the stack closes. */
  private caps(p: number, now: number, turn: number): void {
    const mix = tokenMix(p)
    this.tokenGroup.visible = mix > 0.002
    if (!this.tokenGroup.visible) return
    const s = this.stage
    const R = ringRadius(s)
    const tight = beat(p, [BEATS.gather[0], SLAPS[2]], smooth)
    const blast = blastMix(p)
    const out = 1 - (1 - blast) ** 2
    const reach = Math.hypot(s.w, s.h) * 0.3
    this.tokens.forEach((t, j) => {
      // Each one answers the ring a different moment late, so a whip strings them out.
      const late = quarterTurns(Math.max(0, p - 0.004 - 0.0045 * (j % 4)))
      const a = (j / this.tokens.length) * Math.PI * 2 + late * 0.62 + now * 0.07 + this.pull * 0.12 * ((j % 3) + 1)
      const drag = turn - late
      const r = R * (1.52 + 0.16 * Math.sin(j * 2.4) + 0.3 * drag - 0.55 * tight) * (1 + (1 - mix) * 1.6)
      // Passing in front they swing high or low, so they frame the sheet instead of covering its text.
      const near = Math.max(0, Math.cos(a))
      const lane = j % 2 ? 1 : -1
      const y = R * (0.5 * Math.sin(j * 2.39996 + now * 0.25) * (1 - near) + lane * near * 0.86)
      const x = Math.sin(a) * r
      const away = 1 / Math.max(1, Math.hypot(x, y))
      t.position.set(x + x * away * reach * out, y + y * away * reach * out, Math.cos(a) * r * (1 - out) + Math.max(R, cardWid(s)) * 1.7 * out)
      t.rotation.set(
        0.35 * Math.sin(now * 0.6 + j) + out * 5,
        0.75 * Math.sin(now * 0.45 + j * 2 + turn) + drag * 1.4,
        0.25 * Math.sin(now * 0.5 + j * 1.3) + out * 4 * lane,
      )
      t.scale.setScalar(R * 0.24 * mix)
    })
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
