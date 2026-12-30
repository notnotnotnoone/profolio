import { cleanup, render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { useStage, type Stage } from './useStage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('starts when a busy page reports several looks at once, by the newest', async () => {
  let report = (_: Array<{ intersectionRatio: number }>) => {}
  vi.stubGlobal('IntersectionObserver', class {
    constructor(tell: typeof report) { report = tell }
    observe() {}
    disconnect() {}
  })
  const make = vi.fn((): Stage => ({ frame() {}, dispose() {} }))
  function Box() {
    const ref = useRef<HTMLDivElement>(null)
    useStage(ref as never, make)
    return <div ref={ref} />
  }
  render(<Box />)
  report([{ intersectionRatio: 0.03 }, { intersectionRatio: 0.14 }])
  await vi.waitFor(() => expect(make).toHaveBeenCalledOnce())
})
