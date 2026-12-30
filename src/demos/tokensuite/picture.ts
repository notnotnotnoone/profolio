/** The Token Suite's picture, put together. Draws whatever a Story says; knows nothing about buttons or words. */
import * as THREE from 'three'
import { createLook, MINOR } from './look'
import { fuse, spotTexture, type Kit } from './parts'
import { buildLine, buildSky, buildTank, buildTowers } from './plant'
import { buildFriends, buildProblem, buildProjects } from './places'
import { level, ownPlan, POWER_UP, type Story } from './story'

type View = { x: number; z: number; height: number; back: number; turn: number }
const WIDE: View = { x: 0, z: 0, height: 5.7, back: 27.6, turn: 0 }
/** A small move toward whatever was just switched on. */
const CLOSE: View[] = [
  { x: -0.8, z: 0.2, height: 5.3, back: 25.4, turn: -0.07 },
  { x: 0, z: 0.3, height: 5.3, back: 25.2, turn: 0 },
  { x: 0.8, z: 0.2, height: 5.3, back: 25.4, turn: 0.07 },
]
const LOOK_AT = 1.5
/** How quickly power runs down a line: it lands about a second after the press. */
const RUN = 5.2

export type Picture = {
  canvas: HTMLCanvasElement
  /** Settles once every shader is ready. */
  compiled: Promise<void>
  resize(w: number, h: number): void
  /** Draws one frame. The pointer is -1 to 1 across the stage. */
  draw(story: Story, dt: number, pointer: readonly [number, number]): void
  /** Forgets the last story and hands back most of its memory. */
  rest(): void
  dispose(): void
}

/** Throws without WebGL2. */
export function createPicture(): Picture {
  const canvas = document.createElement('canvas')
  const look = createLook(canvas)
  const { scene, camera } = look
  const solid = new THREE.Group()
  scene.add(solid)

  const shades: THREE.BufferGeometry[] = []
  const time = { value: 0 }
  const kit: Kit = {
    scene,
    solid,
    noise: look.noise,
    time,
    lamp(at, reach, color = '#ff9a3d', decay = 1.6) {
      const l = new THREE.PointLight(color, 0, reach, decay)
      l.position.set(...at)
      scene.add(l)
      return l
    },
    shade(x, z, w, d, y = 0.012) {
      shades.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z).toNonIndexed())
    },
  }

  buildSky(kit)
  const tank = buildTank(kit)
  const towers = buildTowers(kit)
  const lines = [0, 1, 2].map((i) => buildLine(kit, i))
  const friends = buildFriends(kit)
  const problem = buildProblem(kit)
  const projects = buildProjects(kit)

  // Moonlight: a cool edge from behind, a little fill from the front.
  const front = new THREE.DirectionalLight('#8c9bff', 0.38)
  front.position.set(-6, 10, 8)
  front.castShadow = true
  front.shadow.mapSize.set(1024, 1024)
  Object.assign(front.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 })
  front.shadow.normalBias = 0.03
  const rim = new THREE.DirectionalLight('#7d90ff', 0.8)
  rim.position.set(-7, 6, -11)
  scene.add(front, rim, new THREE.HemisphereLight('#7a84c8', '#1c1719', 0.3))

  fuse(solid)
  const flat = new THREE.BufferGeometry()
  for (const [name, size] of [['position', 3], ['uv', 2]] as const)
    flat.setAttribute(name, new THREE.Float32BufferAttribute(shades.flatMap((g) => Array.from(g.attributes[name].array)), size))
  const under = new THREE.Mesh(
    flat,
    new THREE.MeshBasicMaterial({ color: '#000', map: spotTexture(), transparent: true, opacity: 0.75, depthWrite: false }),
  )
  under.renderOrder = 1
  under.layers.set(MINOR)
  scene.add(under)

  const view: View = { ...WIDE }
  const lean = [0, 0]
  let surge = 0
  let was = [false, false, false]
  let focus = -1
  let holding = 0

  function aim(dt: number, pointer: readonly [number, number]) {
    holding -= dt
    if (holding <= 0) focus = -1
    const to = focus < 0 ? WIDE : CLOSE[focus]
    const ease = 1 - Math.exp(-dt * 2.6)
    for (const k of Object.keys(WIDE) as Array<keyof View>) view[k] += (to[k] - view[k]) * ease
    lean.forEach((v, i) => (lean[i] += (pointer[i] - v) * (1 - Math.exp(-dt * 4))))
    const a = view.turn + lean[0] * 0.16
    camera.position.set(view.x + Math.sin(a) * view.back, view.height - lean[1] * 0.05 * view.back, view.z + Math.cos(a) * view.back)
    camera.lookAt(view.x, LOOK_AT, view.z)
  }

  return {
    canvas,
    compiled: look.compile(),
    resize: look.resize,
    draw(story, dt, pointer) {
      const t = (time.value += dt)
      const { on, done } = story
      on.forEach((o, i) => {
        if (!o || was[i]) return
        surge = 1
        focus = i
        holding = POWER_UP + 0.4
      })
      if (!on.some(Boolean)) focus = -1
      was = [...on]
      surge *= Math.exp(-dt * 1.6)

      aim(dt, pointer)
      tank(level(story) / 100, surge, t)
      towers(on.filter(Boolean).length / 3, t, dt)
      lines.forEach((line, i) => line(Math.min(1, done[i] * RUN), on[i] && done[i] < 1, t, dt))
      friends(done[0], (i) => ownPlan(story, i), t, dt)
      problem(done[1], t)
      projects(done[2], t, dt)
      look.draw(dt)
    },
    rest() {
      Object.assign(view, WIDE)
      surge = holding = 0
      focus = -1
      was = [false, false, false]
      look.rest()
    },
    dispose: look.dispose,
  }
}
