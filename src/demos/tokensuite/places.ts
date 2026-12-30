/** The three places the plan can power: your friends, a hard math problem, and your own projects. */
import * as THREE from 'three'
import { ball, box, catching, cylinder, drawn, glow, group, hoop, light, loose, M, mat, moves, noShadow, ORANGE, put, robot, strut, turned, type Kit } from './parts'
import { glass, PLACES } from './plant'
import { clamp, friendAt, mix, PIECE_TIME, pieceAt, POWER_UP, smooth, TRY } from './story'
import { MINOR } from './look'

const DEAD = light(0.006, 0.006, 0.01)
const overshoot = (v: number) => {
  const t = clamp(v)
  return 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2
}

/** The slab each of the outer two places stands on. */
function plot({ solid, shade }: Kit, { x, z }: { x: number; z: number }) {
  box(solid, 3.95, 0.09, 2.75, M.slab, [x, 0.03, z + 0.35], 0.04)
  shade(x, z + 0.35, 5.2, 3.9)
}

/* ---------------- your friends ---------------- */

const PEOPLE = [
  { color: '#8a5cff', x: -1.2, w: 0.92, h: 0.74, peak: 0.5, skin: '#e8b996', hair: '#3a2620' },
  { color: '#2b8dff', x: 0, w: 0.8, h: 1.08, peak: 0.4, skin: '#9a6848', hair: '#17120f' },
  { color: '#78cc1e', x: 1.2, w: 1.0, h: 0.68, peak: 0.42, skin: '#f0c9a6', hair: '#b5622a' },
] as const
type Person = (typeof PEOPLE)[number]

function tree({ solid }: Kit, leaf: THREE.Material, x: number, z: number, s: number) {
  cylinder(solid, 0.05 * s, 0.4 * s, M.wood, [x, 0.09 + 0.2 * s, z])
  for (const [a, b, c, r] of [[0, 0.62, 0, 0.3], [0.14, 0.5, 0.1, 0.2], [-0.15, 0.52, 0.04, 0.19], [0.02, 0.86, -0.02, 0.2]])
    put(solid, new THREE.IcosahedronGeometry(r * s, 1), leaf, [x + a * s, 0.09 + b * s, z + c * s]).rotation.set(a * 9, b * 7, c * 5)
}

function house(g: THREE.Group, { color, w, h, peak }: Person, pane: THREE.Material, upstairs: boolean) {
  const top = 0.05 + h
  const tiles = mat(color, { roughness: 0.6 })
  box(g, w + 0.08, 0.07, 0.86, M.slab, [0, 0.03, 0], 0.02)
  box(g, w, h, 0.78, M.plaster, [0, 0.05 + h / 2, 0], 0.025)
  const gable = new THREE.Shape()
  gable.moveTo(-w / 2, 0)
  gable.lineTo(w / 2, 0)
  gable.lineTo(0, peak)
  gable.closePath()
  put(g, new THREE.ExtrudeGeometry(gable, { depth: 0.76, bevelEnabled: false }), M.plaster, [0, top, -0.38])
  for (const k of [-1, 1])
    box(g, Math.hypot(w / 2, peak) + 0.13, 0.055, 1, tiles, [k * (w / 4 + 0.045), top + peak / 2 - 0.01, 0], 0.018).rotation.z = -k * Math.atan2(peak, w / 2)
  box(g, 0.15, 0.36, 0.15, M.slab, [w * 0.27, top + peak * 0.72, -0.16], 0.02)
  box(g, 0.19, 0.05, 0.19, M.concrete, [w * 0.27, top + peak * 0.72 + 0.19, -0.16], 0.015)

  const window = (x: number, y: number, a: number, b: number) => {
    box(g, a + 0.07, b + 0.07, 0.03, M.trim, [x, y, 0.395], 0.012)
    noShadow(box(g, a, b, 0.02, pane, [x, y, 0.408], 0.005))
    box(g, 0.018, b, 0.02, M.trim, [x, y, 0.42], 0.004)
    box(g, a, 0.018, 0.02, M.trim, [x, y, 0.42], 0.004)
    box(g, a + 0.12, 0.03, 0.07, M.trim, [x, y - b / 2 - 0.045, 0.42], 0.01)
  }
  for (const k of [-1, 1]) {
    window(k * w * 0.24, 0.42, 0.23, 0.27)
    if (upstairs) window(k * w * 0.24, 0.88, 0.21, 0.23)
  }
  if (!upstairs) {
    noShadow(put(g, new THREE.CylinderGeometry(0.085, 0.085, 0.02, 22), pane, [0, top + peak * 0.36, 0.385])).rotation.x = Math.PI / 2
    put(g, new THREE.TorusGeometry(0.09, 0.018, 8, 26), M.trim, [0, top + peak * 0.36, 0.39])
  }
}

