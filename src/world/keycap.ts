/** A project's logo as a chunky, glossy keycap. Used as the ring's satellites and in the finale's pile. */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Project } from '../data/projects'
import { groundFirst } from '../gl/uniforms'
import { logoTexture } from './art'

export const KEYCAP_DEPTH = 0.42

/** One shared 1 x 1 x KEYCAP_DEPTH cap; its faces carry 0..1 UVs, so the logo prints front and back. */
export const keycapGeometry = () => new RoundedBoxGeometry(1, 1, KEYCAP_DEPTH, 4, 0.13)

/** The first ink that stands clear of the cap's own ground: the coloured sides. */
const accentOf = (p: Project) => groundFirst(p.palette)[1]

export async function keycap(project: Project, geometry: THREE.BufferGeometry, aniso: number): Promise<THREE.Mesh> {
  const ground = groundFirst(project.palette)[0]
  // A sharper coat turns a flat face into a mirror, and one studio lamp then whites out the logo.
  const finish = { roughness: 0.42, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.42, envMapIntensity: 0.75 }
  const face = new THREE.MeshPhysicalMaterial({ ...finish, map: await logoTexture(project, ground, aniso) })
  const edge = new THREE.MeshPhysicalMaterial({ ...finish, color: accentOf(project) })
  const mesh = new THREE.Mesh(geometry, [edge, edge, edge, edge, face, face])
  mesh.name = project.id
  return mesh
}

/**
 * Antialiases a cap without multisampling: its outline always falls on a rounded edge, where the
 * surface turns away from the viewer, so fading that last pixel is enough.
 */
export function smoothOutline(cap: THREE.Mesh): void {
  for (const m of new Set([cap.material].flat())) {
    m.transparent = true
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        float turned = dot(normalize(vNormal), normalize(vViewPosition));
        gl_FragColor.a = clamp(turned / max(fwidth(turned), 1e-5), 0.0, 1.0);`,
      )
    }
    m.customProgramCacheKey = () => 'smooth-outline'
  }
}

export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.03).texture
  room.dispose()
  pmrem.dispose()
  return env
}

export function disposeDeep(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    for (const mat of [m.material].flat()) {
      if (!mat) continue
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose()
      if (mat instanceof THREE.ShaderMaterial)
        for (const u of Object.values(mat.uniforms)) if (u.value instanceof THREE.Texture) u.value.dispose()
      mat.dispose()
    }
  })
}
