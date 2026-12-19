import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import sessionRaw from './session.json'
import { LynxhorizonDemo } from './LynxhorizonDemo'
import { DONE_HOLD_MS, STEP_MS, UI_TICK_MS, type Session } from './logic'
import { STAT_ROTATE_MS, TECH_STATS } from './benchmarks'

const session = sessionRaw as unknown as Session

const clock = () => screen.getByLabelText('Estimated time remaining')
const modeButton = (name: RegExp) => screen.getByRole('button', { name })
const step = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('LynxhorizonDemo', () => {
  it('opens on lite / measured speed with the first recorded tick', () => {
    const { container } = render(<LynxhorizonDemo />)
    expect(clock()).toHaveTextContent('0:56')
    expect(screen.getByText('band 27–134s')).toBeInTheDocument()
    expect(screen.getByText('scouting prompt, no tool calls yet')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'How much longer?' })).toBeInTheDocument()
    expect(modeButton(/^lite/)).toHaveAttribute('aria-pressed', 'true')
    expect(modeButton(/^flash/)).toHaveAttribute('aria-pressed', 'false')
    expect(modeButton(/^pro/)).toHaveAttribute('aria-pressed', 'false')
    expect(modeButton(/^measured$/)).toHaveAttribute('aria-pressed', 'true')
    expect(modeButton(/^fast-tier$/)).toHaveAttribute('aria-pressed', 'false')

    const stats = container.querySelector('.lx-stats') as HTMLElement
    expect(within(stats).getByText('2,865')).toBeInTheDocument()
    expect(within(stats).getByText('6')).toBeInTheDocument()
    expect(within(stats).getByText('$0.0287')).toBeInTheDocument()
    expect(within(stats).getByText('70.0')).toBeInTheDocument()
    expect(within(stats).getByText('2.50')).toBeInTheDocument()
    expect(screen.getByText(/5,104 held-out ticks/)).toHaveTextContent('the bigger RWKV models didn’t beat lite')
    expect(screen.getByRole('link', { name: /Technical report/ })).toHaveAttribute(
      'href',
      'https://github.com/notnotnotnoone/agent-eta/blob/main/docs/whitepaper.md',
    )
  })

  it('ticks the countdown down every second', () => {
    render(<LynxhorizonDemo />)
    step(750)
    expect(clock()).toHaveTextContent('0:56')
    step(UI_TICK_MS)
    expect(clock()).toHaveTextContent('0:55')
    step(2000)
    expect(clock()).toHaveTextContent('0:53')
  })

  it('snaps to the next decision when its window ends', () => {
    render(<LynxhorizonDemo />)
    step(STEP_MS - UI_TICK_MS)
    expect(clock()).toHaveTextContent('0:53')
    expect(screen.getByText('decision 1/6')).toBeInTheDocument()

    // the next clock tick reaches 4.0s of elapsed time, then 4.25s triggers the rollover
    step(UI_TICK_MS)
    expect(clock()).toHaveTextContent('0:52')
    step(UI_TICK_MS)
    expect(clock()).toHaveTextContent('1:02')
    expect(screen.getByText("working on grep -i token /home/user1/Blindbot/.env | sed 's/=")).toBeInTheDocument()
    expect(screen.getByText('decision 2/6')).toBeInTheDocument()
    expect(screen.getByText('working')).toBeInTheDocument()
  })

  it('switches model mode and re-seeds the current decision countdown', () => {
    const { container } = render(<LynxhorizonDemo />)
    step(2000)
    expect(clock()).toHaveTextContent('0:54')

    fireEvent.click(modeButton(/^flash/))
    expect(modeButton(/^flash/)).toHaveAttribute('aria-pressed', 'true')
    expect(clock()).toHaveTextContent('0:24')
    expect(screen.getByText('band 12–45s')).toBeInTheDocument()
    const stats = container.querySelector('.lx-stats') as HTMLElement
    expect(within(stats).getByText('1,000')).toBeInTheDocument()
    expect(within(stats).getByText('4')).toBeInTheDocument()
    expect(within(stats).getByText('$0.0100')).toBeInTheDocument()

    fireEvent.click(modeButton(/^pro/))
    expect(clock()).toHaveTextContent('3:30')
    expect(screen.getByText('band 105–388s')).toBeInTheDocument()
    expect(within(stats).getByText('10,500')).toBeInTheDocument()
    expect(within(stats).getByText('24')).toBeInTheDocument()
  })

  it('fast-tier multiplies tok/s and shortens the ETA and band', () => {
    const { container } = render(<LynxhorizonDemo />)
    fireEvent.click(modeButton(/^fast-tier$/))
    expect(modeButton(/^fast-tier$/)).toHaveAttribute('aria-pressed', 'true')
    expect(clock()).toHaveTextContent('0:37')
    expect(screen.getByText('band 18–89s')).toBeInTheDocument()
    const stats = container.querySelector('.lx-stats') as HTMLElement
    expect(within(stats).getByText('133.0')).toBeInTheDocument()
    expect(screen.getByText(/eta math · fast-tier tok\/s × 1\.9/)).toBeInTheDocument()
    expect(screen.getByLabelText('ETA calculation')).toHaveTextContent('2,865 tokens ÷ 133.0 tok/s + 6 steps × 2.50 s = 37 s')

    // switching back restores the measured conversion and restarts the countdown
    fireEvent.click(modeButton(/^measured$/))
    expect(clock()).toHaveTextContent('0:56')
    expect(screen.getByText('eta math · measured live speed')).toBeInTheDocument()
    expect(screen.getByLabelText('ETA calculation')).toHaveTextContent('2,865 tokens ÷ 70.0 tok/s + 6 steps × 2.50 s = 56 s')
  })

  it('loops through every decision into the done state and starts over', () => {
    render(<LynxhorizonDemo />)
    // six decisions, each rolling over on the 17th 250ms clock tick
    const perDecision = Math.ceil(STEP_MS / UI_TICK_MS) * UI_TICK_MS
    for (let i = 0; i < session.lines.length; i++) step(perDecision)
    expect(screen.getByRole('heading', { name: 'Turn complete.' })).toBeInTheDocument()
    expect(clock()).toHaveTextContent('0:00')
    expect(screen.getByText('turn complete')).toBeInTheDocument()
    expect(screen.getByText('session complete')).toBeInTheDocument()
    expect(screen.getByText('done')).toBeInTheDocument()
    expect(screen.getByText('No work remaining — the countdown stops at zero.')).toBeInTheDocument()
    expect(modeButton(/^fast-tier$/)).toBeDisabled()

    // done rests, then loops back to tick 0
    step(Math.ceil(DONE_HOLD_MS / UI_TICK_MS) * UI_TICK_MS)
    expect(clock()).toHaveTextContent('0:56')
    expect(screen.getByRole('heading', { name: 'How much longer?' })).toBeInTheDocument()
    expect(screen.getByText('decision 1/6')).toBeInTheDocument()
    expect(modeButton(/^fast-tier$/)).not.toBeDisabled()
  })

  it('switching mode on the done tick restarts from the first decision', () => {
    render(<LynxhorizonDemo />)
    for (let i = 0; i < session.lines.length; i++) step(4250)
    expect(screen.getByText('session complete')).toBeInTheDocument()
    fireEvent.click(modeButton(/^flash/))
    expect(clock()).toHaveTextContent('0:24')
    expect(screen.getByText('decision 1/6')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'How much longer?' })).toBeInTheDocument()
  })
})