/** Someone sitting at a laptop. `screen` is the light on its lid. */
function sitter(g: THREE.Group, i: number, screen: THREE.Material) {
  const { color, skin, hair } = PEOPLE[i]
  const shirt = mat(color, { roughness: 0.65 })
  const face = mat(skin, { roughness: 0.6 })
  const locks = mat(hair, { roughness: 0.7 })
  const b = group(g, [0, 0, 0.82])
  b.scale.setScalar(1.32)
  box(b, 0.52, 0.035, 0.27, M.trim, [0, 0.27, 0.24], 0.012)
  for (const x of [-0.22, 0.22]) for (const z of [0.14, 0.34]) strut(b, [x, 0, z], [x * 0.95, 0.26, z], 0.011)
  box(b, 0.23, 0.014, 0.16, M.steel, [0, 0.295, 0.22], 0.005)
  const lid = group(b, [0, 0.3, 0.3])
  lid.rotation.x = 0.3
  box(lid, 0.23, 0.155, 0.012, M.steel, [0, 0.078, 0], 0.006)
  noShadow(put(lid, new THREE.CircleGeometry(0.026, 20), screen, [0, 0.082, 0.0075]))
  // A stool, legs and shoes.
  cylinder(b, 0.085, 0.03, M.wood, [0, 0.1, -0.01])
  cylinder(b, 0.015, 0.09, M.frame, [0, 0.045, -0.01])
  cylinder(b, 0.06, 0.012, M.frame, [0, 0.006, -0.01])
  for (const k of [-0.045, 0.045]) {
    strut(b, [k, 0.14, 0.04], [k, 0.13, 0.13], 0.032)
    strut(b, [k, 0.13, 0.13], [k, 0.03, 0.14], 0.026)
    box(b, 0.045, 0.035, 0.08, M.black, [k, 0.018, 0.16], 0.015)
  }
  const body = moves(group(b, [0, 0.1, 0]))
  put(body, new THREE.CapsuleGeometry(0.088, 0.15, 6, 16), shirt, [0, 0.15, 0])
  const head = moves(group(body, [0, 0.32, 0]))
  ball(head, 0.092, face, [0, 0.075, 0])
  put(head, new THREE.SphereGeometry(0.101, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), locks, [0, 0.085, -0.012]).rotation.x = -0.32
  if (i === 0) ball(head, 0.05, locks, [0, 0.19, -0.05])
  if (i === 2) for (const k of [-1, 1]) ball(head, 0.036, locks, [k * 0.085, 0.045, -0.03])
  for (const k of [-0.033, 0.033]) ball(head, 0.011, M.black, [k, 0.08, 0.087])
  const arms = [-1, 1].map((k) => {
    const a = moves(group(body, [k * 0.1, 0.24, 0]))
    put(a, new THREE.CapsuleGeometry(0.028, 0.12, 4, 10), shirt, [0, -0.07, 0])
    ball(a, 0.03, face, [0, -0.16, 0])
    return a
  })
  return { body, head, arms }
}

