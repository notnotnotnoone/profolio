/** The power plant: the tank that is your AI plan, its towers, and a line out to each place. */
import * as THREE from 'three'
import { ball, box, cylinder, drawn, glow, group, hoop, light, loose, M, mat, noShadow, put, spotTexture, strut, turned, type Kit } from './parts'
import { clamp, mix } from './story'
import { MINOR } from './look'
import flatVert from './shaders/flat.vert.glsl?raw'
import skyFrag from './shaders/sky.frag.glsl?raw'
import waveFrag from './shaders/wave.frag.glsl?raw'
import surfaceVert from './shaders/surface.vert.glsl?raw'
import glassFrag from './shaders/glass.frag.glsl?raw'
import liquidFrag from './shaders/liquid.frag.glsl?raw'
import liquidTopFrag from './shaders/liquidTop.frag.glsl?raw'

/** Where your friends, the hard problem and your projects stand. */
export const PLACES = [
  { x: -3.7, z: 1.6 },
  { x: 0, z: 2.25 },
  { x: 3.7, z: 1.6 },
] as const

/** The tank: where it stands, its radius, and the liquid's empty and full heights. */
const TZ = -2.7
const TR = 1.6
const EMPTY = 0.56
const FULL = 3.62

export const glass = (tint: string, strength: number) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(tint) }, strength: { value: strength } },
    vertexShader: surfaceVert,
    fragmentShader: glassFrag,
  })

export function buildSky({ scene }: Kit) {
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 50),
    new THREE.ShaderMaterial({ depthWrite: false, vertexShader: flatVert, fragmentShader: skyFrag }),
  )
  sky.position.set(0, 1, -24)
  sky.renderOrder = -5
  scene.add(sky)
  const hill = (z: number, height: number, f: number, phase: number, color: THREE.Color) => {
    const s = new THREE.Shape()
    s.moveTo(-40, -1)
    for (let x = -40; x <= 40; x += 0.5) s.lineTo(x, height * (0.62 + 0.25 * Math.sin(x * f + phase) + 0.13 * Math.sin(x * f * 2.7 + phase * 2)))
    s.lineTo(40, -1)
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, fog: false }))
    m.position.z = z
    scene.add(m)
  }
  hill(-23, 3.4, 0.21, 1.3, light(0.0115, 0.011, 0.021))
  hill(-20, 2.1, 0.33, 4.1, light(0.0062, 0.006, 0.0115))
}

/** "Your AI plan", lit, around the front of the tank's collar. */
function sign(solid: THREE.Group) {
  const W = 1400
  const H = 220
  const font = '600 170px Geist, sans-serif'
  const write = (x: CanvasRenderingContext2D) => {
    x.clearRect(0, 0, W, H)
    x.fillStyle = '#fff'
    x.textAlign = 'center'
    x.font = font
    x.letterSpacing = '-6px'
    x.fillText('Your AI plan', W / 2, 168)
  }
  const texture = drawn(W, H, write)
  document.fonts?.load(font).then(
    () => {
      write((texture.image as HTMLCanvasElement).getContext('2d')!)
      texture.needsUpdate = true
    },
    () => {},
  )
  const arc = 1.66
  const r = TR + 0.165
  const words = loose(
    put(
      solid,
      new THREE.CylinderGeometry(r, r, (arc * r * H) / W, 40, 1, true, -arc / 2, arc),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, color: light(1.5, 1.38, 1.25) }),
      [0, 3.89, TZ],
    ),
  )
  words.renderOrder = 6
}

