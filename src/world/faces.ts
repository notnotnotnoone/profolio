/** The four living textures as render targets: painted on the GPU, never copied through a canvas. */
import * as THREE from 'three'
import { FLAGSHIPS } from '../data/projects'
import patterns from '../gl/shaders/patterns.glsl?raw'
import { groundFirst, paletteUniform } from '../gl/uniforms'
import faceFrag from './shaders/face.frag.glsl?raw'
import quadVert from './shaders/flood.vert.glsl?raw'

export class Faces {
  private targets: THREE.WebGLRenderTarget[] = []
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private scene = new THREE.Scene()
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private palettes = FLAGSHIPS.map((p) => {
    const pal = paletteUniform(groundFirst(p.palette))
    return Array.from({ length: 5 }, (_, k) => new THREE.Vector3(pal[k * 3], pal[k * 3 + 1], pal[k * 3 + 2]))
  })

  constructor(private renderer: THREE.WebGLRenderer) {
    this.quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: quadVert,
        fragmentShader: faceFrag.replace('//#include <patterns>', patterns),
        depthTest: false,
        depthWrite: false,
        uniforms: {
          u_kind: { value: 0 },
          u_pal: { value: this.palettes[0] },
          u_size: { value: new THREE.Vector2(1, 1) },
          u_time: { value: 0 },
          u_dpr: { value: 1 },
          u_vivid: { value: 1 },
        },
      }),
    )
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  /** (Re)creates one face at w x h px and returns its texture. */
  make(kind: number, w: number, h: number): THREE.Texture {
    this.targets[kind]?.dispose()
    const t = new THREE.WebGLRenderTarget(w, h, {
      colorSpace: THREE.SRGBColorSpace,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      anisotropy: 4,
    })
    this.targets[kind] = t
    return t.texture
  }

  paint(kind: number, time: number, dpr: number): void {
    const t = this.targets[kind]
    if (!t) return
    const u = this.quad.material.uniforms
    u.u_kind.value = kind
    u.u_pal.value = this.palettes[kind]
    u.u_size.value.set(t.width / dpr, t.height / dpr)
    u.u_dpr.value = dpr
    u.u_time.value = time
    this.renderer.setRenderTarget(t)
    this.renderer.render(this.scene, this.camera)
    this.renderer.setRenderTarget(null)
  }

  dispose(): void {
    for (const t of this.targets) t?.dispose()
    this.quad.geometry.dispose()
    this.quad.material.dispose()
  }
}