export function buildFriends(kit: Kit) {
  const { solid, lamp, shade } = kit
  const { x: X, z: Z } = PLACES[0]
  plot(kit, PLACES[0])
  box(solid, 3.81, 0.1, 2.61, mat('#2c4a33', { roughness: 0.95 }), [X, 0.045, Z + 0.35], 0.04)
  const leaf = mat('#3f6b45', { roughness: 0.9, flatShading: true })
  tree(kit, leaf, X - 1.72, Z - 0.45, 1.25)
  tree(kit, leaf, X + 0.62, Z - 0.62, 1.5)
  tree(kit, leaf, X - 0.6, Z - 0.72, 1.7)

  const friends = PEOPLE.map((person, i) => {
    const x = X + person.x
    const z = Z - 0.12
    const g = group(solid, [x, 0.095, z])
    const pane = glow()
    const screen = glow()
    house(g, person, pane, i === 1)
    shade(x, z + 0.05, person.w * 1.7, 1.5, 0.107)
    shade(x, z + 1.05, 1.15, 0.9, 0.109)
    return { pane, screen, ...sitter(g, i, screen), lamp: lamp([x, 0.62, z + 1.25], 3.2), awake: 1, since: 0 }
  })

  const shine = new THREE.Color()
  /** `own` is what each friend has left on their own plan. */
  return (done: number, own: (i: number) => number, t: number, dt: number) =>
    friends.forEach((f, i) => {
      const got = done - friendAt(i)
      const left = own(i)
      const yours = catching(got / 0.05, t)
      const theirs = left > 0.12 ? 1 : left > 0 ? catching(0.5, t) : 0
      const lit = Math.max(yours, theirs * 0.8)
      f.since = got > 0 ? f.since + dt : 0

      if (yours) shine.setRGB(1.9, 0.68, 0.12)
      else shine.setRGB(1.05, 1.12, 1.45)
      f.pane.color.copy(DEAD).lerp(shine, lit)
      // Out of plan, the laptop is the only thing still lit, and it is red.
      if (lit > 0) f.screen.color.copy(DEAD).lerp(shine, lit)
      else f.screen.color.setRGB(1.5, 0.06, 0.03)
      f.lamp.color.set(yours ? '#ff9340' : lit > 0 ? '#b9c6ff' : '#ff3a22')
      f.lamp.intensity = Math.max(0.35, yours * 2.5 + (1 - yours) * theirs * 1.3)

      f.awake += ((lit > 0.1 ? 1 : 0) - f.awake) * (1 - Math.exp(-dt * 6))
      const cheer = yours ? smooth(0.15, 0.45, f.since) * (1 - smooth(1.7, 2.2, f.since)) : 0
      f.head.rotation.x = mix(0.75, 0.16 + Math.sin(t * 1.3 + i) * 0.04 - cheer * 0.4, f.awake)
      f.head.rotation.y = Math.sin(t * 0.7 + i * 2) * 0.12 * f.awake
      f.body.rotation.x = (1 - f.awake) * 0.38 + 0.04
      f.body.position.y = 0.1 + cheer * Math.abs(Math.sin(t * 8.5 + i)) * 0.1
      f.arms.forEach((a, k) => {
        a.rotation.x = mix(-1.05, -1.2 + Math.sin(t * 13 + k * 2 + i) * 0.1, f.awake * (1 - cheer)) - cheer * 1.5
        a.rotation.z = (k ? 1 : -1) * (cheer * 0.5 - 0.12)
      })
    })
}

/* ---------------- the hard problem ---------------- */

const SYMBOLS = ['π', 'Σ', '∫', '√', '∞', 'x²', '≠', 'θ', '∂', 'φ', '∀', '≤', 'λ', '∏', 'n!', '∈', 'Δ', '≈', 'ζ', '∃']

/** The symbols in a 5 by 4 sheet. */
const symbolSheet = () => {
  const cell = 128
  return drawn(cell * 5, cell * 4, (x) => {
    x.fillStyle = '#fff'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.font = '700 92px "Cambria Math", Georgia, serif'
    SYMBOLS.forEach((s, i) => x.fillText(s, ((i % 5) + 0.5) * cell, (Math.floor(i / 5) + 0.54) * cell))
  })
}

