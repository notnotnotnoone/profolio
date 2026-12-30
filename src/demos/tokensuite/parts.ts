/** The building blocks of the scene: materials, bevelled boxes, struts, and the glue that keeps it cheap to draw. */
import * as THREE from 'three'

export const ORANGE = '#ff7a1a'

/** A colour in linear light, free to go past 1: anything above about 0.85 glows. */
export const light = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b)
export const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...o })
export const glow = (color: THREE.Color | string = '#000') => new THREE.MeshBasicMaterial({ color })

export const M = {
  concrete: mat('#8b8894', { roughness: 0.85 }),
  slab: mat('#4d4b56', { roughness: 0.88 }),
  steel: mat('#6d6b78', { roughness: 0.36, metalness: 0.65 }),
  frame: mat('#34333c', { roughness: 0.42, metalness: 0.55 }),
  black: mat('#141318', { roughness: 0.5 }),
  ceramic: mat('#c9c4cf', { roughness: 0.25 }),
  wood: mat('#6b4a34', { roughness: 0.8 }),
  plaster: mat('#cdc7d2', { roughness: 0.85 }),
  trim: mat('#efecf2', { roughness: 0.6 }),
}

/** Not to be merged with its neighbours: it moves, or its shape is needed later. */
const LOOSE = 'loose'
/** A group that moves as one, so it is merged on its own. */
const MOVES = 'moves'
export const loose = <T extends THREE.Object3D>(o: T): T => ((o.userData[LOOSE] = true), o)
export const moves = <T extends THREE.Object3D>(o: T): T => ((o.userData[MOVES] = true), o)
export const noShadow = <T extends THREE.Object3D>(o: T): T => ((o.castShadow = o.receiveShadow = false), o)

type At = readonly [number, number, number]

export function put(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, at: At = [0, 0, 0]): THREE.Mesh {
  const o = new THREE.Mesh(geometry, material)
  o.position.set(...at)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}

export function group(parent: THREE.Object3D, at: At = [0, 0, 0]): THREE.Group {
  const g = new THREE.Group()
  g.position.set(...at)
  parent.add(g)
  return g
}

/** A box with rounded edges, so they catch the light. */
function bevelled(w: number, h: number, d: number, radius: number): THREE.BufferGeometry {
  const r = Math.min(radius, w / 2, h / 2, d / 2)
  const n = 2
  const cuts = 2 * n + 1
  const g = new THREE.BoxGeometry(1, 1, 1, cuts, cuts, cuts)
  const P = g.attributes.position
  const N = g.attributes.normal
  const core = [w / 2 - r, h / 2 - r, d / 2 - r]
  for (let i = 0; i < P.count; i++) {
    const unit = [P.getX(i), P.getY(i), P.getZ(i)]
    const side = unit.map(Math.sign)
    const face = [0, 1, 2].findIndex((k) => Math.abs(N.getComponent(i, k)) > 0.5)
    const dir = unit.map((u, k) => {
      if (k === face) return side[k]
      const j = Math.round((u + 0.5) * cuts)
      return Math.tan(((j <= n ? -1 + j / n : (j - n - 1) / n) * Math.PI) / 4)
    })
    const len = Math.hypot(...dir) || 1
    const [x, y, z] = dir.map((v) => v / len)
    P.setXYZ(i, side[0] * core[0] + x * r, side[1] * core[1] + y * r, side[2] * core[2] + z * r)
    N.setXYZ(i, x, y, z)
  }
  return g
}

export const box = (parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, at: At = [0, 0, 0], radius = 0.05) =>
  put(parent, bevelled(w, h, d, radius), m, at)
export const cylinder = (parent: THREE.Object3D, r: number, h: number, m: THREE.Material, at: At) =>
  put(parent, new THREE.CylinderGeometry(r, r, h, 18), m, at)
export const ball = (parent: THREE.Object3D, r: number, m: THREE.Material, at: At) =>
  put(parent, new THREE.SphereGeometry(r, 20, 14), m, at)