export function buildTank({ scene, solid, noise, time, lamp, shade }: Kit) {
  const around = (r: number, a: number, y: number) => [Math.cos(a) * r, y, TZ + Math.sin(a) * r] as const
  shade(0, TZ, 7, 6)
  turned(solid, [[0, 0.34], [2.12, 0.34], [2.2, 0.3], [2.24, 0.24], [2.3, 0]], M.concrete, [0, 0, TZ], 8).rotation.y = Math.PI / 8
  turned(solid, [[TR + 0.22, 0.32], [TR + 0.22, 0.42], [TR + 0.16, 0.5], [TR + 0.02, 0.56], [0, 0.56]], M.steel, [0, 0, TZ])
  turned(
    solid,
    [
      [TR + 0.03, 3.5], [TR + 0.13, 3.54], [TR + 0.15, 3.62], [TR + 0.15, 4.16], [TR + 0.12, 4.24], [TR - 0.1, 4.34],
      [0.9, 4.5], [0.5, 4.54], [0.48, 4.74], [0.4, 4.8], [0, 4.8],
    ],
    M.frame,
    [0, 0, TZ],
  )
  for (const y of [3.64, 4.14]) hoop(solid, TR + 0.155, 0.022, M.steel, [0, y, TZ])
  for (let i = 0; i < 12; i++) cylinder(solid, 0.045, 0.07, M.steel, around(TR + 0.14, (i * Math.PI) / 6 + 0.26, 0.46))
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    box(solid, 0.07, 3.1, 0.1, M.frame, around(TR + 0.09, a, 2.03), 0.02).rotation.y = Math.PI / 2 - a
  }
  // The walkway halfway up, with its railing and brackets.
  const deck = 2.02
  turned(solid, [[TR + 0.04, deck - 0.05], [TR + 0.42, deck - 0.05], [TR + 0.44, deck - 0.02], [TR + 0.44, deck + 0.02], [TR + 0.04, deck + 0.02]], M.frame, [0, 0, TZ])
  for (const h of [0.17, 0.32]) hoop(solid, TR + 0.41, 0.012, M.steel, [0, deck + h, TZ])
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2
    strut(solid, around(TR + 0.41, a, deck), around(TR + 0.41, a, deck + 0.32), 0.01, M.steel)
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + 0.26
    strut(solid, around(TR + 0.1, a, deck - 0.36), around(TR + 0.38, a, deck - 0.05), 0.018)
  }
  // Level marks up the glass, longer at each quarter.
  const tick = glow(light(0.75, 0.72, 0.78))
  for (let i = 1; i < 12; i++) {
    const quarter = i % 3 === 0
    const a = 0.62 - (quarter ? 0 : 0.045)
    const at = [Math.sin(a) * (TR + 0.03), mix(EMPTY, FULL, i / 12), TZ + Math.cos(a) * (TR + 0.03)] as const
    noShadow(put(solid, new THREE.PlaneGeometry(quarter ? 0.3 : 0.15, 0.026), tick, at)).rotation.y = 0.62
  }

  const uniforms = { time, top: { value: 3 }, power: { value: 1 }, noise: { value: noise } }
  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(TR - 0.05, TR - 0.05, 1, 72, 1, true),
    new THREE.ShaderMaterial({ uniforms, vertexShader: surfaceVert, fragmentShader: liquidFrag }),
  )
  const surface = new THREE.Mesh(
    new THREE.CircleGeometry(TR - 0.05, 72),
    new THREE.ShaderMaterial({ uniforms, vertexShader: surfaceVert, fragmentShader: liquidTopFrag }),
  )
  liquid.position.z = surface.position.z = TZ
  surface.rotation.x = -Math.PI / 2
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(TR, TR, FULL - 0.5, 72, 1, true), glass('#ffd9bd', 0.55))
  wall.position.set(0, (FULL + 0.5) / 2, TZ)
  wall.renderOrder = 3
  scene.add(liquid, surface, wall)
  sign(solid)

  const lamps = [-2.3, 2.3].map((x) => lamp([x, 1.9, TZ + 2.1], 15, '#ff8436', 1.3))
  /** `full` is 0 to 1; `surge` jumps to 1 when an app is switched on and settles. */
  return (full: number, surge: number, t: number) => {
    const power = (0.62 + full * 0.32) * (1 + Math.sin(t * 1.5) * 0.03) + surge * 0.45
    const y = EMPTY + 0.02 + full * (FULL - EMPTY - 0.05) + Math.sin(t * 2.1) * 0.008 + Math.sin(t * 9) * surge * 0.03
    uniforms.power.value = power
    uniforms.top.value = y
    liquid.scale.y = y - EMPTY
    liquid.position.y = (y + EMPTY) / 2
    surface.position.y = y
    for (const l of lamps) {
      l.position.y = 0.7 + (y - EMPTY) * 0.6
      l.intensity = (1.2 + full * 13) * power * 1.15
    }
  }
}

/** Concrete cast in rings, with ribs and rain stains. */
const towerTexture = () => {
  const t = drawn(512, 512, (x) => {
    x.fillStyle = '#a9a6b0'
    x.fillRect(0, 0, 512, 512)
    x.fillStyle = 'rgba(20,18,28,0.13)'
    for (let i = 0; i < 64; i += 2) x.fillRect(i * 8, 0, 3, 512)
    for (let i = 0; i < 14; i++) {
      x.fillStyle = 'rgba(15,14,22,0.34)'
      x.fillRect(0, i * 36.6, 512, 2.5)
      x.fillStyle = 'rgba(255,255,255,0.1)'
      x.fillRect(0, i * 36.6 + 2.5, 512, 1.5)
    }
    for (let i = 0; i < 90; i++) {
      const length = 60 + ((i * 71) % 240)
      const g = x.createLinearGradient(0, 0, 0, length)
      g.addColorStop(0, `rgba(24,20,30,${0.1 + (i % 5) * 0.05})`)
      g.addColorStop(1, 'rgba(24,20,30,0)')
      x.fillStyle = g
      x.fillRect((i * 197.3) % 512, 0, 3 + (i % 11), length)
    }
  })
  t.wrapS = THREE.RepeatWrapping
  return t
}