/** One face of the solid as a thick chip, centred on the face's middle. */
function chip(corners: THREE.Vector3[], home: THREE.Vector3): THREE.BufferGeometry {
  const outer = corners.map((v) => v.clone().sub(home).multiplyScalar(0.95))
  const inner = outer.map((v) => v.clone().multiplyScalar(0.45).addScaledVector(home, -0.55))
  const P: number[] = []
  const face = (...v: THREE.Vector3[]) => v.forEach((c) => P.push(c.x, c.y, c.z))
  face(outer[0], outer[1], outer[2])
  face(inner[0], inner[2], inner[1])
  for (let k = 0; k < 3; k++) {
    const m = (k + 1) % 3
    face(outer[k], inner[k], outer[m])
    face(outer[m], inner[k], inner[m])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.computeVertexNormals()
  return g
}

/** The problem as a twenty-sided thing in pieces, a symbol on each. Whole means solved. */
function puzzle(kit: Kit, at: readonly [number, number, number], floor: number) {
  const g = moves(group(kit.solid, at))
  const stone = mat('#b9b7c1', { roughness: 0.75, flatShading: true, emissive: ORANGE, emissiveIntensity: 0 })
  const ink = new THREE.MeshBasicMaterial({ map: symbolSheet(), transparent: true, depthWrite: false })
  const faces = new THREE.IcosahedronGeometry(0.5, 0).attributes.position
  const pieces = SYMBOLS.map((_, n) => {
    const corners = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(faces, n * 3 + k))
    const home = corners[0].clone().add(corners[1]).add(corners[2]).divideScalar(3)
    const o = loose(put(g, chip(corners, home), stone))

    const plane = new THREE.PlaneGeometry(0.29, 0.29)
    const uv = plane.attributes.uv
    for (let k = 0; k < 4; k++) uv.setXY(k, ((n % 5) + uv.getX(k)) / 5, (3 - Math.floor(n / 5) + uv.getY(k)) / 4)
    const label = loose(new THREE.Mesh(plane, ink))
    const out = home.clone().normalize()
    label.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(out, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)))
    label.position.copy(out).multiplyScalar(0.006)
    label.layers.set(MINOR)
    o.add(label)

    const a = n * 2.4
    return { o, home, n, lie: new THREE.Vector3(Math.cos(a) * (0.35 + (n % 5) * 0.17), floor + (n % 3) * 0.045, Math.sin(a) * (0.22 + (n % 4) * 0.1) + 0.1) }
  })

  const grey = new THREE.Color('#b9b7c1')
  const hot = new THREE.Color(ORANGE)
  return (v: number, won: number, t: number) => {
    const held =
      v < 0.25 ? 0
      : v < 0.45 ? smooth(0.25, 0.38, v) * 0.86 * (1 - smooth(0.41, 0.45, v))
      : v < 0.7 ? smooth(0.47, 0.6, v) * 0.93 * (1 - smooth(0.65, 0.7, v))
      : overshoot((v - 0.72) / 0.16)
    const apart = 1 - clamp(held)
    for (const { o, home, lie, n } of pieces) {
      o.position.lerpVectors(lie, home, clamp(held, 0, 1.2))
      o.position.y += Math.sin(Math.PI * clamp(held)) * 0.12 * (n % 3)
      o.rotation.set(n * 1.7 * apart, n * 2.3 * apart, n * apart)
    }
    g.rotation.y = won * t * 0.5
    g.position.y = at[1] + won * Math.sin(t * 1.8) * 0.05
    g.scale.setScalar(1.04 + won * 0.1)
    stone.color.copy(grey).lerp(hot, won)
    stone.emissiveIntensity = won * 0.25
    ink.color.setRGB(mix(0.05, 1.5, won), mix(0.045, 1.35, won), mix(0.06, 1.15, won))
  }
}

