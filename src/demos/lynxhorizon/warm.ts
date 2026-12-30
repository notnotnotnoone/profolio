/**
 * The clay shader takes seconds to compile, so one renderer is built as the page loads and handed to
 * the panel. A program belongs to its context, so the context and canvas travel with it.
 */
import { isPhone } from '../../deck/usePhone'
import { createRenderer, type Renderer } from './renderer'

export type Picture = { canvas: HTMLCanvasElement; renderer: Renderer }

/** The one renderer no panel is using. */
let spare: (Picture & { drop: () => void }) | null = null
/** A renderer has been wanted already, or warming failed: nothing more to warm. */
let spent = false

function make(background: boolean): Picture {
  const canvas = document.createElement('canvas')
  return { canvas, renderer: createRenderer(canvas, background) }
}

function keep(picture: Picture) {
  const drop = () => {
    if (spare?.canvas !== picture.canvas) return
    spare = null
    picture.canvas.removeEventListener('webglcontextlost', drop)
    picture.renderer.dispose()
  }
  picture.canvas.addEventListener('webglcontextlost', drop)
  spare = { ...picture, drop }
}

/** The spare renderer, compiled or still compiling, else a new one. Throws without WebGL2. */
export function takePicture(): Picture {
  spent = true
  const had = spare
  if (!had) return make(false)
  spare = null
  had.canvas.removeEventListener('webglcontextlost', had.drop)
  return { canvas: had.canvas, renderer: had.renderer }
}

/** For a panel closed before it showed anything: the next one carries on with the same compile. */
export function giveBack(picture: Picture): void {
  picture.canvas.remove()
  if (spare) picture.renderer.dispose()
  else keep(picture)
}

/** Phones and data savers only pay for the picture if they ask to see it. */
export function spared(): boolean {
  const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  return !!saveData || isPhone() || !!window.matchMedia?.('(pointer: coarse)').matches
}

/**
 * Starts the compile now, or when the tab is first looked at. Called as the page loads: the seconds the
 * opening takes are the compile's head start, and making the context costs nothing anyone can see.
 * Returns a cancel.
 */
export function warmPicture(): () => void {
  if (spent || typeof WebGL2RenderingContext === 'undefined' || spared()) return () => {}
  const stop = () => document.removeEventListener('visibilitychange', start)
  const start = () => {
    if (document.hidden) return
    stop()
    if (spent) return
    spent = true
    try {
      keep(make(true))
    } catch (err) {
      console.warn('[lynxhorizon] warm-up off:', err)
    }
  }
  document.addEventListener('visibilitychange', start)
  start()
  return stop
}

/** Forgets everything, between tests. */
export function resetWarmUp(): void {
  spare?.drop()
  spent = false
}