const TOWERS = [
  [-3.75, -4.1, 1.42],
  [3.75, -4.1, 1.42],
  [-6.5, -6.6, 1.5],
  [6.5, -6.6, 1.5],
] as const

export function buildTowers({ scene, solid, shade }: Kit) {
  const skin = mat('#c9c6d0', { map: towerTexture(), roughness: 0.9, side: THREE.DoubleSide })
  const outline: Array<[number, number]> = []
  for (let i = 0; i <= 30; i++) {
    const y = 0.34 + (i / 30) * 2.66
    outline.push([0.7 + 0.52 * (1 - y / 2.2) ** 2, y])
  }
  outline.push([0.79, 3.02], [0.8, 3.06], [0.76, 3.08], [0.68, 3.06], [0.62, 2.6])
  const beacons = TOWERS.map(([x, z, s]) => {
    const g = group(solid, [x, 0, z])
    g.scale.setScalar(s)
    loose(turned(g, outline, skin))
    const legs = 22
    for (let i = 0; i < legs; i++) {
      const foot = (k: number) => [Math.cos((k / legs) * Math.PI * 2) * 1.24, 0, Math.sin((k / legs) * Math.PI * 2) * 1.24] as const
      const a = ((i + 0.5) / legs) * Math.PI * 2
      const knee = [Math.cos(a) * 1.08, 0.36, Math.sin(a) * 1.08] as const
      strut(g, foot(i), knee, 0.026, M.concrete)
      strut(g, knee, foot(i + 1), 0.026, M.concrete)
    }
    cylinder(g, 1.3, 0.05, M.slab, [0, 0.02, 0])
    const red = glow()
    for (const a of [-0.9, 0.9]) noShadow(ball(g, 0.03, red, [Math.sin(a) * 0.8, 3.12, Math.cos(a) * 0.8]))
    shade(x, z, s * 3.6, s * 3.2)
    return red
  })
  // Pipes from the tank.
  for (const side of [-1, 1])
    for (const [y, r] of [[0.78, 0.13], [1.12, 0.085]]) {
      strut(solid, [side * 1.5, y, TZ - 0.2], [side * 2.9, y, TZ - 1], r, M.steel)
      for (const u of [0.12, 0.86]) {
        const x = mix(1.5, 2.9, u)
        noShadow(strut(solid, [side * x, y, TZ - 0.2 - 0.8 * u], [side * (x + 0.09), y, TZ - 0.251 - 0.8 * u], r * 1.45))
      }
    }

  const map = spotTexture()
  const steam = Array.from({ length: 30 }, () => {
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#8d7078', transparent: true, depthWrite: false, opacity: 0, fog: false }))
    o.layers.set(MINOR)
    scene.add(o)
    return o
  })
  let working = 0
  /** `load` is how much of the plant is running, 0 to 1. */
  return (load: number, t: number, dt: number) => {
    beacons.forEach((red, k) => {
      const q = Math.max(0, Math.sin(t * 1.7 + k * 1.3)) ** 6
      red.color.setRGB(0.2 + q * 1.5, 0.006 + q * 0.05, 0.006 + q * 0.04)
    })
    working += (load - working) * (1 - Math.exp(-dt * 0.9))
    steam.forEach((o, i) => {
      o.visible = working > 0.01
      const u = (t * 0.09 + i / 30) % 1
      const side = i % 2 ? 1 : -1
      o.position.set(side * 3.75 + Math.sin(i * 2.7 + t * 0.25) * 0.34 * (1 + u * 1.6) + u * 0.5, 4.25 + u * 1.75, -4.1 + Math.cos(i * 1.9) * 0.3)
      o.scale.setScalar(0.95 + u * 1.5 + (i % 3) * 0.2)
      o.material.opacity = Math.sin(Math.PI * u ** 0.7) * 0.2 * working
    })
  }
}