export function buildProblem(kit: Kit) {
  const { scene, solid, lamp, shade } = kit
  const { x: X, z: Z } = PLACES[1]
  const lab = group(solid, [X, 0, Z])
  shade(X, Z, 5.2, 4.6)
  turned(lab, [[0, 0.07], [1.78, 0.07], [1.82, 0.05], [1.83, 0]], M.slab)
  turned(lab, [[0, 0.42], [1.02, 0.42], [1.08, 0.4], [1.12, 0.34], [1.17, 0.07]], M.concrete)
  turned(lab, [[0.9, 0.5], [1, 0.5], [1.04, 0.47], [1.04, 0.41]], M.steel)
  cylinder(lab, 0.9, 0.02, M.black, [0, 0.43, 0])
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    box(lab, 0.05, 0.2, 0.03, M.frame, [Math.cos(a) * 1.135, 0.22, Math.sin(a) * 1.135], 0.01).rotation.y = Math.PI / 2 - a
  }
  /** Tells how it is going: orange working, red failed, green proved. */
  const ring = glow()
  noShadow(hoop(lab, 1.045, 0.03, ring, [0, 0.5, 0]))
  const pane = glass('#cfd9ff', 0.42)
  pane.side = THREE.DoubleSide
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.97, 56, 26, 0, Math.PI * 2, 0, Math.PI / 2), pane)
  dome.position.set(X, 0.5, Z)
  dome.scale.y = 1.34
  dome.renderOrder = 4
  scene.add(dome)
  for (let i = 0; i < 4; i++) {
    const rib = put(lab, new THREE.TorusGeometry(0.97, 0.009, 6, 48, Math.PI), M.steel, [0, 0.5, 0])
    rib.rotation.y = (i * Math.PI) / 4 + 0.39
    rib.scale.y = 1.34
  }
  hoop(lab, 0.79, 0.008, M.steel, [0, 1.24, 0])
  cylinder(lab, 0.07, 0.06, M.steel, [0, 1.8, 0])

  const solve = puzzle(kit, [X, 1.12, Z], -0.6)
  const robots = [-1, 1].map((k) => robot(kit, [k * 1.4, 0.07, Z + 0.52], -k, 1.02))
  const lamps = [-0.9, 0.9].map((x) => lamp([x, 1.5, Z + 1.2], 4.4))
  const additive = (color: THREE.Color) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  const beam = additive(light(1.6, 0.55, 0.1))
  for (const k of [-1, 1]) noShadow(strut(scene, [k * 1.22, 0.56, Z + 0.42], [k * 0.16, 1.08, Z + 0.12], 0.013, beam))
  const scan = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.016, 8, 72), additive(light(0.5, 1.9, 0.25)))
  scan.rotation.x = Math.PI / 2
  scan.position.set(X, 1, Z)
  scene.add(scan)

  const tint = new THREE.Color()
  return (v: number, t: number) => {
    const up = catching((v - 0.19) / 0.05, t)
    const failed = Math.max(
      smooth(TRY.fail1, 0.44, v) * (1 - smooth(TRY.again, 0.5, v)),
      smooth(TRY.fail2, 0.68, v) * (1 - smooth(TRY.third, 0.75, v)),
    )
    const won = smooth(0.88, 0.96, v)
    solve(v, won, t)
    robots.forEach((r, i) => r.pose(smooth(0.19, 0.25, v), t, i * 2, failed))
    for (const l of lamps) {
      l.intensity = up * (4 - failed * 2.4 + won * 2.6)
      l.color.set(failed > 0.5 ? '#ff5a3c' : '#ff9a4a')
    }
    if (failed > 0.5) tint.setRGB(2.6, 0.14, 0.07)
    else if (v > TRY.solved) tint.setRGB(0.42, 1.9, 0.16)
    else tint.setRGB(2.4, 0.86, 0.17)
    ring.color.setRGB(0.012, 0.012, 0.016).lerp(tint, up)
    beam.opacity = up * (1 - failed) * (1 - smooth(0.8, 0.84, v)) * (0.55 + 0.3 * Math.sin(t * 19))
    const pass = clamp((v - TRY.check + 0.01) / 0.12)
    scan.visible = pass > 0 && pass < 1
    scan.material.opacity = Math.sin(Math.PI * pass)
    scan.position.y = mix(0.62, 1.66, 0.5 - 0.5 * Math.cos(pass * Math.PI * 2))
  }
}