describe('LynxhorizonDemo benchmarks view', () => {
  const openBenchmarks = () => {
    render(<LynxhorizonDemo />)
    fireEvent.click(screen.getByRole('tab', { name: /benchmarks/i }))
  }
  const chartTab = (name: RegExp) => screen.getByRole('tab', { name })
  const title = () => screen.getByRole('heading', { level: 3 })

  it('switches from the live estimate to the benchmark gallery', () => {
    render(<LynxhorizonDemo />)
    expect(screen.getByRole('tab', { name: /live eta/i })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('tab', { name: /benchmarks/i }))

    expect(screen.getByRole('tab', { name: /benchmarks/i })).toHaveAttribute('aria-selected', 'true')
    expect(title()).toHaveTextContent('The bigger model lost.')
    expect(screen.getAllByRole('tab').filter((t) => t.className.includes('lx-fig-tab'))).toHaveLength(5)
    expect(chartTab(/held-out/i)).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('4,027.7')).toBeInTheDocument()
    expect(screen.getByText('4,512.7')).toBeInTheDocument()
    expect(screen.getByText('1,231.6')).toBeInTheDocument()
    // the live controls are gone while benchmarks are up, but the report link stays
    expect(screen.queryByLabelText('Estimated time remaining')).toBeNull()
    expect(screen.getByRole('link', { name: /Technical report/ })).toBeInTheDocument()
  })

  it('cycles all five benchmark charts with the arrows and wraps around', () => {
    openBenchmarks()
    const next = screen.getByRole('button', { name: 'Next chart' })
    const prev = screen.getByRole('button', { name: 'Previous chart' })
    const count = () => screen.getByText(/^0\d\/05$/)
    const order = [
      ['01/05', 'The bigger model lost.'],
      ['02/05', 'Accuracy per FLOP.'],
      ['03/05', 'Early turns hurt most.'],
      ['04/05', 'Sharp median, long tail.'],
      ['05/05', 'Loss: 3.22 → 0.14.'],
    ] as const

    expect(count()).toHaveTextContent('01/05')
    for (const [n, heading] of order.slice(1)) {
      fireEvent.click(next)
      expect(count()).toHaveTextContent(n)
      expect(title()).toHaveTextContent(heading)
    }
    fireEvent.click(next)
    expect(count()).toHaveTextContent('01/05')
    expect(title()).toHaveTextContent(order[0][1])

    fireEvent.click(prev)
    expect(count()).toHaveTextContent('05/05')
    expect(title()).toHaveTextContent(order[4][1])
  })

  it('jumps to a chart with its tab and supports arrow keys on the tab strip', () => {
    openBenchmarks()
    fireEvent.click(chartTab(/by turn stage/i))
    expect(chartTab(/by turn stage/i)).toHaveAttribute('aria-selected', 'true')
    expect(title()).toHaveTextContent('Early turns hurt most.')
    expect(screen.getByRole('img', { name: /Grouped bars of mean absolute token error/ })).toBeInTheDocument()

    fireEvent.keyDown(chartTab(/by turn stage/i), { key: 'ArrowRight' })
    expect(chartTab(/error tail/i)).toHaveAttribute('aria-selected', 'true')
    expect(title()).toHaveTextContent('Sharp median, long tail.')
    expect(screen.getByRole('img', { name: /CDF of lynxhorizon-1 lite/ })).toBeInTheDocument()

    fireEvent.keyDown(chartTab(/error tail/i), { key: 'ArrowLeft' })
    expect(title()).toHaveTextContent('Early turns hurt most.')

    fireEvent.keyDown(chartTab(/by turn stage/i), { key: 'End' })
    expect(title()).toHaveTextContent('Loss: 3.22 → 0.14.')
    fireEvent.keyDown(chartTab(/training loss/i), { key: 'Home' })
    expect(title()).toHaveTextContent('The bigger model lost.')
  })

  it('shows a fun stat that rotates on a timer and on demand', () => {
    openBenchmarks()
    const ticker = screen.getByRole('complementary', { name: 'Fun technical stats' })
    expect(within(ticker).getByText('compute gap')).toBeInTheDocument()
    expect(ticker).toHaveTextContent(TECH_STATS[0].text)
    expect(ticker).toHaveTextContent(`fun stat 01/${TECH_STATS.length}`)

    step(STAT_ROTATE_MS)
    expect(within(ticker).getByText('latency')).toBeInTheDocument()
    expect(ticker).toHaveTextContent(TECH_STATS[1].text)

    const nextStat = within(ticker).getByRole('button', { name: /next/i })
    fireEvent.click(nextStat)
    expect(within(ticker).getByText('download size')).toBeInTheDocument()
    expect(ticker).toHaveTextContent(TECH_STATS[2].text)

    // walking through the rest reaches the last stat, then wraps back to the first
    for (let i = 3; i < TECH_STATS.length; i++) fireEvent.click(nextStat)
    expect(within(ticker).getByText(TECH_STATS[TECH_STATS.length - 1].label)).toBeInTheDocument()
    fireEvent.click(nextStat)
    expect(within(ticker).getByText(TECH_STATS[0].label)).toBeInTheDocument()
    expect(ticker).toHaveTextContent(`fun stat 01/${TECH_STATS.length}`)
  })

  it('keeps benchmark keyboard handling from leaking to the deck and returns to the live view', () => {
    openBenchmarks()
    const liveTab = screen.getByRole('tab', { name: /live eta/i })
    const benchTab = screen.getByRole('tab', { name: /benchmarks/i })
    fireEvent.keyDown(benchTab, { key: 'ArrowLeft' })
    expect(liveTab).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Estimated time remaining')).toHaveTextContent('0:56')
    expect(screen.getByText('decision 1/6')).toBeInTheDocument()
  })
})
