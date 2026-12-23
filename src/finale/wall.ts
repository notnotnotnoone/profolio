/**
 * The finale: the handle again, now as fourteen solid blocks. They drop into a wall, the project
 * keycaps rain down in front of it, and everything can be picked up and thrown.
 * World units: the view is VIEW_H tall at the wall's face; y is up.
 */
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { FLAGSHIPS } from '../data/projects'
import type { PanelIndex } from '../deck/deckState'
import { groundFirst } from '../gl/uniforms'
import { Faces } from '../world/faces'
import { glyph, letterBoxes, trace, WORDS } from '../world/glyphs'
import { disposeDeep, keycap, KEYCAP_DEPTH, keycapGeometry, studioEnvironment } from '../world/keycap'
import { ALL_PROJECTS } from '../world/worlds'

const VIEW_H = 10
const DEPTH = 1.15
const STEP = 1 / 60
/** Seconds between letters as the wall goes up, and between keycaps after it. */
const BRICK_EVERY = 0.085
const CAP_EVERY = 0.12
/** Texture px per world unit on the letters' faces. */
const FACE_PX = 96

type Piece = {
  mesh: THREE.Object3D
  body: RAPIER.RigidBody
  kind: 'letter' | 'cap'
  id: string
  dropAt: number
  live: boolean
  home: { x: number; y: number; z: number }
}

type Held = {
  piece: Piece
  z: number
  offset: THREE.Vector3
  goal: THREE.Vector3
  moved: number
  at: { x: number; y: number }
}

export type WallOptions = {
  /** Impact, 0..1. */
  onKnock: (force: number) => void
  onHover: (id: string | null, x: number, y: number) => void
  onPick: (id: string) => void
}

const faceDpr = () => Math.min(window.devicePixelRatio || 1, 1.5)
const nextFrame = () => new Promise(requestAnimationFrame)

