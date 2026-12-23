/** Canvas-drawn artwork for the 3D scenes: sheet labels, wallpaper names, and the project logos. */
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import type { Project, ProjectId } from '../data/projects'
import { LOGOS } from '../logos'
import { WORLDS, type World } from './worlds'

const sized = (font: string, px: number) => font.replace(/\d+px/, `${px}px`)

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, ctx: c.getContext('2d')! }
}

function texture(c: HTMLCanvasElement, aniso: number): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c)
  t.flipY = false
  t.anisotropy = aniso
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > max) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

/** Red channel: the text. Green channel: a soft halo of it, used to quieten the texture behind. */
function printed(ctx: CanvasRenderingContext2D, draw: (ctx: CanvasRenderingContext2D) => void): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = '#0f0'
  ctx.shadowColor = '#0f0'
  ctx.shadowBlur = 60
  draw(ctx)
  draw(ctx)
  ctx.shadowBlur = 0
  ctx.fillStyle = '#f00'
  draw(ctx)
}

const W = 1600

/** The outer face: what the project does, big enough to read as it goes past. */
export function hookTexture(world: World, aspect: number, aniso: number): THREE.CanvasTexture {
  const H = Math.round(W / aspect)
  const { c, ctx } = canvas(W, H)
  const pad = W * 0.055
  let px = 150
  let lines: string[] = []
  for (; px > 40; px -= 4) {
    ctx.font = sized(world.hookFont, px)
    lines = wrap(ctx, world.hook, W - pad * 2)
    if (lines.length * px * 1.06 < H * 0.66 && lines.every((l) => ctx.measureText(l).width <= W - pad * 2)) break
  }
  printed(ctx, (g) => {
    g.textBaseline = 'alphabetic'
    g.font = sized(world.hookFont, px)
    lines.forEach((l, i) => g.fillText(l, pad, H - pad - (lines.length - 1 - i) * px * 1.06))
    g.font = sized(world.font, 64)
    g.fillText(world.name, pad, pad + 46)
  })
  return texture(c, aniso)
}

/** The inner face: just the name, as large as the sheet allows. */
export function nameTexture(world: World, aspect: number, aniso: number): THREE.CanvasTexture {
  const H = Math.round(W / aspect)
  const { c, ctx } = canvas(W, H)
  ctx.font = sized(world.font, 100)
  const px = Math.min((W * 0.88) / ctx.measureText(world.name).width, (H * 0.8) / 100) * 100
  printed(ctx, (g) => {
    g.font = sized(world.font, px)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(world.name, W / 2, H / 2)
  })
  return texture(c, aniso)
}

/** The four names as repeating wallpaper rows, stacked in one texture. */
export function wallpaper(aniso: number): { map: THREE.CanvasTexture; aspects: [number, number, number, number] } {
  const rowH = 256
  const { c, ctx } = canvas(2048, rowH * 4)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'alphabetic'
  const aspects = WORLDS.map((w, i) => {
    ctx.font = sized(w.font, 250)
    const gap = 70
    const width = ctx.measureText(w.name).width + gap
    // Each name is stretched to fill its whole row; the shader undoes the stretch.
    ctx.save()
    ctx.translate(0, rowH * i)
    ctx.beginPath()
    ctx.rect(0, 0, c.width, rowH)
    ctx.clip()
    ctx.scale(c.width / width, 1)
    ctx.fillText(w.name, gap / 2, 208)
    ctx.restore()
    return width / rowH
  }) as [number, number, number, number]
  const map = texture(c, aniso)
  map.wrapS = THREE.RepeatWrapping
  return { map, aspects }
}

/** Renders a project's SVG logo to a texture on its own ground. */
export async function logoTexture(project: Project, ground: string, aniso: number, size = 256): Promise<THREE.CanvasTexture> {
  const host = document.createElement('div')
  const root = createRoot(host)
  flushSync(() => root.render(createElement(LOGOS[project.id as ProjectId], { size })))
  const svg = host.querySelector('svg')
  const { c, ctx } = canvas(size, size)
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, size, size)
  if (svg) {
    const img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
    try {
      await img.decode()
      const inset = size * 0.13
      ctx.drawImage(img, inset, inset, size - inset * 2, size - inset * 2)
    } catch {
      /* a logo that won't decode leaves a plain coloured tile */
    }
  }
  root.unmount()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = aniso
  return t
}