/* ---------------- your own projects ---------------- */

type Tile = [x: number, y: number, w: number, h: number, color: string]
const SCREENS: Array<{ x: number; w: number; h: number; light: string; tiles: Tile[] }> = [
  {
    x: -1.2, w: 0.88, h: 1.6, light: '#9a78ff',
    tiles: [
      [0, 0.62, 0.72, 0.15, '#8a5cff'], [-0.13, 0.37, 0.46, 0.2, '#d9ccff'], [0.13, 0.11, 0.46, 0.2, '#8a5cff'],
      [-0.09, -0.15, 0.54, 0.2, '#d9ccff'], [0, -0.6, 0.7, 0.18, '#ff7a1a'],
    ],
  },
  {
    x: 0, w: 1.24, h: 1.36, light: '#4fa8ff',
    tiles: [
      [0, 0.51, 1.06, 0.16, '#1f93ff'], [-0.39, -0.29, 0.21, 0.42, '#ff7a1a'], [-0.13, -0.16, 0.21, 0.68, '#1f93ff'],
      [0.14, -0.32, 0.21, 0.36, '#8a5cff'], [0.41, -0.05, 0.21, 0.9, '#6fcf12'],
    ],
  },
  {
    x: 1.2, w: 0.88, h: 1.6, light: '#8fdc4a',
    tiles: [
      [0, 0.62, 0.72, 0.15, '#6fcf12'], [0, 0.23, 0.7, 0.48, '#1f93ff'], [-0.185, -0.24, 0.33, 0.32, '#ff4d94'],
      [0.185, -0.24, 0.33, 0.32, '#ffc021'], [0, -0.6, 0.7, 0.2, '#6fcf12'],
    ],
  },
]

function crate({ solid }: Kit, x: number, z: number, s: number, turn: number) {
  const g = group(solid, [x, 0.075, z])
  g.rotation.y = turn
  const edge = mat('#8a6548', { roughness: 0.8 })
  box(g, s, s, s, M.wood, [0, s / 2, 0], 0.015)
  for (const a of [-1, 1]) {
    box(g, s * 1.04, s * 0.14, s * 1.04, edge, [0, s / 2 + a * s * 0.44, 0], 0.01)
    for (const b of [-1, 1]) box(g, s * 0.14, s, s * 0.14, edge, [a * s * 0.46, s / 2, b * s * 0.46], 0.01)
  }
}

