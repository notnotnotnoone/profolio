import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { LEFT, PROBLEMS, type Problem, type Share } from './problems'

/** Each mood: the ground (top, bottom), the bricks, the line, the lines that failed, and the words. */
const MOODS = {
  blue: { top: '#dfe3ff', low: '#8f9dff', brick: '#aab4ff', line: '#12122a', dead: '#7a86e0', ink: '#12122a', soft: '#3a4080' },
  dark: { top: '#0c0c0f', low: '#1d1d22', brick: '#54545f', line: '#ff8a2b', dead: '#6d6d78', ink: '#ffffff', soft: '#a4a4ad' },
  green: { top: '#d3f86c', low: '#1fd67c', brick: '#8fe356', line: '#101208', dead: '#5aa83a', ink: '#10120c', soft: '#2c4316' },
  pink: { top: '#ff9ea4', low: '#ff3c7a', brick: '#ff6f8c', line: '#1a0a10', dead: '#c93a60', ink: '#1a0a10', soft: '#5c1430' },
  win: { top: '#ffb84c', low: '#ff6527', brick: '#fff7ec', line: '#1b0d04', dead: '#cf5a1c', ink: '#1b0d04', soft: '#5a2a08' },
  orange: { top: '#ffb84c', low: '#ff6527', brick: '#ff8c35', line: '#ffffff', dead: '#cf5a1c', ink: '#1b0d04', soft: '#5a2a08' },
}
export type Mood = keyof typeof MOODS

const PAINTED = ['top', 'low', 'brick', 'line', 'dead'] as const
type Painted = (typeof PAINTED)[number]

const COUNT = 460
/** One brick of the plan. */
const CELL = 0.455
/** The three small walls: where they stand, and one row's height. */
export const BASE = -1.25
export const laneX = (i: number) => (i - 1) * 3.08
const SMALL = 0.315
/** The big wall's bricks and its foot. */
const WIDE = 1.3
export const TALL = 0.52
export const FOOT = -0.8
/** The loose brick of each row. */
export const GAPS = [-1.3, -1.95, -1.3, -0.65, -1.3]

/** 3 x 5 letters, for the name at the end. */
const LETTERS: Record<string, string> = {
  N: '111101101101101', O: '111101101101111', T: '111010010010010', E: '111100110100111', Y: '101101010010010',
  U: '101101101101111', R: '110101110101101', A: '010101111101101', M: '101111111101101',
}

export const V = (x: number, y: number, z = 0.12) => new THREE.Vector3(x, y, z)
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
export const easeOut = (t: number) => 1 - (1 - t) ** 3
const rnd = (i: number, k = 1) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}
const toward = (dt: number, speed: number) => 1 - Math.exp(-dt * speed)

type Brick = {
  p: THREE.Vector3
  s: THREE.Vector3
  r: THREE.Euler
  /** Where it is flying, if anywhere. */
  to: THREE.Vector3 | null
  from: THREE.Vector3
  sizeFrom: THREE.Vector3
  sizeTo: THREE.Vector3
  t: number
  wait: number
  dur: number
  arc: number
  /** A shake, and how long ago it hit (negative: still on its way). */
  jolt: number
  joltAge: number
  /** Which small wall it is in, or -1. */
  lane: number
  /** Which percent of the plan it is. */
  percent: number
  fall: { v: THREE.Vector3; spin: THREE.Vector3; t: number } | null
  lift: number
}

export type Rope = {
  curve: THREE.CatmullRomCurve3
  tube: THREE.Mesh
  tip: THREE.Mesh
  foot: THREE.Mesh
  /** Draws it up to k (0..1). */
  set: (k: number) => void
  /** It failed: it turns into the color of the ground. */
  fade: () => void
  drop: () => void
}

type View = { x: number; y: number; yaw: number; up: number; back: number }
export type Scene = ReturnType<typeof createScene>

