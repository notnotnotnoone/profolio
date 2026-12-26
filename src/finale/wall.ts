/**
 * The finale: the handle again, now as fourteen solid blocks. They drop into a wall, faster and
 * faster, then a held breath, then the last one slams home and shakes the project keycaps loose.
 * Everything can be picked up and thrown.
 * World units: the view is VIEW_H tall at the wall's face; y is up.
 */
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { FLAGSHIPS } from '../data/projects'
import { clamp, spring, type Spring } from '../archive/roll'
import { PANEL_COUNT, type PanelIndex } from '../deck/deckState'
import { groundFirst } from '../gl/uniforms'
import { Faces } from '../world/faces'
import { glyph, letterBoxes, trace, WALL_ROWS, WORDS } from '../world/glyphs'
import { disposeDeep, keycap, KEYCAP_DEPTH, keycapGeometry, studioEnvironment } from '../world/keycap'
import { ALL_PROJECTS } from '../world/worlds'

const VIEW_H = 10
const DEPTH = 1.15
const STEP = 1 / 60
/**
 * When each letter falls, seconds, bottom row first. Every row is quicker than the one under it, and
 * the very last letter waits: the pause is what makes it land.
 */
const DROPS = [0, 0.2, 0.37, 0.52, 0.65, 0.86, 0.98, 1.08, 1.22, 1.31, 1.39, 1.5, 1.58, 2.12]
/** Falling speed: a steady drop for the many, a slam for the last. */
const FALL = 15
const SLAM = 38
/** All the keycaps leave within this long of the slam. */
const BURST = 0.34
/** A cleared stage: everything hops, drops through the floor, and the build starts over. */
const CLEAR = 0.85
/** Nothing real moves faster; past it, things start to pass through each other. */
const TOP_SPEED = 42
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
  w: number
  h: number
  /** Where the last two physics steps left it. What is drawn lies in between. */
  was: Pose
  is: Pose
  /** Fall speed going into the current step, to tell a landing by. */
  fell: number
  /** How far it is squashed, as a share of its height, and how far that lets down whatever is above. */
  give: Spring
  sink: number
  under: { piece: Piece; share: number }[]
  /** Tilt towards a pointer resting on it, radians, and the lift that goes with it. */
  tipX: Spring
  tipY: Spring
  lift: Spring
}

type Pose = { p: THREE.Vector3; q: THREE.Quaternion }