export function buildProjects(kit: Kit) {
  const { scene, solid, lamp, shade } = kit
  const { x: X, z: Z } = PLACES[2]
  plot(kit, PLACES[2])
  const paint = mat('#8a6a1c', { roughness: 0.8 })
  for (const k of [-1, 1]) {
    box(solid, 3.7, 0.012, 0.045, paint, [X, 0.078, Z + 0.35 + k * 1.25], 0.004)
    box(solid, 0.045, 0.012, 2.54, paint, [X + k * 1.83, 0.078, Z + 0.35], 0.004)
  }
  crate(kit, X + 1.68, Z - 0.62, 0.36, 0.3)
  crate(kit, X + 1.3, Z - 0.72, 0.3, -0.2)

  const outline = glow(light(0.05, 0.048, 0.066))
  const empty = glow(light(0.0035, 0.0034, 0.005))
  const pane = mat('#0b0a10', { roughness: 0.7 })
  const screens = SCREENS.map((s, k) => {
    const x = X + s.x
    const z = Z + (k === 1 ? -0.12 : 0.02)
    const y = 0.22 + s.h / 2
    const g = group(solid, [x, y, z])
    g.rotation.y = -s.x * 0.14
    shade(x, z + 0.05, 1.5, 1, 0.082)
    box(g, s.w, s.h, 0.1, M.steel, [0, 0, 0], 0.05)
    box(g, s.w - 0.05, s.h - 0.05, 0.02, M.black, [0, 0, 0.047], 0.01)
    box(g, s.w - 0.09, s.h - 0.09, 0.012, pane, [0, 0, 0.056], 0.005)
    box(g, 0.1, 0.2, 0.06, M.frame, [0, -s.h / 2 - 0.05, -0.02], 0.02)
    box(g, s.w * 0.62, 0.05, 0.42, M.frame, [0, -s.h / 2 - 0.12, 0], 0.02)
    const tiles = s.tiles.map(([tx, ty, w, h, color], j) => {
      noShadow(box(g, w, h, 0.006, outline, [tx, ty, 0.064], 0.003))
      noShadow(box(g, w - 0.018, h - 0.018, 0.006, empty, [tx, ty, 0.0665], 0.003))
      const m = mat(color, { roughness: 0.35, emissive: color, emissiveIntensity: 0 })
      const n = k * 5 + j
      return {
        o: loose(box(g, w, h, 0.04, m, [tx, ty, 0.085], 0.018)),
        m,
        home: new THREE.Vector3(tx, ty, 0.085),
        /** Where it lies on the floor until the robot gets to it. */
        lie: new THREE.Vector3((j - 2) * 0.2 + Math.sin(n * 4.1) * 0.1, -y + 0.105 + (j % 2) * 0.03, 0.52 + ((j * 2) % 5) * 0.115),
        spin: Math.sin(n * 7.3) * 1.1,
      }
    })
    return { tiles, lamp: lamp([x, y - 0.1, z + 1], 3.2, s.light) }
  })

  const maker = robot(kit, [X - 1.2, 0.08, Z + 1], Math.PI - 0.35, 1.02)
  let standing = X - 1.2
  let facing = 0.15
  const spark = glow(light(5, 2.4, 0.6))
  const sparks = Array.from({ length: 16 }, () => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), spark)
    o.layers.set(MINOR)
    scene.add(o)
    return o
  })
  const at = new THREE.Vector3()

  return (v: number, t: number, dt: number) => {
    let working: THREE.Object3D | undefined
    for (const [k, s] of screens.entries()) {
      let set = 0
      for (const [j, p] of s.tiles.entries()) {
        const since = v - pieceAt(k, j)
        const q = clamp(since / PIECE_TIME)
        const m = smooth(0, 1, q)
        const lift = Math.sin(Math.PI * m) * 0.22
        if (q > 0 && q < 1) working = p.o
        p.o.position.lerpVectors(p.lie, p.home, m)
        p.o.position.y += lift
        p.o.position.z += lift
        p.o.rotation.set(mix(-Math.PI / 2, 0, m), 0, mix(p.spin, 0, m))
        const flash = q >= 1 ? Math.exp(-(since - PIECE_TIME) * POWER_UP * 3.2) : 0
        p.m.emissiveIntensity = smooth(0.86, 1, q) * 0.62 + flash * 1.5
        if (q >= 1) set += 1 / s.tiles.length
      }
      s.lamp.intensity = set * 3.1
    }

    const which = Math.min(2, Math.floor(clamp((v - 0.2) / 0.72) * 3))
    standing += (X - 1.2 + which * 1.2 - standing) * (1 - Math.exp(-dt * 6))
    facing += ((v < 0.19 ? 0.15 : v < 0.95 ? Math.PI + 0.5 : -0.1) - facing) * (1 - Math.exp(-dt * 7))
    maker.pose(smooth(0.19, 0.23, v), t)
    maker.g.position.x = standing + 0.46
    maker.g.rotation.y = facing

    working?.getWorldPosition(at)
    sparks.forEach((o, i) => {
      o.visible = !!working
      if (!working) return
      const life = t * 1.5 + i * 0.137
      const u = life % 1
      const a = i * 2.4 + Math.floor(life) * 1.7
      o.position.set(at.x + Math.cos(a) * u * 0.55, at.y + u * 0.75 - u * u * 1.1, at.z + Math.sin(a) * u * 0.3 + 0.2)
      o.scale.setScalar(1.3 * (1 - u))
      o.rotation.set(a, t * 5, 0)
    })
  }
}