/** The wall, its bricks, the lines and the light. Without WebGL everything still moves, and nothing is drawn. */
export function createScene(stage: HTMLElement, host: HTMLElement) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 80)

  let renderer: THREE.WebGLRenderer | null = null
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const plain = () => {
    canvas.removeEventListener('webglcontextlost', plain)
    canvas.remove()
    renderer = null
    stage.dataset.plain = ''
  }
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    canvas.addEventListener('webglcontextlost', plain)
    host.append(canvas)
  } catch (err) {
    console.warn('[tokensolve] picture off:', err)
    plain()
  }

  /* ---- a new mood floods the stage from the line's tip ---- */
  const flood = { uFrom: { value: new THREE.Vector2() }, uR: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) } }
  const paint = Object.fromEntries(
    PAINTED.map((r) => [r, [{ value: new THREE.Color(MOODS.blue[r]) }, { value: new THREE.Color(MOODS.blue[r]) }]]),
  ) as Record<Painted, [{ value: THREE.Color }, { value: THREE.Color }]>
  let mood: Mood = 'blue'
  let flooding: { t: number; inked: boolean } | null = null

  function moody<M extends THREE.Material>(mat: M, role: Painted | 'back'): M {
    const [a, b] = role === 'back' ? [paint.top, paint.low] : [paint[role], paint[role]]
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, flood, { a0: a[0], a1: a[1], b0: b[0], b1: b[1] })
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uFrom, uSize; uniform float uR; uniform vec3 a0, a1, b0, b1;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float m = 1.0 - smoothstep(uR - 2.0, uR + 2.0, distance(gl_FragCoord.xy, uFrom));
          float k = clamp(gl_FragCoord.y / uSize.y, 0.0, 1.0);
          diffuseColor.rgb *= mix(mix(b0, a0, k), mix(b1, a1, k), m);`,
        )
    }
    mat.customProgramCacheKey = () => 'moody'
    return mat
  }

  const ink = () => {
    const m = MOODS[mood]
    stage.style.setProperty('--ink', m.ink)
    stage.style.setProperty('--soft', m.soft)
    stage.style.setProperty('--tsv-top', m.top)
    stage.style.setProperty('--tsv-low', m.low)
    stage.dataset.mood = mood
  }
  function setMood(next: Mood, at: THREE.Vector3) {
    if (next === mood) return
    for (const r of PAINTED) {
      paint[r][0].value.set(MOODS[mood][r])
      paint[r][1].value.set(MOODS[next][r])
    }
    mood = next
    const v = at.clone().project(camera)
    flood.uFrom.value.set((v.x * 0.5 + 0.5) * flood.uSize.value.x, (v.y * 0.5 + 0.5) * flood.uSize.value.y)
    flood.uR.value = 0
    flooding = { t: 0, inked: false }
  }
  function stepFlood(dt: number) {
    if (!flooding) return
    flooding.t += dt
    // The words change color once the flood has reached them.
    if (flooding.t > 0.26 && !flooding.inked) {
      flooding.inked = true
      ink()
    }
    flood.uR.value = ease(Math.min(1, flooding.t)) * flood.uSize.value.length()
    if (flooding.t < 1) return
    for (const r of PAINTED) paint[r][0].value.copy(paint[r][1].value)
    flooding = null
  }

  /* ---- ground and light ---- */
  const back = new THREE.Mesh(new THREE.PlaneGeometry(70, 90), moody(new THREE.MeshLambertMaterial(), 'back'))
  back.position.z = -1.25
  back.receiveShadow = true
  const sun = new THREE.DirectionalLight('#ffffff', 2.1)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 12, bottom: -10, near: 1, far: 50 })
  sun.shadow.radius = 7
  sun.shadow.intensity = 0.5
  sun.shadow.normalBias = 0.03
  scene.add(back, new THREE.HemisphereLight('#ffffff', '#d8d8e0', 1.75), sun, sun.target)

  /* ---- bricks ---- */
  const mesh = new THREE.InstancedMesh(
    new RoundedBoxGeometry(1, 1, 1, 3, 0.07),
    moody(new THREE.MeshStandardMaterial({ roughness: 0.62 }), 'brick'),
    COUNT,
  )
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  scene.add(mesh)
  const none = () => new THREE.Vector3(0.001, 0.001, 0.001)
  const bricks: Brick[] = Array.from({ length: COUNT }, (_, i) => {
    mesh.setColorAt(i, new THREE.Color('#fff').multiplyScalar(0.86 + rnd(i) * 0.2))
    return {
      p: new THREE.Vector3(0, 12, 0), s: new THREE.Vector3(), r: new THREE.Euler(),
      to: null, from: new THREE.Vector3(), sizeFrom: new THREE.Vector3(), sizeTo: new THREE.Vector3(),
      t: 1, wait: 0, dur: 1, arc: 0, jolt: 0, joltAge: 9, lane: -1, percent: 99, fall: null, lift: 0,
    }
  })
  /** The loose brick of each row of the big wall. */
  let loose: Brick[] = []

  function send(b: Brick, to: THREE.Vector3, size: THREE.Vector3, wait: number, dur: number, arc = 0) {
    b.from.copy(b.p)
    b.sizeFrom.copy(b.s)
    b.to = to
    b.sizeTo.copy(size)
    Object.assign(b, { t: 0, wait, dur, arc, fall: null, lift: 0 })
    b.r.set(0, 0, 0)
  }
  function hide(b: Brick) {
    b.s.copy(none())
    b.p.set(0, 14, -3)
    Object.assign(b, { lane: -1, percent: 99, t: 1, to: null, fall: null })
  }

  /** Your plan. The flat bricks are already used. */
  function layPlan() {
    bricks.forEach((b, i) => {
      if (i > 99) return hide(b)
      const col = Math.floor(i / 5)
      const left = i < LEFT
      const to = new THREE.Vector3((col - 9.5) * CELL, -0.95 + (i % 5) * CELL, left ? 0.1 : -1)
      b.lane = -1
      b.percent = left ? i : 99
      b.p.set(to.x, 7 + rnd(i) * 2, 0.6)
      b.s.set(CELL - 0.04, CELL - 0.04, left ? 0.9 : 0.12)
      send(b, to, b.s, col * 0.025 + (i % 5) * 0.06, 0.6, 0.4)
    })
  }
  /** The share you gave flies off, and the rest goes. */
  function spendPlan(share: Share) {
    bricks.forEach((b, i) => {
      if (b.percent < share) send(b, new THREE.Vector3(b.p.x * 1.15, 9 + rnd(i), 2), b.s.clone(), b.percent * 0.009, 0.65, 1)
      else if (i < 100) send(b, b.p.clone(), none(), 0.1, 0.35)
    })
  }

  /** Three walls to choose from: the thicker, the harder. */
  function layLanes() {
    let n = 0
    PROBLEMS.forEach((p, lane) => {
      for (let r = 0; r < p.rows; r++) {
        const row = r % 2 ? [[-1.075, 0.43], [-0.43, 0.86], [0.43, 0.86], [1.075, 0.43]] : [[-0.86, 0.86], [0, 0.86], [0.86, 0.86]]
        for (const [x, w] of row) {
          const b = bricks[n++]
          const to = new THREE.Vector3(laneX(lane) + x, BASE + SMALL * (r + 0.5), 0)
          b.lane = lane
          b.percent = 99
          b.p.set(to.x, 7 + rnd(n) * 2, 0.6)
          b.s.set(w - 0.035, SMALL - 0.035, 0.8)
          send(b, to, b.s, lane * 0.12 + r * 0.055 + rnd(n, 2) * 0.06, 0.55, 0.5)
        }
      }
    })
    for (; n < COUNT; n++) hide(bricks[n])
  }

  /** One big wall, built from the same bricks: the chosen small wall's go first. */
  function layWall({ ends }: Problem, lane: number) {
    loose = []
    const spots: Array<{ x: number; y: number; r: number }> = []
    for (let r = 0; r < (ends === 'solved' ? 5 : 30); r++)
      for (let c = -7; c <= 7; c++) spots.push({ x: c * WIDE + (r % 2 ? WIDE / 2 : 0), y: FOOT + (r + 0.5) * TALL, r })
    spots.sort((a, b) => a.y - b.y || Math.abs(a.x) - Math.abs(b.x))
    const rank = (b: Brick) => (b.lane === lane ? 2 : b.lane >= 0 ? 1 : 0)
    const pool = [...bricks].sort((a, b) => rank(b) - rank(a))
    pool.forEach((b, i) => {
      const s = spots[i]
      b.p.y = Math.max(b.p.y, -9)
      b.p.z = Math.min(b.p.z, 3)
      if (!s) return send(b, b.p.clone().setZ(-1), none(), rnd(i) * 0.3, 0.6)
      if (b.lane < 0 && b.p.y > 12) b.p.set(s.x, 12 + rnd(i) * 3, 1)
      const wait = Math.min(1.1, (s.y - FOOT) * 0.07 + Math.abs(s.x) * 0.05) + rnd(i) * 0.15
      send(b, new THREE.Vector3(s.x, s.y, 0), new THREE.Vector3(WIDE - 0.05, TALL - 0.05, 0.95), wait, 0.95, 1.4 + rnd(i, 3) * 1.6)
      if (s.r < 5 && Math.abs(s.x - GAPS[s.r]) < 0.1) loose[s.r] = b
    })
  }
  /** The wall as it stands after someone got through. */
  function openGaps() {
    for (const b of loose) send(b, b.to!.clone(), none(), 0, 0.3)
  }

  /** A name, in the wall's bricks. Returns where to underline it. */
  function spell(rows: string[]) {
    const cell = Math.min(0.26, 8.6 / Math.max(...rows.map((r) => r.length * 4 - 1)))
    const spots: THREE.Vector3[] = []
    rows.forEach((word, l) =>
      [...word].forEach((ch, i) =>
        [...LETTERS[ch]].forEach((on, k) => {
          if (on !== '1') return
          const x = (i * 4 + (k % 3) - (word.length * 4 - 2) / 2) * cell
          spots.push(new THREE.Vector3(x, 0.75 + (rows.length / 2 - l) * 6.2 * cell - Math.floor(k / 3) * cell, 0.2))
        }),
      ),
    )
    spots.sort((a, b) => a.x - b.x)
    const seen = bricks.filter((b) => b.s.x > 0.1 && !b.fall && b.p.y > -6).sort((a, b) => a.p.x - b.p.x)
    const spare = bricks.filter((b) => !seen.includes(b))
    const step = seen.length / spots.length
    const mine = new Set<Brick>()
    let used = 0
    spots.forEach((to, i) => {
      // Enough on the wall: spread over it. Too few: every other one comes from below.
      let b = step >= 1 ? seen[Math.floor(i * step)] : i % 2 ? spare.pop() : seen[used++]
      b ??= spare.pop() ?? seen[used++]
      if (b.s.x < 0.1) b.p.set(to.x, -7, 1)
      mine.add(b)
      send(b, to, new THREE.Vector3(cell - 0.025, cell - 0.025, 0.5), 0.15 + (to.x + 5) * 0.09 + rnd(i) * 0.15, 1.05, 2 + rnd(i, 3) * 3)
    })
    for (const b of seen) {
      if (mine.has(b)) continue
      b.to = null
      b.fall = {
        v: new THREE.Vector3((b.p.x + rnd(b.p.x) - 0.5) * 1.3, 2 + rnd(b.p.y, 2) * 5, 3 + rnd(b.p.x, 4) * 4),
        spin: new THREE.Vector3(rnd(b.p.x, 5) * 7, rnd(b.p.y, 6) * 6 - 3, rnd(b.p.x, 7) * 6 - 3),
        t: 0,
      }
    }
    return { y: 0.75 - (rows.length / 2) * 6.2 * cell + 0.5 * cell, w: (rows[rows.length - 1].length * 4 - 1) * cell }
  }

  /** Something hit the wall at x, y. */
  function knock(x: number, y: number, power: number) {
    for (const b of bricks) {
      const d = Math.hypot(b.p.x - x, b.p.y - y)
      if (d >= 4.5) continue
      b.jolt = power * Math.exp(-d * 0.75)
      b.joltAge = -d * 0.045
    }
  }
  /** Knocks the loose brick out of a row. */
  function dropLoose(row: number, side: 1 | -1) {
    const b = loose[row]
    b.fall = { v: new THREE.Vector3(side * (0.5 + rnd(b.p.x)), 0.6, 3.4), spin: new THREE.Vector3(3.2, side * 1.6, side * 1.3), t: 0 }
  }
  /** A small shake through one small wall, from the foot up. */
  function nudgeLane(lane: number) {
    for (const b of bricks) if (b.lane === lane) Object.assign(b, { jolt: 0.1, joltAge: -(b.p.y - BASE) * 0.04 })
  }
  /** A wave through the finished name. */
  function waveName() {
    for (const b of bricks) if (!b.fall && b.s.x > 0.1) Object.assign(b, { jolt: 0.16, joltAge: -(b.p.x + 5) * 0.05 })
  }

  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const at = new THREE.Vector3()
  function moveBricks(dt: number) {
    bricks.forEach((b, i) => {
      if (b.to && b.t < 1) {
        if (b.wait > 0) b.wait -= dt
        else {
          b.t = Math.min(1, b.t + dt / b.dur)
          const e = b.arc ? ease(b.t) : easeOut(b.t)
          b.p.lerpVectors(b.from, b.to, e)
          b.s.lerpVectors(b.sizeFrom, b.sizeTo, e)
          if (b.arc) {
            const k = Math.sin(Math.PI * e)
            b.p.z += k * b.arc
            b.r.set(k * (rnd(i, 5) - 0.5), k * (rnd(i, 6) - 0.5), k * (rnd(i, 7) - 0.5))
          }
        }
      }
      if (b.fall) {
        const f = b.fall
        f.t += dt
        b.p.addScaledVector(f.v, dt)
        if (f.t > 0.16) {
          f.v.y -= 15 * dt
          b.r.x += f.spin.x * dt
          b.r.y += f.spin.y * dt
          b.r.z += f.spin.z * dt
        }
      }
      b.joltAge += dt
      const j = b.joltAge > 0 && b.joltAge < 1.4 ? b.jolt * Math.exp(-b.joltAge * 5) * Math.sin(b.joltAge * 26) : 0
      const lift = b.percent < point.share ? 0.75 : b.lane >= 0 && b.lane === point.lane ? 0.3 : 0
      b.lift += (lift - b.lift) * toward(dt, 10)
      at.set(b.p.x, b.p.y + j * 0.5, b.p.z + j + b.lift)
      mesh.setMatrixAt(i, m4.compose(at, q.setFromEuler(b.r), b.s))
    })
    mesh.instanceMatrix.needsUpdate = true
  }

  /* ---- lines ---- */
  const ropes = new Set<Rope>()
  const alive = moody(new THREE.MeshStandardMaterial({ roughness: 0.42 }), 'line')
  const dead = moody(new THREE.MeshStandardMaterial({ roughness: 0.6 }), 'dead')
  const coats = new Map<string, THREE.Material>()
  const coat = (color: string) => {
    let m = coats.get(color)
    if (!m) coats.set(color, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.4, emissive: color, emissiveIntensity: 0.35 })))
    return m
  }
  /** A line through some points. With a color it keeps that color whatever the mood. */
  function rope(points: THREE.Vector3[], radius: number, color?: string): Rope {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
    const long = Math.max(60, points.length * 26)
    const round = 12
    const mat = color ? coat(color) : alive
    const ball = new THREE.SphereGeometry(radius * 1.02, 20, 14)
    const tube = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.TubeGeometry(curve, long, radius, round), mat)
    const tip = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(ball, mat)
    const foot = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(ball, mat)
    const parts = [tube, tip, foot]
    for (const o of parts) {
      o.castShadow = true
      o.frustumCulled = false
      scene.add(o)
    }
    foot.position.copy(points[0])
    const line: Rope = {
      curve,
      tube,
      tip,
      foot,
      set(k) {
        const n = Math.floor(Math.max(0, Math.min(1, k)) * long)
        tube.geometry.setDrawRange(0, n * round * 6)
        curve.getPointAt(n / long, tip.position)
        for (const o of parts) o.visible = k > 0
      },
      fade() {
        for (const o of parts) o.material = dead
      },
      drop() {
        scene.remove(...parts)
        tube.geometry.dispose()
        ball.dispose()
        ropes.delete(line)
      },
    }
    line.set(0)
    ropes.add(line)
    return line
  }

  /* ---- camera ---- */
  const cam: View = { x: 0, y: 0, yaw: 0, up: 0, back: 21 }
  const aim: View = { ...cam }
  let turn = 2.2
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
  /** What is being pointed at: a share of the plan, or one of the small walls. */
  const point = { share: 0, lane: -1 }

  let width = 0
  let height = 0
  function fit() {
    const w = stage.offsetWidth || 1
    const h = stage.offsetHeight || 1
    if (w === width && h === height) return
    width = w
    height = h
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    renderer?.setPixelRatio(ratio)
    renderer?.setSize(w, h, false)
    flood.uSize.value.set(w * ratio, h * ratio)
    camera.aspect = w / h
    // A narrow stage still shows the same width of wall.
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(14)) * Math.max(1, 0.93 / camera.aspect)))
    camera.updateProjectionMatrix()
  }

  ink()
  /** Compiling can take a while the first time, so it happens beside the page, not in its way. */
  let compiled: 'no' | 'going' | 'yes' = 'no'
  function draw() {
    if (!renderer) return
    if (compiled === 'yes') return renderer.render(scene, camera)
    if (compiled === 'going') return
    compiled = 'going'
    const done = () => (compiled = 'yes')
    renderer.compileAsync(scene, camera).then(done, done)
  }

  return {
    point,
    setMood,
    layPlan,
    spendPlan,
    layLanes,
    layWall,
    openGaps,
    spell,
    knock,
    dropLoose,
    nudgeLane,
    waveName,
    rope,
    clearRopes() {
      for (const r of [...ropes]) r.drop()
    },
    look(to: Partial<View>, speed = 2.2) {
      Object.assign(aim, to)
      turn = speed
    },
    /** Pointer over the stage, -1..1 each way. */
    lean(x: number, y: number) {
      mouse.x = x
      mouse.y = y
    },
    frame(dt: number) {
      fit()
      stepFlood(dt)
      moveBricks(dt)
      for (const k of ['x', 'y', 'yaw', 'up', 'back'] as const) cam[k] += (aim[k] - cam[k]) * toward(dt, turn)
      mouse.sx += (mouse.x - mouse.sx) * toward(dt, 4)
      mouse.sy += (mouse.y - mouse.sy) * toward(dt, 4)
      const yaw = cam.yaw + mouse.sx * 0.09
      camera.position.set(cam.x + Math.sin(yaw) * cam.back, cam.y - cam.up + mouse.sy * 0.8, Math.cos(yaw) * cam.back)
      camera.lookAt(cam.x, cam.y, 0)
      sun.position.set(cam.x - 7, cam.y + 11, 13)
      sun.target.position.set(cam.x, cam.y, 0)
      draw()
    },
    drawn: () => !renderer || compiled === 'yes',
    dispose() {
      canvas.removeEventListener('webglcontextlost', plain)
      renderer?.dispose()
      renderer?.forceContextLoss()
      canvas.remove()
    },
  }
}

/** Where along a curve it is nearest to a point (0..1). */
export function nearest(curve: THREE.Curve<THREE.Vector3>, p: THREE.Vector3): number {
  let best = 0
  let least = Infinity
  for (let i = 0; i <= 400; i++) {
    const d = curve.getPointAt(i / 400).distanceTo(p)
    if (d >= least) continue
    least = d
    best = i / 400
  }
  return best
}