function pylon({ solid, shade }: Kit, x: number, z: number) {
  const H = 2.62
  /** A leg's offset from the centre at height h: they lean in toward the top. */
  const leg = (side: number, h: number) => side * mix(0.27, 0.055, h / H)
  const at = (a: number, b: number, h: number) => [x + leg(a, h), h, z + leg(b, h)] as const
  for (const a of [-1, 1]) for (const b of [-1, 1]) strut(solid, at(a, b, 0), at(a, b, H), 0.021)
  for (let h = 0; h < 2.5; h += 0.5)
    for (const b of [-1, 1]) {
      strut(solid, at(-1, b, h), at(1, b, h + 0.5), 0.01)
      strut(solid, at(1, b, h), at(-1, b, h + 0.5), 0.01)
      strut(solid, at(-1, b, h + 0.5), at(1, b, h + 0.5), 0.01)
    }
  for (const [y, w] of [[2.12, 0.56], [2.46, 0.36]]) {
    box(solid, w * 2, 0.035, 0.06, M.frame, [x, y, z], 0.01)
    for (const k of [-1, 1]) strut(solid, [x + k * w * 0.92, y, z], [x + k * 0.08, y + 0.17, z], 0.009)
  }
  for (const k of [-0.46, 0.46]) for (let q = 0; q < 3; q++) cylinder(solid, 0.035, 0.022, M.ceramic, [x + k, 2.08 - q * 0.035, z])
  shade(x, z, 1.3, 1.1)
}

const WIRE = light(2.1, 0.46, 0.04)
const WIRE_STEPS = 140
const WIRE_SIDES = 7

/** Two wires from the tank to a place, over a pylon for the outer two. */
export function buildLine(kit: Kit, place: number) {
  const { scene, solid } = kit
  const to = PLACES[place]
  const side = place - 1
  const post = side * 2.55
  if (side) pylon(kit, post, -0.5)
  const wires = [-0.46, 0.46].map((k) => {
    const a = Math.asin(clamp((side ? side * 0.62 + k * 0.42 : k) / (TR + 0.5), -1, 1))
    const from = new THREE.Vector3(Math.sin(a) * (TR + 0.5), 2.13, TZ + Math.cos(a) * (TR + 0.5))
    const end = new THREE.Vector3(to.x + k * (side ? 0.4 : 0.12), [1.32, 1.83, 1.62][place], to.z - (side ? 0.42 : 0))
    const stops = side ? [from, new THREE.Vector3(post + k, 1.98, -0.5), end] : [from, end]
    for (let q = 0; q < 3; q++) cylinder(solid, 0.045 - 0.006 * q, 0.028, M.ceramic, [from.x, from.y - 0.1 + q * 0.035, from.z])
    const points: THREE.Vector3[] = []
    for (let q = 0; q < stops.length - 1; q++)
      for (let u = 0; u < (q === stops.length - 2 ? 17 : 16); u++) {
        const f = u / 16
        const v = stops[q].clone().lerp(stops[q + 1], f)
        v.y -= (side ? 1 : 0.75) * f * (1 - f)
        points.push(v)
      }
    const curve = new THREE.CatmullRomCurve3(points)
    put(solid, new THREE.TubeGeometry(curve, 120, 0.014, 6), M.black)
    const hot = new THREE.Mesh(new THREE.TubeGeometry(curve, WIRE_STEPS, 0.024, WIRE_SIDES), glow(WIRE.clone()))
    scene.add(hot)
    const spark = glow(light(5, 1.7, 0.3))
    const pulses = Array.from({ length: 4 }, () => {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), spark)
      o.layers.set(MINOR)
      scene.add(o)
      return o
    })
    return { curve, hot, pulses }
  })

  const wave = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { q: { value: 0 } },
      vertexShader: flatVert,
      fragmentShader: waveFrag,
    }),
  )
  wave.rotation.x = -Math.PI / 2
  wave.position.set(to.x, 0.09, to.z + 0.3)
  wave.scale.set(6.4, 5.2, 1)
  scene.add(wave)
  let landed = 0

  /** `reach` is how far the power has run along the wires, 0 to 1. */
  return (reach: number, busy: boolean, t: number, dt: number) => {
    landed = reach >= 1 ? landed + dt : 0
    wave.visible = landed > 0 && landed < 1.5
    wave.material.uniforms.q.value = clamp(landed / 1.5)
    const heat = reach < 1 ? 1.5 : busy ? 0.95 + Math.sin(t * 7) * 0.12 : 0.5
    wires.forEach(({ curve, hot, pulses }, j) => {
      hot.visible = reach > 0
      hot.geometry.setDrawRange(0, Math.floor(WIRE_STEPS * reach) * WIRE_SIDES * 6)
      hot.material.color.copy(WIRE).multiplyScalar(heat)
      pulses.forEach((o, n) => {
        const leading = n === 0 && reach < 1
        const u = leading ? reach : (t * (busy ? 0.7 : 0.22) + n / 4 + j * 0.13) % 1
        o.visible = reach > 0 && u <= reach
        if (o.visible) curve.getPointAt(clamp(u), o.position)
        o.scale.setScalar(leading ? 1.9 : busy ? 1 : 0.6)
      })
    })
  }
}