export class Wall {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.5, 80)
  private world: RAPIER.World | null = null
  private events: RAPIER.EventQueue | null = null
  private pieces: Piece[] = []
  private env: THREE.Texture | null = null
  private faces: Faces
  private faceTurn = 0
  private frame = 0
  /** Something is still in motion (or was a moment ago, so its last shadow gets drawn). */
  private moving = 2
  private halfW = 8
  private clock = 0
  private bank = 0
  private started = false
  private freed = false
  private size = { w: 1, h: 1 }
  private ray = new THREE.Raycaster()
  private held: Held | null = null
  /** Bumped by every rebuild, so a slow one can tell it has been overtaken. */
  private build = 0

  private constructor(
    canvas: HTMLCanvasElement,
    private o: WallOptions,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setClearColor(0, 0)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.faces = new Faces(this.renderer)
  }

  static async create(canvas: HTMLCanvasElement, w: number, h: number, o: WallOptions): Promise<Wall> {
    await RAPIER.init()
    const wall = new Wall(canvas, o)
    // Spread over many frames: this runs while the visitor is still scrolling the section above.
    await nextFrame()
    wall.light()
    await nextFrame()
    wall.measure(w, h)
    await wall.populate()
    await wall.warm()
    return wall
  }

  /** Builds shaders and uploads textures before anything is on screen. */
  private async warm(): Promise<void> {
    await this.renderer.compileAsync(this.scene, this.camera)
    this.renderer.shadowMap.needsUpdate = true
    const maps = new Set<THREE.Texture>()
    for (const p of this.pieces)
      for (const m of [(p.mesh as THREE.Mesh).material].flat()) {
        const map = (m as THREE.MeshPhysicalMaterial).map
        if (map && !map.isRenderTargetTexture) maps.add(map)
      }
    for (const map of maps) {
      await nextFrame()
      this.renderer.initTexture(map)
    }
  }

  private light(): void {
    this.env = studioEnvironment(this.renderer)
    this.scene.environment = this.env
    this.scene.environmentIntensity = 0.55
    const sun = new THREE.DirectionalLight('#fff4e6', 1.9)
    sun.position.set(-5, 11, 11)
    sun.castShadow = true
    sun.shadow.mapSize.set(1536, 1536)
    sun.shadow.radius = 5
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.03
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -10, near: 1, far: 40 })
    this.scene.add(sun)

    const shade = new THREE.ShadowMaterial({ color: '#7a1500', opacity: 0.42 })
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), shade)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    const back = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), shade)
    back.position.set(0, 20, -3)
    back.receiveShadow = true
    this.scene.add(floor, back)
  }

  private measure(w: number, h: number): void {
    this.size = { w, h }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    const d = VIEW_H / 2 / Math.tan((this.camera.fov * Math.PI) / 360)
    this.camera.position.set(0, VIEW_H * 0.5 - 0.35, d + DEPTH / 2)
    this.camera.lookAt(0, VIEW_H * 0.5 - 1.3, 0)
    this.camera.updateProjectionMatrix()
    this.halfW = (VIEW_H * w) / h / 2
  }

  private letterMaterials(kind: PanelIndex, ground: string, tex: THREE.Texture): THREE.Material[] {
    const finish = [
      { roughness: 0.55, specularIntensity: 0.3, clearcoat: 0.22, clearcoatRoughness: 0.03 },
      { roughness: 0.35, color: '#dfe4ea', clearcoat: 0.6, clearcoatRoughness: 0.08, iridescence: 0.7, iridescenceIOR: 1.4 },
      { roughness: 0.9, specularIntensity: 0.25 },
      { roughness: 0.75, color: '#dcd8d0' },
    ][kind]
    const face = new THREE.MeshPhysicalMaterial({ map: tex, ...finish })
    if (kind === 0) {
      face.emissive.set('#fff')
      face.emissiveMap = tex
      face.emissiveIntensity = 0.7
    }
    return [face, new THREE.MeshPhysicalMaterial({ ...finish, color: ground })]
  }

  private async populate(): Promise<void> {
    const build = ++this.build
    const W = this.halfW
    const geo = keycapGeometry()
    const caps = await Promise.all(ALL_PROJECTS.map((p) => keycap(p, geo, 4)))
    if (build !== this.build) return

    const world = new RAPIER.World({ x: 0, y: -26, z: 0 })
    world.timestep = STEP
    this.world = world
    this.events = new RAPIER.EventQueue(true)
    const fixed = (x: number, y: number, z: number, hx: number, hy: number, hz: number) =>
      world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.9).setRestitution(0.12))
    fixed(0, -1, 0, 60, 1, 30)
    fixed(-W - 1, 20, 0, 1, 40, 30)
    fixed(W + 1, 20, 0, 1, 40, 30)
    // Nearer the viewer the frame is narrower, so the keycaps get their own, closer sides.
    fixed(-W * 0.86 - 1, 20, 2.75, 1, 40, 1.9)
    fixed(W * 0.86 + 1, 20, 2.75, 1, 40, 1.9)
    fixed(0, 20, -4, 60, 40, 1)
    fixed(0, 20, 4.1, 60, 40, 1)

    // The wall: noone at the bottom, then three nots, spanning most of the view.
    const rowW = W * 2 * 0.93
    const rowH = Math.min(1.72, rowW * 0.3)
    const bevel = 0.055
    let order = 0
    ;[...WORDS].reverse().forEach((word, r) => {
      const kind = (WORDS.length - 1 - r) as PanelIndex
      const ground = groundFirst(FLAGSHIPS[kind].palette)[0]
      const tex = this.faces.make(kind, Math.round(rowW * FACE_PX), Math.round(rowH * FACE_PX))
      this.faces.paint(kind, performance.now() / 1000, faceDpr())
      const materials = this.letterMaterials(kind, ground, tex)
      letterBoxes(word.length, rowW, rowH).forEach((box, i) => {
        const g = glyph(word[i], box.w, rowH)
        const shape = new THREE.Shape()
        trace(shape, g.outer, 0, 0, true)
        for (const hole of g.holes) {
          const path = new THREE.Path()
          trace(path, hole, 0, 0, true)
          shape.holes.push(path)
        }
        const block = new THREE.ExtrudeGeometry(shape, {
          depth: DEPTH - bevel * 2,
          bevelEnabled: true,
          bevelThickness: bevel,
          bevelSize: bevel,
          bevelOffset: -bevel,
          bevelSegments: 3,
          curveSegments: 10,
        })
        // Shape space runs 0..w, 0..-h: give the face its slice of the word's texture, then centre it.
        const pos = block.attributes.position
        const uv = block.attributes.uv
        for (let k = 0; k < pos.count; k++) uv.setXY(k, (pos.getX(k) + box.x) / rowW, 1 + pos.getY(k) / rowH)
        block.translate(-box.w / 2, rowH / 2, -(DEPTH - bevel * 2) / 2)
        this.add(new THREE.Mesh(block, materials), RAPIER.ColliderDesc.cuboid(box.w / 2, rowH / 2, DEPTH / 2).setDensity(0.4), {
          kind: 'letter',
          id: word[i],
          dropAt: order++ * BRICK_EVERY,
          home: { x: -rowW / 2 + box.x + box.w / 2, y: rowH / 2 + r * (rowH + 0.004), z: 0 },
        })
      })
    })

    const capsFrom = order * BRICK_EVERY + 0.75
    const size = Math.min(1.12, W * 0.26)
    const half = size / 2
    caps.forEach((mesh, i) => {
      mesh.scale.setScalar(size)
      const lane = ((i * 5) % caps.length) / (caps.length - 1)
      this.add(mesh, RAPIER.ColliderDesc.roundCuboid(half - 0.09, half - 0.09, (size * KEYCAP_DEPTH) / 2 - 0.09, 0.09).setDensity(7), {
        kind: 'cap',
        id: mesh.name,
        dropAt: capsFrom + i * CAP_EVERY,
        home: { x: (lane - 0.5) * W * 1.5, y: VIEW_H + 1.4, z: 1.5 + (i % 3) * 0.45 },
      })
    })
    this.reset()
  }

  private add(mesh: THREE.Object3D, shape: RAPIER.ColliderDesc, p: Pick<Piece, 'kind' | 'id' | 'dropAt' | 'home'>): void {
    const world = this.world!
    mesh.castShadow = true
    mesh.receiveShadow = true
    this.scene.add(mesh)
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(p.kind === 'cap').setAngularDamping(0.35))
    shape
      .setFriction(0.75)
      .setRestitution(p.kind === 'cap' ? 0.3 : 0.05)
      .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
      .setContactForceEventThreshold(60)
    world.createCollider(shape, body)
    this.pieces.push({ mesh, body, live: false, ...p })
  }

  /** Clears the stage and drops everything in again. */
  reset(): void {
    this.held = null
    this.clock = 0
    this.freed = false
    for (const p of this.pieces) {
      p.live = false
      p.mesh.visible = false
      p.body.setEnabled(false)
    }
  }

  start(): void {
    this.started = true
  }

  private drop(p: Piece): void {
    p.live = true
    p.mesh.visible = true
    const b = p.body
    b.setEnabled(true)
    b.setAngvel({ x: 0, y: 0, z: 0 }, false)
    if (p.kind === 'letter') {
      // Bricks fall dead straight until the wall is up; only then can they topple.
      b.setEnabledRotations(false, false, false, false)
      b.setEnabledTranslations(false, true, false, false)
      b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, false)
      b.setTranslation({ x: p.home.x, y: VIEW_H + 2.2, z: 0 }, true)
      b.setLinvel({ x: 0, y: -13, z: 0 }, true)
      return
    }
    const spin = () => Math.random() * 5 - 2.5
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 1.2, Math.random() * 1.2, Math.random() * 3))
    b.setRotation(q, false)
    b.setTranslation(p.home, true)
    b.setLinvel({ x: (Math.random() - 0.5) * 3, y: -7, z: 0 }, true)
    b.setAngvel({ x: spin(), y: spin(), z: spin() }, true)
  }

  private step(world: RAPIER.World, events: RAPIER.EventQueue): void {
    this.clock += STEP
    let pending = false
    let lastBrick = 0
    for (const p of this.pieces) {
      if (p.kind === 'letter') lastBrick = Math.max(lastBrick, p.dropAt)
      if (p.live) continue
      if (this.clock >= p.dropAt) this.drop(p)
      else if (p.kind === 'letter') pending = true
    }
    if (!this.freed && !pending && this.clock > lastBrick + 0.62) {
      this.freed = true
      for (const p of this.pieces) {
        if (p.kind !== 'letter') continue
        p.body.setEnabledTranslations(true, true, true, true)
        p.body.setEnabledRotations(true, true, true, true)
      }
    }
    if (this.held) {
      const { piece, goal } = this.held
      const at = piece.body.translation()
      const k = 15
      piece.body.setLinvel({ x: (goal.x - at.x) * k, y: (goal.y - at.y) * k, z: (goal.z - at.z) * k }, true)
      const s = piece.body.angvel()
      piece.body.setAngvel({ x: s.x * 0.92, y: s.y * 0.92, z: s.z * 0.92 }, true)
    }
    world.step(events)
    let force = 0
    events.drainContactForceEvents((e) => {
      force = Math.max(force, e.totalForceMagnitude())
    })
    if (force > 160) this.o.onKnock(Math.min(1, force / 1600))
  }

  render(dt: number, now: number): void {
    if (this.started && this.world && this.events) {
      this.bank = Math.min(this.bank + dt, STEP * 3)
      while (this.bank >= STEP) {
        this.step(this.world, this.events)
        this.bank -= STEP
      }
    }
    const awake = this.started && this.pieces.some((p) => !p.live || !p.body.isSleeping())
    this.moving = awake ? 2 : Math.max(0, this.moving - 1)
    // With everything at rest only the slow textures change: every other frame shows the same picture.
    if (!this.moving && this.frame++ % 2) return
    this.renderer.shadowMap.needsUpdate = this.moving > 0
    for (const p of this.pieces) {
      if (!p.live) continue
      const t = p.body.translation()
      const r = p.body.rotation()
      p.mesh.position.set(t.x, t.y, t.z)
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w)
    }
    // One word's texture is repainted per frame, so the letters stay alive for a quarter of the cost.
    this.faces.paint(this.faceTurn++ % 4, now, faceDpr())
    this.renderer.render(this.scene, this.camera)
  }

  private aim(x: number, y: number): void {
    this.ray.setFromCamera(new THREE.Vector2((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2), this.camera)
  }

  private cast(x: number, y: number): { piece: Piece; point: THREE.Vector3 } | null {
    this.aim(x, y)
    const live = this.pieces.filter((p) => p.live).map((p) => p.mesh)
    const hit = this.ray.intersectObjects(live, false)[0]
    const piece = hit && this.pieces.find((p) => p.mesh === hit.object)
    return piece ? { piece, point: hit.point } : null
  }

  private onPlane(x: number, y: number, z: number): THREE.Vector3 {
    this.aim(x, y)
    const { origin, direction } = this.ray.ray
    return origin.clone().addScaledVector(direction, (z - origin.z) / direction.z)
  }

  /** Is there something to grab here? (Lets touch decide between throwing and scrolling.) */
  hits(x: number, y: number): boolean {
    return this.cast(x, y) !== null
  }

  grab(x: number, y: number): boolean {
    const hit = this.cast(x, y)
    if (!hit || (hit.piece.kind === 'letter' && !this.freed)) return false
    const { piece, point } = hit
    const at = piece.body.translation()
    this.held = {
      piece,
      z: point.z,
      offset: new THREE.Vector3(at.x - point.x, at.y - point.y, 0),
      goal: new THREE.Vector3(at.x, at.y, at.z),
      moved: 0,
      at: { x, y },
    }
    piece.body.wakeUp()
    return true
  }

  move(x: number, y: number): void {
    const h = this.held
    if (h) {
      h.moved += Math.hypot(x - h.at.x, y - h.at.y)
      h.at = { x, y }
      const p = this.onPlane(x, y, h.z).add(h.offset)
      const W = this.halfW - 0.4
      h.goal.set(Math.max(-W, Math.min(W, p.x)), Math.max(0.5, Math.min(VIEW_H + 1, p.y)), h.goal.z)
      this.o.onHover(null, x, y)
      return
    }
    const hit = this.cast(x, y)
    this.o.onHover(hit ? (hit.piece.kind === 'cap' ? hit.piece.id : 'letter') : null, x, y)
  }

  release(): void {
    const h = this.held
    this.held = null
    if (!h) return
    if (h.moved < 6) {
      if (h.piece.kind === 'cap') this.o.onPick(h.piece.id)
      return
    }
    // A flick also carries into the wall, or there would be nothing to hit.
    const v = h.piece.body.linvel()
    const fast = Math.hypot(v.x, v.y)
    if (h.piece.kind !== 'cap' || fast <= 6) return
    const k = Math.min(1, 34 / fast)
    h.piece.body.setLinvel({ x: v.x * k, y: v.y * k, z: -Math.min(38, 12 + fast) }, true)
  }

  resize(w: number, h: number): void {
    const before = this.halfW
    this.measure(w, h)
    if (Math.abs(before - this.halfW) < 0.05) return
    // The wall is cut to the window's width, so a new width needs a new wall.
    this.held = null
    for (const p of this.pieces) {
      this.scene.remove(p.mesh)
      disposeDeep(p.mesh)
    }
    this.pieces = []
    this.world?.free()
    this.events?.free()
    this.world = null
    this.events = null
    void this.populate()
  }

  dispose(): void {
    this.build++
    disposeDeep(this.scene)
    this.env?.dispose()
    this.faces.dispose()
    this.world?.free()
    this.events?.free()
    this.world = null
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