const UP = new THREE.Vector3(0, 1, 0)
/** A round bar from a to b. */
export function strut(parent: THREE.Object3D, a: At, b: At, r: number, m: THREE.Material = M.frame): THREE.Mesh {
  const from = new THREE.Vector3(...a)
  const along = new THREE.Vector3(...b).sub(from)
  const o = put(parent, new THREE.CylinderGeometry(r, r, along.length(), 7), m)
  o.position.copy(from).addScaledVector(along, 0.5)
  o.quaternion.setFromUnitVectors(UP, along.normalize())
  return o
}
/** A flat hoop. */
export function hoop(parent: THREE.Object3D, R: number, r: number, m: THREE.Material, at: At): THREE.Mesh {
  const o = put(parent, new THREE.TorusGeometry(R, r, 8, 72), m, at)
  o.rotation.x = Math.PI / 2
  return o
}
/** A turned shape. The outline can be given from the top or from the foot. */
export function turned(parent: THREE.Object3D, outline: Array<[number, number]>, m: THREE.Material, at: At = [0, 0, 0], sides = 64): THREE.Mesh {
  const up = outline[0][1] > outline[outline.length - 1][1] ? [...outline].reverse() : outline
  return put(parent, new THREE.LatheGeometry(up.map(([x, y]) => new THREE.Vector2(x, y)), sides), m, at)
}

