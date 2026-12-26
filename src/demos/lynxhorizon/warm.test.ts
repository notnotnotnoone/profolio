import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, type Renderer } from './renderer'
import { giveBack, resetWarmUp, takePicture, warmPicture } from './warm'

vi.mock('./renderer', () => ({ createRenderer: vi.fn() }))

const made: Array<Renderer & { draw: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> }> = []
const fake = () => {
  const r = { ready: vi.fn(() => false), resize: vi.fn(), draw: vi.fn(), samples: () => 0, dispose: vi.fn() }
  made.push(r)
  return r
}

beforeEach(() => {
  vi.stubGlobal('WebGL2RenderingContext', class {})
  vi.mocked(createRenderer).mockImplementation(fake)
  made.length = 0
})
afterEach(() => {
  resetWarmUp()
  vi.mocked(createRenderer).mockReset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('warmPicture', () => {
  it('compiles at once, only once, and draws nothing', () => {
    warmPicture()
    warmPicture()
    expect(made).toHaveLength(1)
    expect(createRenderer).toHaveBeenCalledWith(expect.anything(), true)
    expect(made[0].draw).not.toHaveBeenCalled()
  })

  it('waits for a hidden tab to be looked at', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    warmPicture()
    expect(made).toHaveLength(0)
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(made).toHaveLength(1)
  })

  it('hands a compile in progress to the panel and does not start another', () => {
    warmPicture()
    expect(takePicture().renderer).toBe(made[0])
    expect(made).toHaveLength(1)
  })

  it('does not warm once a panel has its picture', () => {
    takePicture()
    warmPicture()
    expect(made).toHaveLength(1)
  })

  it('keeps what an early close gives back, and only one', () => {
    const first = takePicture()
    const second = takePicture()
    giveBack(first)
    giveBack(second)
    expect(made[0].dispose).not.toHaveBeenCalled()
    expect(made[1].dispose).toHaveBeenCalled()
    expect(takePicture().canvas).toBe(first.canvas)
  })

  it('drops a spare whose context is lost', () => {
    warmPicture()
    vi.mocked(createRenderer).mock.calls[0][0].dispatchEvent(new Event('webglcontextlost'))
    expect(made[0].dispose).toHaveBeenCalled()
    expect(takePicture().renderer).toBe(made[1])
  })

  it('can be cancelled while the tab is still hidden', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    warmPicture()()
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(made).toHaveLength(0)
  })

  it.each([
    ['a data saver', () => vi.stubGlobal('navigator', { connection: { saveData: true } })],
    ['a phone or touch screen', () => vi.stubGlobal('matchMedia', () => ({ matches: true }))],
  ])('leaves %s alone', (_, arrange) => {
    arrange()
    warmPicture()
    expect(made).toHaveLength(0)
  })

  it('gives up quietly when it cannot compile in the background', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(createRenderer).mockImplementation(() => {
      throw new Error('no parallel shader compile')
    })
    warmPicture()
    expect(createRenderer).toHaveBeenCalledTimes(1)
  })
})
