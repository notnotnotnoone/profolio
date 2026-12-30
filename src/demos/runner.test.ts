import { describe, expect, it, vi } from 'vitest'
import { createRunner, Gone } from './runner'

const settle = () => new Promise((done) => setTimeout(done))

describe('a story’s clock', () => {
  it('only moves when it is stepped', async () => {
    const r = createRunner()
    const seen: number[] = []
    const done = vi.fn()
    void r.tween(1, (t) => seen.push(t)).then(done)
    r.step(0.5)
    await settle()
    expect(seen).toEqual([0.5])
    expect(done).not.toHaveBeenCalled()
    r.step(0.6)
    await settle()
    expect(seen).toEqual([0.5, 1])
    expect(done).toHaveBeenCalled()
  })

  it('cancelling ends what was waiting, and an old button does nothing', async () => {
    const r = createRunner()
    const waiting = r.pause(1)
    const pressed = vi.fn()
    void r.press().then(pressed)
    r.cancel()
    await expect(waiting).rejects.toBeInstanceOf(Gone)
    r.answer('late')
    await settle()
    expect(pressed).not.toHaveBeenCalled()
  })

  it('a loop outlives a cancelled story until it is stopped', () => {
    const r = createRunner()
    const f = vi.fn()
    const stop = r.loop(f)
    r.cancel()
    r.step(0.1)
    stop()
    r.step(0.1)
    expect(f).toHaveBeenCalledTimes(1)
  })
})
