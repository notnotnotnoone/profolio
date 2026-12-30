import * as THREE from 'three'

const WALLS = ['#ff7a59', '#ffd35c', '#fff4e0', '#7fb2ff', '#ff9fc6', '#5f6bff', '#fff4e0']
const ROOFS = ['#7a1f3d', '#e8492e', '#2b5fd9', '#fff4e0', '#5c2ea6', '#ffd35c', '#0f7a5a']

const rnd = (i: number, k = 1) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

type House = {
  g: THREE.Group
  wall: THREE.MeshStandardMaterial
  roof: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  door: THREE.MeshStandardMaterial
  /** Its colors once it's better. */
  wallTo: THREE.Color
  roofTo: THREE.Color
  /** 0 grey, 1 done. */
  shown: number
  done: boolean
  y: number
  vy: number
}

/** A round town of grey houses that turn colorful one by one. Null without WebGL. */
export function createTown(onCount: (done: number, all: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  } catch (err) {
    console.warn('[tokenbuild] town off:', err)
    return null
  }
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#bfe6d2')
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 100)
  const sun = new THREE.DirectionalLight('#fff1d8', 2.5)
  sun.position.set(-8, 12, 7)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 })
  sun.shadow.normalBias = 0.03
  sun.shadow.radius = 4
  const world = new THREE.Group()
  scene.add(new THREE.HemisphereLight('#ffffff', '#a9d8c0', 1.9), sun, world)

  const paint = (color: THREE.ColorRepresentation) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = world) => {
    const o = new THREE.Mesh(geometry, material)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    to.add(o)
    return o
  }

  // The island, its square and its road
  add(new THREE.CylinderGeometry(6.1, 5.7, 0.7, 90), paint('#8fcf9f'), 0, -0.35, 0)
  add(new THREE.CylinderGeometry(5.72, 4.6, 0.9, 90), paint('#c98f63'), 0, -1.12, 0)
  add(new THREE.CylinderGeometry(1.25, 1.25, 0.04, 60), paint('#f3e6c4'), 0, 0.02, 0)
  add(new THREE.TorusGeometry(3.05, 0.17, 6, 90).rotateX(Math.PI / 2).scale(1, 0.12, 1), paint('#f3e6c4'), 0, 0.02, 0)

  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const side = new THREE.Shape([new THREE.Vector2(-0.58, 0), new THREE.Vector2(0.58, 0), new THREE.Vector2(0, 0.62)])
  const gable = new THREE.ExtrudeGeometry(side, { depth: 1.14, bevelEnabled: false }).translate(0, 0, -0.57)
  const cone = new THREE.ConeGeometry(0.78, 0.9, 4).rotateY(Math.PI / 4).translate(0, 0.45, 0)
  const dome = new THREE.SphereGeometry(0.52, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)
  const TOPS = [gable, cone, gable, dome]
  const grey = new THREE.Color('#c9d3cd')
  const greyRoof = new THREE.Color('#a9b6af')
  const dark = new THREE.Color('#7d8b84')
  const lit = new THREE.Color('#ffe9a0')

  const houses: House[] = []
  /** A ring of houses facing out. */
  function ring(radius: number, n: number, from: number) {
    for (let i = 0; i < n; i++) {
      const k = houses.length
      const a = from + (i / n) * Math.PI * 2
      const g = new THREE.Group()
      g.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius)
      g.rotation.y = Math.PI / 2 - a
      const tall = 0.7 + rnd(k) * 1.15
      const wide = 0.82 + rnd(k, 2) * 0.24
      const [wall, roof, glass, door] = [paint(grey), paint(greyRoof), paint(dark), paint(greyRoof)]
      glass.emissive.set('#ffcf5a')
      glass.emissiveIntensity = 0
      add(box, wall, 0, 0, 0, g).scale.set(wide, tall, wide)
      add(TOPS[k % 4], roof, 0, tall, 0, g).scale.set(wide, 1, wide)
      for (const x of [-0.22, 0.22])
        for (let y = tall > 1.2 ? 0.45 : 0.42; y < tall - 0.15; y += 0.44) add(box, glass, x * wide, y, wide / 2, g).scale.set(0.17, 0.2, 0.05)
      add(box, door, 0, 0, wide / 2, g).scale.set(0.2, 0.32, 0.07)
      world.add(g)
      houses.push({
        g, wall, roof, glass, door,
        wallTo: new THREE.Color(WALLS[k % 7]), roofTo: new THREE.Color(ROOFS[(k * 3 + 1) % 7]),
        shown: 0, done: false, y: 0, vy: 0,
      })
    }
  }
  ring(1.95, 6, 0.3)
  ring(4.35, 12, 0.1)

  const leaves = [paint('#4fae78'), paint('#2f8f66')]
  const ball = new THREE.IcosahedronGeometry(0.32, 2)
  for (let i = 0; i < 22; i++) {
    const a = i * 2.399
    const r = i % 3 ? 5.5 : 3.47
    const s = 0.6 + rnd(i, 9) * 0.6
    add(ball, leaves[(i + 1) % 2], Math.cos(a) * r, 0.24 * s, Math.sin(a) * r).scale.set(s, s * 1.25, s)
  }

  const count = () => onCount(houses.filter((h) => h.done).length, houses.length)
  /** It jumps, and comes down better. One that's done just hops. */
  function improve(h: House) {
    h.vy = h.done ? 1.6 : 3.4
    if (h.done) return
    h.done = true
    count()
  }
  count()

  const ray = new THREE.Raycaster()
  const mouse = new THREE.Vector2()
  let leanX = 0
  let leanY = 0
  let over: House | null = null
  let next = 1.2
  let width = 0
  let height = 0

  return {
    canvas,
    /** Pointer over the page, -1..1 each way. */
    point(x: number, y: number) {
      mouse.set(x, y)
      ray.setFromCamera(new THREE.Vector2(x, -y), camera)
      const hit = ray.intersectObjects(houses.map((h) => h.g), true)[0]
      const h = houses.find((one) => one.g === hit?.object.parent) ?? null
      if (h && h !== over) improve(h)
      over = h
    },
    draw(w: number, h: number, dt: number, t: number) {
      if (!w || !h) return
      if (w !== width || h !== height) {
        width = w
        height = h
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
      world.rotation.y = t * 0.1
      if (t > next) {
        next = t + 0.75
        const grey = houses.filter((one) => !one.done)
        if (grey.length) improve(grey[Math.floor(rnd(t) * grey.length)])
      }
      leanX += (mouse.x - leanX) * (1 - Math.exp(-dt * 4))
      leanY += (mouse.y - leanY) * (1 - Math.exp(-dt * 4))
      const back = 31 / Math.min(1, Math.max(0.62, camera.aspect * 1.06))
      camera.position.set(Math.sin(leanX * 0.25) * back * 0.86, back * (0.52 + leanY * 0.05), Math.cos(leanX * 0.25) * back * 0.86)
      camera.lookAt(0, 0.1, 0)
      for (const one of houses) {
        one.shown += ((one.done ? 1 : 0) - one.shown) * (1 - Math.exp(-dt * 6))
        one.vy -= 13 * dt
        one.y += one.vy * dt
        if (one.y < 0) {
          one.y = 0
          one.vy *= -0.32
          if (Math.abs(one.vy) < 0.3) one.vy = 0
        }
        one.g.position.y = one.y
        const stretch = Math.max(-0.16, Math.min(0.16, one.vy * 0.045))
        one.g.scale.set(1 - stretch * 0.6, 1 + stretch, 1 - stretch * 0.6)
        one.wall.color.lerpColors(grey, one.wallTo, one.shown)
        one.roof.color.lerpColors(greyRoof, one.roofTo, one.shown)
        one.door.color.lerpColors(greyRoof, one.roofTo, one.shown)
        one.glass.color.lerpColors(dark, lit, one.shown)
        one.glass.emissiveIntensity = one.shown * 0.55
      }
      renderer.render(scene, camera)
    },
    dispose() {
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