type Held = {
  piece: Piece
  z: number
  /** The grabbed spot, in the piece's own space: it hangs and swings from here. */
  local: THREE.Vector3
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
const rest = (): Spring => ({ x: 0, v: 0 })
const pose = (): Pose => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() })
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const turnA = new THREE.Quaternion()
const turnB = new THREE.Quaternion()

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
  /** The half width the standing wall was cut for. */
  private builtFor = 8
  private clock = 0
  private bank = 0
  private started = false
  private freed = false
  /** When the last letter landed; the keycaps count from here. */
  private slammed = Infinity
  private clearing = 0
  private eye = new THREE.Vector3()
  /** The camera's recoil from the landings, and its slow approach while the wall goes up. */
  private jolt = rest()
  private roll = rest()
  private near: Spring = { x: 1, v: 0 }
  /** Where the pointer is, how that tilts what it is on, and how fast it moved (units per event). */
  private pointer: { x: number; y: number; dx: number; dy: number; vx: number; vy: number; speed: number } | null = null
  /** The pointer has moved since the last look. */
  private fresh = false
  private hovered: Piece | null = null
  private rebuild = 0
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
    this.eye.set(0, VIEW_H * 0.5 - 0.35, d + DEPTH / 2)
    this.camera.position.copy(this.eye)
    this.camera.lookAt(0, VIEW_H * 0.5 - 1.3, 0)
    this.camera.updateProjectionMatrix()
    this.halfW = (VIEW_H * w) / h / 2
  }

  private letterMaterials(kind: PanelIndex, ground: string, tex: THREE.Texture): THREE.Material[] {
    const finish = [
      { roughness: 0.55, specularIntensity: 0.3, clearcoat: 0.22, clearcoatRoughness: 0.03 },
      { roughness: 0.35, color: '#dfe4ea', clearcoat: 0.6, clearcoatRoughness: 0.08, iridescence: 0.7, iridescenceIOR: 1.4 },
      { roughness: 0.25, color: '#e4e3e8', clearcoat: 0.9, clearcoatRoughness: 0.05 },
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

  /** `stand` puts the letters up at once, for a wall that had already been built. */
  private async populate(stand = false): Promise<void> {
    const build = ++this.build
    const geo = keycapGeometry()
    const caps = await Promise.all(ALL_PROJECTS.map((p) => keycap(p, geo, 4)))
    if (build !== this.build) return
    this.clearOut()
    const W = this.halfW

    const world = new RAPIER.World({ x: 0, y: -26, z: 0 })
    world.timestep = STEP
    // Heavy caps on light letters need the extra passes to come to rest instead of buzzing.
    world.numSolverIterations = 8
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

    // The wall: noone at the bottom, then three nots, spanning most of the view. Each word wears its flagship.
    const rowW = W * 2 * 0.93
    const rowH = Math.min(1.72, rowW * 0.3)
    const bevel = 0.055
    let order = 0
    ;[...WALL_ROWS].reverse().forEach((words, r) => {
      // One material per word on the row, repeated once for each of its letters.
      const wears = words.flatMap((w) => {
        const kind = w as PanelIndex
        const tex = this.faces.make(kind, Math.round(rowW * FACE_PX), Math.round(rowH * FACE_PX))
        this.faces.paint(kind, performance.now() / 1000, faceDpr())
        const materials = this.letterMaterials(kind, groundFirst(FLAGSHIPS[kind].palette)[0], tex)
        return WORDS[w].map(() => materials)
      })
      const word = words.flatMap((w) => WORDS[w])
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
        this.add(new THREE.Mesh(block, wears[i]), RAPIER.ColliderDesc.cuboid(box.w / 2, rowH / 2, DEPTH / 2).setDensity(0.4), {
          kind: 'letter',
          id: word[i],
          dropAt: DROPS[order++],
          home: { x: -rowW / 2 + box.x + box.w / 2, y: rowH / 2 + r * (rowH + 0.004), z: 0 },
          w: box.w,
          h: rowH,
        })
      })
    })

    for (const p of this.pieces)
      for (const q of this.pieces) {
        const shared = Math.min(p.home.x + p.w / 2, q.home.x + q.w / 2) - Math.max(p.home.x - p.w / 2, q.home.x - q.w / 2)
        const below = p.home.y - q.home.y
        if (shared > 0 && below > rowH * 0.5 && below < rowH * 1.5) p.under.push({ piece: q, share: shared / p.w })
      }

    const size = Math.min(1.12, W * 0.26)
    const half = size / 2
    caps.forEach((mesh, i) => {
      mesh.scale.setScalar(size)
      const lane = ((i * 5) % caps.length) / (caps.length - 1)
      this.add(mesh, RAPIER.ColliderDesc.roundCuboid(half - 0.09, half - 0.09, (size * KEYCAP_DEPTH) / 2 - 0.09, 0.09).setDensity(7), {
        kind: 'cap',
        id: mesh.name,
        // Packed at the front of the burst, thinning out: a clatter, not a metronome.
        dropAt: BURST * ((i + 1) / caps.length) ** 1.7,
        // Three depths and two heights, so eleven at once never start inside each other.
        home: { x: (lane - 0.5) * W * 1.45, y: VIEW_H + 1.2 + (i % 2) * size * 1.1, z: 1.45 + (i % 3) * 0.6 },
        w: size,
        h: size,
      })
    })
    this.reset()
    if (stand) this.standUp()
  }

  private add(mesh: THREE.Object3D, shape: RAPIER.ColliderDesc, p: Pick<Piece, 'kind' | 'id' | 'dropAt' | 'home' | 'w' | 'h'>): void {
    const world = this.world!
    mesh.castShadow = true
    mesh.receiveShadow = true
    this.scene.add(mesh)
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setAngularDamping(p.kind === 'cap' ? 0.6 : 0.35).setLinearDamping(0.05))
    shape
      .setFriction(0.75)
      .setRestitution(p.kind === 'cap' ? 0.3 : 0.05)
      .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
      .setContactForceEventThreshold(60)
    world.createCollider(shape, body)
    this.pieces.push({
      mesh,
      body,
      live: false,
      was: pose(),
      is: pose(),
      fell: 0,
      give: rest(),
      sink: 0,
      under: [],
      tipX: rest(),
      tipY: rest(),
      lift: rest(),
      ...p,
    })
  }

  /** Empties the stage, ready for the first letter. */
  private reset(): void {
    this.held = null
    this.clock = 0
    this.freed = false
    this.slammed = Infinity
    this.clearing = 0
    for (const s of [this.jolt, this.roll]) Object.assign(s, { x: 0, v: 0 })
    Object.assign(this.near, { x: 1, v: 0 })
    for (const p of this.pieces) {
      p.live = false
      p.mesh.visible = false
      p.body.setEnabled(false)
      p.body.collider(0).setSensor(false)
      p.sink = 0
      for (const s of [p.give, p.tipX, p.tipY, p.lift]) Object.assign(s, { x: 0, v: 0 })
    }
  }

  /** Clears everything away and builds the wall again. */
  restack(): void {
    if (this.clearing || !this.pieces.some((p) => p.live)) return
    this.release()
    this.clearing = CLEAR
    for (const p of this.pieces) {
      if (!p.live) continue
      this.loosen(p)
      p.body.collider(0).setSensor(true)
      // A hop first, the lowest going first: the floor gives way under them.
      const y = p.body.translation().y
      p.body.setLinvel({ x: (Math.random() - 0.5) * 3, y: 8.5 - y * 0.45, z: 0.5 }, true)
      p.body.setAngvel({ x: Math.random() - 0.5, y: Math.random() - 0.5, z: (Math.random() - 0.5) * 2.4 }, true)
    }
  }

  /** Letters straight to their places, keycaps to follow. */
  private standUp(): void {
    for (const p of this.pieces) {
      if (p.kind !== 'letter') continue
      this.drop(p)
      p.body.setTranslation(p.home, true)
      p.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      this.loosen(p)
      this.settlePose(p)
    }
    this.freed = true
    this.clock = this.slammed = DROPS[DROPS.length - 1] + 1
    Object.assign(this.near, { x: 0, v: 0 })
  }

  private loosen(p: Piece): void {
    p.body.setEnabledTranslations(true, true, true, true)
    p.body.setEnabledRotations(true, true, true, true)
  }

  /** Forgets the last step, so a piece put somewhere new is not drawn sliding there. */
  private settlePose(p: Piece): void {
    p.is.p.copy(p.body.translation() as THREE.Vector3)
    p.is.q.copy(p.body.rotation() as THREE.Quaternion)
    p.was.p.copy(p.is.p)
    p.was.q.copy(p.is.q)
  }

  start(): void {
    this.started = true
  }

  private drop(p: Piece): void {
    p.live = true
    p.mesh.visible = true
    p.fell = 0
    const b = p.body
    b.setEnabled(true)
    b.setAngvel({ x: 0, y: 0, z: 0 }, false)
    if (p.kind === 'letter') {
      // Bricks fall dead straight until the wall is up; only then can they topple.
      b.setEnabledRotations(false, false, false, false)
      b.setEnabledTranslations(false, true, false, false)
      b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, false)
      b.setTranslation({ x: p.home.x, y: VIEW_H + 2.2, z: 0 }, true)
      b.setLinvel({ x: 0, y: this.isLast(p) ? -SLAM : -FALL, z: 0 }, true)
    } else {
      const spin = () => (Math.random() - 0.5) * 13
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 1.2, Math.random() * 1.2, Math.random() * 3))
      b.setRotation(q, false)
      b.setTranslation(p.home, true)
      // Spat out and down from the middle, so they cross the view on arcs of their own.
      b.setLinvel({ x: p.home.x * 0.7 + (Math.random() - 0.5) * 5, y: -9 - Math.random() * 7, z: 0 }, true)
      b.setAngvel({ x: spin(), y: spin(), z: spin() }, true)
    }
    this.settlePose(p)
  }

  private isLast = (p: Piece) => p.dropAt === DROPS[DROPS.length - 1]

  /** A letter has hit: it squashes, what is under it takes some, and the camera feels it. */
  private landed(p: Piece, speed: number): void {
    const last = this.isLast(p) && this.slammed === Infinity
    const hit = speed / FALL
    const press = (q: Piece, k: number) => {
      q.give.v += k
      if (k > 0.12) for (const u of q.under) press(u.piece, k * u.share * 0.6)
    }
    press(p, last ? 5.2 : 1.5 * hit)
    // Set down exactly. At this speed it is already inside its neighbour, and would be spat back out.
    p.body.setTranslation(p.home, true)
    p.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    p.is.p.set(p.home.x, p.home.y, p.home.z)
    this.jolt.v -= last ? 7.5 : 0.75 * hit
    this.roll.v += (p.home.x > 0 ? -1 : 1) * (last ? 0.34 : 0.03 * hit)
    if (!last) return
    this.slammed = this.clock
    // The whole wall jumps with it.
    for (const q of this.pieces) if (q.kind === 'letter' && q !== p) q.give.v += 0.7
  }

  private step(world: RAPIER.World, events: RAPIER.EventQueue): void {
    this.clock += STEP
    if (this.clearing) {
      this.clearing -= STEP
      if (this.clearing <= 0) return this.reset()
    } else this.cue()
    if (this.held) this.pull(this.held)
    for (const p of this.pieces) {
      if (!p.live) continue
      p.was.p.copy(p.is.p)
      p.was.q.copy(p.is.q)
      p.fell = p.body.linvel().y
    }
    world.step(events)
    let force = 0
    events.drainContactForceEvents((e) => {
      force = Math.max(force, e.totalForceMagnitude())
    })
    if (force > 160 && !this.clearing) this.o.onKnock(Math.min(1, force / 1600))
    for (const p of this.pieces) {
      if (!p.live) continue
      p.is.p.copy(p.body.translation() as THREE.Vector3)
      p.is.q.copy(p.body.rotation() as THREE.Quaternion)
      if (this.clearing) continue
      if (p.kind === 'letter' && !this.freed && p.fell < -8 && p.body.linvel().y > p.fell * 0.4) this.landed(p, -p.fell)
      this.keepIn(p)
    }
  }

  /** Lets each piece go when its moment comes. */
  private cue(): void {
    let standing = true
    for (const p of this.pieces) {
      const due = p.kind === 'letter' ? p.dropAt : this.slammed + p.dropAt
      if (!p.live && this.clock >= due) this.drop(p)
      if (p.kind === 'letter' && !p.live) standing = false
    }
    if (this.freed || !standing || this.clock < this.slammed + 0.12) return
    this.freed = true
    for (const p of this.pieces) if (p.kind === 'letter') this.loosen(p)
  }

  /**
   * A spring from the grabbed spot to the pointer. Pulling at the spot, not the middle, lets the
   * piece swing under the hand; and since it is only ever pulled, it keeps its speed when let go.
   */
  private pull({ piece, local, goal }: Held): void {
    const b = piece.body
    const m = b.mass() * STEP
    const spot = local.clone().applyQuaternion(b.rotation() as THREE.Quaternion).add(b.translation() as THREE.Vector3)
    const v = b.velocityAtPoint(spot)
    const pullOf = (to: number, at: number, speed: number) => clamp((to - at) * 300 - speed * 26, -900, 900) * m
    b.applyImpulseAtPoint({ x: pullOf(goal.x, spot.x, v.x), y: pullOf(goal.y, spot.y, v.y) + 26 * m, z: pullOf(goal.z, spot.z, v.z) }, spot, true)
    const s = b.angvel()
    b.setAngvel({ x: s.x * 0.9, y: s.y * 0.9, z: s.z * 0.9 }, true)
  }

  /** No runaway speeds, and anything that still gets out comes back in from the top. */
  private keepIn(p: Piece): void {
    const v = p.body.linvel()
    const fast = Math.hypot(v.x, v.y, v.z)
    if (fast > TOP_SPEED) {
      const k = TOP_SPEED / fast
      p.body.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true)
    }
    const { x, y, z } = p.is.p
    if (Math.abs(x) < this.halfW + 2 && y > -1 && y < VIEW_H * 3 && z > -4 && z < 5) return
    p.body.setTranslation({ x: clamp(x || 0, -this.halfW * 0.6, this.halfW * 0.6), y: VIEW_H + 2, z: 2 }, true)
    p.body.setLinvel({ x: 0, y: -4, z: 0 }, true)
    p.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    this.settlePose(p)
  }

  render(dt: number, now: number): void {
    if (this.started && this.world && this.events) {
      this.bank = Math.min(this.bank + dt, STEP * 4)
      while (this.bank >= STEP) {
        this.step(this.world, this.events)
        this.bank -= STEP
      }
    }
    const swaying = this.sway(dt)
    const awake = this.started && this.pieces.some((p) => !p.live || !p.body.isSleeping())
    this.moving = awake || swaying ? 2 : Math.max(0, this.moving - 1)
    // With everything at rest only the slow textures change: every other frame shows the same picture.
    if (!this.moving && this.frame++ % 2) return
    this.renderer.shadowMap.needsUpdate = this.moving > 0
    if (this.moving) this.pieces.forEach((p) => p.live && this.place(p, this.bank / STEP))
    // One word's texture is repainted per frame, so the letters stay alive for a quarter of the cost.
    this.faces.paint(this.faceTurn++ % PANEL_COUNT, now, faceDpr())
    this.renderer.render(this.scene, this.camera)
  }

  /** Everything that moves without physics: camera, squash and hover. True while any of it does. */
  private sway(dt: number): boolean {
    this.hover()
    spring(this.jolt, 0, 24, 0.2, dt)
    spring(this.roll, 0, 19, 0.2, dt)
    if (this.started) spring(this.near, this.slammed < Infinity ? 0 : 1 - 0.55 * clamp(this.clock / 2, 0, 1), this.slammed < Infinity ? 9 : 3, 0.7, dt)
    // Standing a little back at first; the slam lands as the wall fills the view.
    this.camera.position.set(this.eye.x, this.eye.y + this.jolt.x, this.eye.z * (1 + this.near.x * 0.075) - this.jolt.x * 1.4)
    this.camera.rotation.z = this.roll.x
    const all = [this.jolt, this.roll, this.near]
    for (const p of this.pieces) {
      const tip = p === this.hovered && this.pointer ? this.pointer : null
      spring(p.tipX, tip ? tip.dy : 0, 13, 0.55, dt)
      spring(p.tipY, tip ? tip.dx : 0, 13, 0.55, dt)
      spring(p.lift, tip ? 1 : 0, 13, 0.55, dt)
      spring(p.give, 0, 30, 0.3, dt)
      all.push(p.tipX, p.tipY, p.lift, p.give)
    }
    return all.some((s) => s.v !== 0)
  }

  /** Draws a piece `k` of the way between the last two steps, with its squash and tilt on top. */
  private place(p: Piece, k: number): void {
    const m = p.mesh
    m.position.lerpVectors(p.was.p, p.is.p, k)
    m.quaternion.slerpQuaternions(p.was.q, p.is.q, k)
    if (p.lift.x || p.tipX.x || p.tipY.x) {
      turnA.setFromAxisAngle(X, p.tipX.x).multiply(turnB.setFromAxisAngle(Y, p.tipY.x))
      m.quaternion.premultiply(turnA)
      m.position.z += p.lift.x * 0.16
    }
    if (p.kind !== 'letter') return
    // Falling draws a block out; landing presses it flat, and what stands on it comes down with it.
    const fall = this.freed || this.clearing ? 0 : clamp((-p.is.p.y + p.was.p.y) / STEP / 90, 0, 0.3)
    const tall = 1 + fall - clamp(p.give.x, -0.12, 0.2)
    const wide = 1 - (tall - 1) * 0.35
    m.scale.set(Math.min(1.03, wide), tall, wide)
    p.sink = p.under.reduce((sum, u) => sum + u.share * (u.piece.sink + (1 - u.piece.mesh.scale.y) * u.piece.h), 0)
    const home = clamp(1 - Math.hypot(m.position.x - p.home.x, m.position.y - p.home.y) * 2.5, 0, 1)
    m.position.y -= p.sink * home + ((1 - tall) * p.h) / 2
  }

  /** One cast a frame at most, however many moves the pointer has made. */
  private hover(): void {
    const at = this.pointer
    if (!at || !this.fresh) return
    this.fresh = false
    const hit = this.held || this.clearing ? null : this.cast(at.x, at.y)
    this.hovered = hit?.piece ?? null
    this.o.onHover(hit ? (hit.piece.kind === 'cap' ? hit.piece.id : 'letter') : null, at.x, at.y)
    if (!hit) return
    const { piece, point } = hit
    const c = piece.body.translation()
    // It leans into the pointer, as if pressed there.
    const lean = piece.kind === 'cap' ? 0.26 : 0.09
    at.dx = clamp((point.x - c.x) / (piece.w / 2), -1, 1) * lean
    at.dy = clamp((c.y - point.y) / (piece.h / 2), -1, 1) * lean
    // A pointer passing over a keycap brushes it along.
    if (piece.kind !== 'cap' || at.speed < 0.12) return
    const k = piece.body.mass() * Math.min(2.4, at.speed * 5) / at.speed
    piece.body.applyImpulseAtPoint({ x: at.vx * k, y: Math.max(0, at.vy * k), z: 0 }, point, true)
    at.speed = 0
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
    if (!hit || this.clearing || (hit.piece.kind === 'letter' && !this.freed)) return false
    const { piece, point } = hit
    const at = piece.body.translation()
    const back = new THREE.Quaternion().copy(piece.body.rotation() as THREE.Quaternion).invert()
    this.held = {
      piece,
      z: point.z,
      local: point.clone().sub(at as THREE.Vector3).applyQuaternion(back),
      goal: point.clone(),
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
      const p = this.onPlane(x, y, h.z)
      const W = this.halfW - 0.4
      h.goal.set(clamp(p.x, -W, W), clamp(p.y, 0.3, VIEW_H + 1), h.z)
      this.o.onHover(null, x, y)
    }
    const a = this.pointer
    const unit = VIEW_H / this.size.h
    const vx = a ? (x - a.x) * unit : 0
    const vy = a ? (a.y - y) * unit : 0
    this.pointer = { x, y, dx: a?.dx ?? 0, dy: a?.dy ?? 0, vx, vy, speed: Math.hypot(vx, vy) }
    this.fresh = true
  }

  /** The pointer has gone: nothing leans towards it any more. */
  leave(): void {
    this.pointer = null
    this.hovered = null
    this.o.onHover(null, 0, 0)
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
    if (w < 1 || h < 1 || (w === this.size.w && h === this.size.h)) return
    const before = this.builtFor
    this.measure(w, h)
    this.moving = 2
    window.clearTimeout(this.rebuild)
    if (Math.abs(before - this.halfW) < 0.05) return
    // The wall is cut to the window's width, so a new width needs a new wall: once, when it settles.
    this.rebuild = window.setTimeout(() => void this.populate(this.freed), 220)
  }

  /** Takes the old wall down. */
  private clearOut(): void {
    this.held = null
    this.hovered = null
    this.builtFor = this.halfW
    for (const p of this.pieces) {
      this.scene.remove(p.mesh)
      disposeDeep(p.mesh)
    }
    this.pieces = []
    this.world?.free()
    this.events?.free()
    this.world = null
    this.events = null
  }

  dispose(): void {
    this.build++
    window.clearTimeout(this.rebuild)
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