export function drawn(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** A soft round spot, for steam and for the shade under things. */
export const spotTexture = () =>
  drawn(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [at, a] of [[0, 1], [0.35, 0.62], [0.7, 0.16], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`)
    x.fillStyle = g
    x.fillRect(0, 0, 128, 128)
  })

const joined = (parts: Float32Array[], size: number) => {
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    all.set(p, at)
    at += p.length
  }
  return new THREE.BufferAttribute(all, size)
}

/**
 * Glues everything that never moves into a handful of meshes. Plain materials of a similar finish
 * share one, with their colours kept per point: this took the scene from about 500 draws to 170.
 */
export function fuse(root: THREE.Object3D, shared = new Map<string, THREE.MeshStandardMaterial>()): void {
  type Batch = { finish: string | null; material: THREE.Material; meshes: THREE.Mesh[] }
  const batches = new Map<string, Batch>()
  const movers: THREE.Object3D[] = []
  root.updateMatrixWorld(true)
  const toRoot = root.matrixWorld.clone().invert()

  const walk = (o: THREE.Object3D) => {
    for (const c of o.children) {
      if (c.userData[MOVES]) {
        movers.push(c)
        continue
      }
      if (c instanceof THREE.Mesh && !c.userData[LOOSE]) {
        const m = c.material as THREE.Material
        const finish =
          m instanceof THREE.MeshStandardMaterial && m.emissive.getHex() === 0
            ? [m.metalness > 0.3, m.flatShading, Math.round(m.roughness * 4) / 4].join()
            : null
        const key = `${finish ?? m.uuid}|${c.castShadow}`
        const batch = batches.get(key) ?? { finish, material: m, meshes: [] }
        batch.meshes.push(c)
        batches.set(key, batch)
      }
      walk(c)
    }
  }
  walk(root)

  for (const { finish, material, meshes } of batches.values()) {
    const P: Float32Array[] = []
    const N: Float32Array[] = []
    const C: Float32Array[] = []
    for (const o of meshes) {
      const source = o.geometry as THREE.BufferGeometry
      const g = source.index ? source.toNonIndexed() : source.clone()
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld))
      P.push(g.attributes.position.array as Float32Array)
      N.push(g.attributes.normal.array as Float32Array)
      if (finish !== null) {
        const { r, g: green, b } = (o.material as THREE.MeshStandardMaterial).color
        const tint = new Float32Array(g.attributes.position.count * 3)
        for (let i = 0; i < tint.length; i += 3) tint.set([r, green, b], i)
        C.push(tint)
      }
      source.dispose()
      o.removeFromParent()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', joined(P, 3))
    g.setAttribute('normal', joined(N, 3))
    let m = material
    if (finish !== null) {
      g.setAttribute('color', joined(C, 3))
      let common = shared.get(finish)
      if (!common) {
        common = (material as THREE.MeshStandardMaterial).clone()
        common.color.set('#fff')
        common.vertexColors = true
        shared.set(finish, common)
      }
      m = common
    }
    const o = loose(new THREE.Mesh(g, m))
    o.castShadow = meshes[0].castShadow
    o.receiveShadow = true
    root.add(o)
  }
  for (const m of movers) fuse(m, shared)
}

/** What every part of the scene is handed to build itself with. */
export type Kit = {
  scene: THREE.Scene
  /** Everything solid goes in here, to be fused once it is all built. */
  solid: THREE.Group
  noise: THREE.Texture
  time: { value: number }
  lamp(at: At, reach: number, color?: string, decay?: number): THREE.PointLight
  /** A soft shadow on the floor, so nothing floats. */
  shade(x: number, z: number, w: number, d: number, y?: number): void
}

const EYES_OFF = new THREE.Color('#56545e')
const EYES_ON = new THREE.Color(ORANGE)

/** A small helper. `wake` is 0 slumped to 1 working; `sad` lowers its head. */
export function robot(kit: Kit, at: At, turn: number, size = 1) {
  const g = moves(group(kit.solid, at))
  g.rotation.y = turn
  g.scale.setScalar(size)
  const shell = mat('#e9e8ee', { roughness: 0.3 })
  const face = mat('#17161a', { roughness: 0.45 })
  const lamps = mat('#56545e', { emissive: ORANGE, emissiveIntensity: 0 })
  for (const k of [-0.1, 0.1]) box(g, 0.12, 0.12, 0.2, face, [k, 0.06, 0], 0.03)
  const body = moves(group(g, [0, 0.12, 0]))
  box(body, 0.36, 0.32, 0.28, shell, [0, 0.17, 0], 0.08)
  box(body, 0.12, 0.08, 0.02, lamps, [0, 0.18, 0.145], 0.01)
  const head = moves(group(body, [0, 0.36, 0]))
  box(head, 0.42, 0.29, 0.32, shell, [0, 0.16, 0], 0.09)
  box(head, 0.34, 0.17, 0.03, face, [0, 0.16, 0.16], 0.04)
  const eyes = [-0.08, 0.08].map((k) => loose(ball(head, 0.036, lamps, [k, 0.16, 0.185])))
  cylinder(head, 0.012, 0.12, M.steel, [0, 0.36, 0])
  ball(head, 0.036, lamps, [0, 0.43, 0])
  const arms = [-1, 1].map((k) => {
    const a = moves(group(body, [k * 0.215, 0.27, 0]))
    put(a, new THREE.CapsuleGeometry(0.045, 0.18, 4, 10), shell, [0, -0.12, 0])
    return a
  })

  return {
    g,
    pose(wake: number, t: number, offset = 0, sad = 0) {
      const m = (a: number, b: number) => a + (b - a) * wake
      lamps.emissiveIntensity = wake * 2.6
      lamps.color.copy(EYES_OFF).lerp(EYES_ON, wake)
      head.rotation.x = m(0.62, Math.sin(t * 2.3 + offset) * 0.08 - 0.08 + sad * 0.5)
      head.position.y = m(0.31, 0.36)
      body.rotation.x = m(0.2, 0)
      for (const e of eyes) e.scale.y = m(0.25, 1 - sad * 0.5)
      arms.forEach((a, k) => {
        const reach = -1.7 + Math.sin(t * 5 + offset + k * 2) * 0.42
        a.rotation.x = m(0.12, reach + (-0.1 - reach) * sad)
      })
      g.position.y = at[1] + Math.abs(Math.sin(t * 3.2 + offset)) * 0.05 * wake * (1 - sad)
    },
  }
}

/** Lights that catch: they stutter on the way up instead of fading. */
export const catching = (v: number, t: number) =>
  v <= 0 ? 0 : v >= 1 ? 1 : Math.sin(t * 61) + Math.sin(t * 37) > -0.2 ? 0.4 + 0.6 * v : 0.06
