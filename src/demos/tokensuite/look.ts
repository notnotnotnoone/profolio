/** How the picture is taken: wet ground that mirrors the scene, glow on anything bright, then the grade. */
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { mix } from './story'
import quadVert from './shaders/quad.vert.glsl?raw'
import gradeFrag from './shaders/grade.frag.glsl?raw'

/** Small things the wet ground doesn't need to show. */
export const MINOR = 2

const FOV = 26
/** The scene is composed for a panel about this wide for its height; narrower ones see more sky and ground. */
const ASPECT = 1.03
/** The ground's mirror image is redrawn every this many frames. */
const MIRROR_EVERY = 3
const SHADOW_EVERY = 3
/** Slower than this for two readings in a row and the picture gives something up. */
const SLOW_MS = 27

const SOFTWARE = /swiftshader|software|llvmpipe|basic render/i

export type Look = ReturnType<typeof createLook>

/** A tiling noise the ground and the liquid share. Red, green and blue are three different patterns. */
function noiseTexture(): THREE.DataTexture {
  const N = 256
  const data = new Uint8Array(N * N * 4).fill(255)
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const ease = (t: number) => t * t * (3 - 2 * t)
  for (let channel = 0; channel < 3; channel++) {
    const sum = new Float32Array(N * N)
    let amp = 1
    let total = 0
    for (const f of [4, 8, 16, 32, 64]) {
      const grid = Array.from({ length: f * f }, random)
      const at = (i: number, j: number) => grid[(j % f) * f + (i % f)]
      for (let y = 0; y < N; y++) {
        const v = (y / N) * f
        const j = Math.floor(v)
        const b = ease(v - j)
        for (let x = 0; x < N; x++) {
          const u = (x / N) * f
          const i = Math.floor(u)
          const a = ease(u - i)
          sum[y * N + x] += amp * mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b)
        }
      }
      total += amp
      amp *= 0.55
    }
    for (let i = 0; i < N * N; i++) data[i * 4 + channel] = (sum[i] / total) * 255
  }
  const t = new THREE.DataTexture(data, N, N)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

/** A dim studio for the metal and glass to reflect. */
function surroundings(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene()
  const panel = (color: string, k: number, size: [number, number, number], at: [number, number, number]) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })
    const o = new THREE.Mesh(new THREE.BoxGeometry(...size), m)
    o.position.set(...at)
    room.add(o)
  }
  panel('#d9d8de', 0.62, [20, 12, 20], [0, 4, 0])
  panel('#ffffff', 7, [6, 0.1, 3], [0, 9, 3])
  panel('#ffffff', 5, [0.1, 5, 4], [-9, 4, 3])
  panel('#ffffff', 3, [0.1, 6, 2], [9, 4, -1])
  panel('#d6d3dc', 0.62, [20, 0.1, 20], [0, -1.9, 0])
  const gen = new THREE.PMREMGenerator(renderer)
  const texture = gen.fromScene(room, 0.03).texture
  gen.dispose()
  return texture
}

