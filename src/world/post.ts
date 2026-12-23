/** Scene -> half-float target -> bloom at 1/4 and 1/8 -> grade. Small on purpose: it has to run on laptop graphics. */
import * as THREE from 'three'
import quadVert from './shaders/flood.vert.glsl?raw'
import bloomFrag from './shaders/bloom.frag.glsl?raw'
import gradeFrag from './shaders/grade.frag.glsl?raw'

const target = (depth = false) =>
  new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: depth,
  })

export type Grade = { fx: number; smear: number; hit: [number, number, number, number]; time: number }

export class Post {
  /** Not multisampled: that alone cost half the frame. Everything drawn here softens its own edges. */
  private scene = target(true)
  private a = [target(), target()]
  private b = [target(), target()]
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  private stage = new THREE.Scene()
  private bloom = new THREE.ShaderMaterial({
    vertexShader: quadVert,
    fragmentShader: bloomFrag,
    depthTest: false,
    depthWrite: false,
    uniforms: { u_src: { value: null }, u_step: { value: new THREE.Vector2() }, u_cut: { value: 0 } },
  })
  private grade = new THREE.ShaderMaterial({
    vertexShader: quadVert,
    fragmentShader: gradeFrag,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      u_src: { value: this.scene.texture },
      u_bloomA: { value: this.a[0].texture },
      u_bloomB: { value: this.b[0].texture },
      u_view: { value: new THREE.Vector2(1, 1) },
      u_time: { value: 0 },
      u_fx: { value: 1 },
      u_smear: { value: 0 },
      u_hit: { value: new THREE.Vector4() },
    },
  })

  constructor(private renderer: THREE.WebGLRenderer) {
    this.quad.frustumCulled = false
    this.stage.add(this.quad)
  }

  resize(): void {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.scene.setSize(s.x, s.y)
    for (const t of this.a) t.setSize(Math.max(1, s.x >> 2), Math.max(1, s.y >> 2))
    for (const t of this.b) t.setSize(Math.max(1, s.x >> 3), Math.max(1, s.y >> 3))
    this.grade.uniforms.u_view.value.set(s.x, s.y)
  }

  private pass(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = mat
    this.renderer.setRenderTarget(to)
    this.renderer.render(this.stage, this.cam)
  }

  private blur(src: THREE.WebGLRenderTarget, pair: THREE.WebGLRenderTarget[], cut: boolean): void {
    const u = this.bloom.uniforms
    u.u_cut.value = cut ? 1 : 0
    u.u_src.value = src.texture
    u.u_step.value.set(1 / pair[0].width, 0)
    this.pass(this.bloom, pair[1])
    u.u_cut.value = 0
    u.u_src.value = pair[1].texture
    u.u_step.value.set(0, 1 / pair[0].height)
    this.pass(this.bloom, pair[0])
  }

  render(scene: THREE.Scene, camera: THREE.Camera, g: Grade): void {
    this.renderer.setRenderTarget(this.scene)
    this.renderer.clear()
    this.renderer.render(scene, camera)
    if (g.fx > 0.001) {
      this.blur(this.scene, this.a, true)
      this.blur(this.a[0], this.b, false)
    }
    const u = this.grade.uniforms
    u.u_fx.value = g.fx
    u.u_smear.value = g.smear
    u.u_hit.value.set(...g.hit)
    u.u_time.value = g.time % 100
    this.pass(this.grade, null)
  }

  dispose(): void {
    for (const t of [this.scene, ...this.a, ...this.b]) t.dispose()
    this.bloom.dispose()
    this.grade.dispose()
    this.quad.geometry.dispose()
  }
}