export function createLook(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  // The grade pass does the tone mapping, once, at the end.
  renderer.toneMapping = THREE.NoToneMapping
  const gl = renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const software = !!info && SOFTWARE.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#08080c')
  scene.fog = new THREE.Fog('#0b0b12', 24, 46)
  scene.environment = surroundings(renderer)
  scene.environmentIntensity = 0.13
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
  camera.layers.enable(MINOR)
  const noise = noiseTexture()

  const frame = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: software ? 0 : 4 })
  const composer = new EffectComposer(renderer, frame)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.34, 0.55, 0.85)
  const setBloom = bloom.setSize.bind(bloom)
  bloom.setSize = (w, h) => setBloom(Math.round(w / 2), Math.round(h / 2))
  composer.addPass(bloom)
  composer.addPass(
    new ShaderPass(
      new THREE.RawShaderMaterial({
        uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 1.12 } },
        vertexShader: quadVert,
        fragmentShader: gradeFrag,
      }),
    ),
  )

  // ---- the wet ground ----
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const below = new THREE.PerspectiveCamera()
  const toMirror = new THREE.Matrix4()
  const wetness = { value: software ? 0 : 1 }
  const concrete = new THREE.MeshStandardMaterial({ color: '#34333c', roughness: 0.8 })
  concrete.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tNoise: { value: noise }, tMirror: { value: mirror.texture }, toMirror: { value: toMirror }, wetness })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 toMirror;\nvarying vec4 vMirror;\nvarying vec3 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz;\nvMirror = toMirror * vec4(vGround, 1.0);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tNoise, tMirror;\nuniform float wetness;\nvarying vec4 vMirror;\nvarying vec3 vGround;\nfloat wet;')
      .replace(
        '#include <color_fragment>',
        `vec2 gp = vGround.xz;
        vec3 na = texture2D(tNoise, gp * 0.052 + 0.37).rgb;
        vec3 nb = texture2D(tNoise, gp * 0.31).rgb;
        wet = smoothstep(0.45, 0.57, na.r * 0.8 + nb.g * 0.2);
        vec2 gap = abs(fract(gp / 2.4 + vec2(0.5, 0.13)) - 0.5) * 2.4;
        vec2 px = fwidth(gp);
        float joint = 1.0 - smoothstep(0.012, 0.02 + max(px.x, px.y), min(gap.x, gap.y));
        diffuseColor.rgb *= (0.72 + 0.55 * nb.r) * mix(1.0, 0.42, wet) * (1.0 - 0.5 * joint * (1.0 - wet));`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.72 + 0.25 * nb.b, 0.38, wet);')
      .replace(
        '#include <emissivemap_fragment>',
        `vec2 jitter = (texture2D(tNoise, gp * 0.9).rg - 0.5) * mix(0.05, 0.007, wet);
        vec2 at = vMirror.xy / vMirror.w + jitter;
        float spread = mix(0.02, 0.004, wet);
        vec3 seen = vec3(0.0);
        for (int i = -2; i <= 2; i++) seen += min(texture2D(tMirror, at + vec2(jitter.y * 0.3, float(i) * spread), mix(3.2, 0.8, wet)).rgb, vec3(3.0));
        totalEmissiveRadiance += seen * 0.2 * mix(0.34, 1.15, wet) * wetness;`,
      )
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), concrete)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  // ---- size and speed ----
  let width = 0
  let height = 0
  let ratio = software ? 0.5 : Math.min(window.devicePixelRatio || 1, 1.5)
  let gaveUp = 0
  let count = 0

  function fit() {
    if (!width || !height) return
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    composer.setPixelRatio(ratio)
    composer.setSize(width, height)
    mirror.setSize(Math.round((width * ratio) / 2), Math.round((height * ratio) / 2))
    camera.aspect = width / height
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * Math.max(1, ASPECT / camera.aspect)))
    camera.updateProjectionMatrix()
    count = 0
  }

  let warm = 0
  let spent = 0
  let frames = 0
  let slow = 0
  /** A machine that can't keep up loses sharpness first, then the reflections. */
  function pace(dt: number) {
    warm += dt
    if (warm < 2.5 || gaveUp >= 3) return
    spent += dt
    if (++frames < 50) return
    slow = (spent / frames) * 1000 > SLOW_MS ? slow + 1 : 0
    spent = frames = 0
    if (slow < 2) return
    slow = 0
    gaveUp++
    if (gaveUp === 2) wetness.value = 0
    else ratio = Math.min(ratio, gaveUp === 1 ? 1.15 : 0.8)
    fit()
  }

  const ahead = new THREE.Vector3()
  function reflect() {
    camera.updateMatrixWorld()
    camera.getWorldDirection(ahead).add(camera.position)
    below.position.set(camera.position.x, -camera.position.y, camera.position.z)
    below.up.set(0, -1, 0)
    below.lookAt(ahead.x, -ahead.y, ahead.z)
    below.updateMatrixWorld()
    below.projectionMatrix.copy(camera.projectionMatrix)
    below.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    toMirror.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    toMirror.multiply(below.projectionMatrix).multiply(below.matrixWorldInverse)
    ground.visible = false
    renderer.setRenderTarget(mirror)
    renderer.clear()
    renderer.render(scene, below)
    renderer.setRenderTarget(null)
    ground.visible = true
  }

  return {
    scene,
    camera,
    noise,
    /** Compiles every shader without holding the page up. */
    async compile(): Promise<void> {
      renderer.setRenderTarget(frame)
      const done = renderer.compileAsync(scene, camera)
      renderer.setRenderTarget(null)
      await done
    },
    resize(w: number, h: number) {
      if (w === width && h === height) return
      width = w
      height = h
      fit()
    },
    draw(dt: number) {
      pace(dt)
      if (count % SHADOW_EVERY === 0) renderer.shadowMap.needsUpdate = true
      if (wetness.value > 0 && count % MIRROR_EVERY === 0) reflect()
      count++
      composer.render(dt)
    },
    /** Hands back most of its memory while no panel is showing it. */
    rest() {
      width = height = 0
      composer.setSize(2, 2)
      mirror.setSize(2, 2)
      renderer.setSize(2, 2, false)
    },
    dispose() {
      composer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
