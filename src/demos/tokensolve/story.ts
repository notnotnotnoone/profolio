import type * as THREE from 'three'
import { createRunner, quietly } from '../runner'
import type { Stage } from '../useStage'
import { chances, LEFT, PROBLEMS, PROOF, REAL, runsOut, SHARES, type Problem, type Share, type Solved } from './problems'
import { BASE, createScene, ease, easeOut, FOOT, GAPS, laneX, nearest, TALL, V, type Rope } from './scene'

/** Picture seconds per real second. */
const PACE = 1.25
const WHITE = '#ffffff'
/** Lean's yes is white. The Referee's is its own color, so you can see the second one go over the first. */
const REFEREE = '#3a2bff'

const TOP = FOOT + 5 * TALL
/** Where every line comes up from. */
const ROOT = [V(3.1, -10), V(3.1, -4.6), V(2.95, -3.6)]
/** The two forks where a try leaves the line, the bend, and where it gets stuck under the wall. */
const FORK = V(1.8, -2.75)
const BEND = V(0.5, -2.2)
const STUCK = V(-0.45, -1.95)
const CLIMB = GAPS.map((x, r) => V(x, FOOT + (r + 0.5) * TALL, 0))
/** The finished line: up from below, through the wall, and out. */
const TRUNK = [...ROOT, FORK, BEND, STUCK, V(-1.2, -1.5), ...CLIMB, V(-1.05, TOP + 0.3), V(0.1, TOP + 0.75), V(1.7, TOP + 0.62), V(2.9, 2.75)]

const HTML = `<div class="tsv-pic"></div><div class="tsv-lanes"></div>
  <div class="tsv-head"><span class="tsv-n"></span><p class="tsv-w" aria-live="polite"></p></div><span class="tsv-eg"></span>
  <div class="tsv-low"><ul class="tsv-ideas"></ul><div class="tsv-meter" hidden><span></span><div><i></i></div></div></div>
  <div class="tsv-msg" hidden></div><div class="tsv-pr" hidden></div><div class="tsv-act" hidden></div>`

type IdeaState = 'now' | 'dead' | 'live'
type Button = [label: string, value: unknown, main?: true]

/** Builds the stage inside `stage` and starts telling the story. */
export function mountSolve(stage: HTMLElement): Stage {
  stage.innerHTML = HTML
  const $ = (name: string) => stage.querySelector<HTMLElement>(`.tsv-${name}`)!
  const numEl = $('n')
  const wordsEl = $('w')
  const lanesEl = $('lanes')
  const ideasEl = $('ideas')
  const actEl = $('act')
  const meter = $('meter')
  const msg = $('msg')
  const noteEl = $('eg')
  const prEl = $('pr')

  const scene = createScene(stage, $('pic'))
  const { tween, pause, press, answer, cancel, step } = createRunner(PACE)

  let share = 25
  let left = 1
  let spending = 0
  /** Something that runs every frame during one part of the story. */
  let always: ((dt: number) => void) | null = null
  /** The big number is counting by itself. */
  let counting = false

  /* ---------- words and buttons ---------- */
  function say(number: string, a: string, b = '') {
    if (numEl.textContent !== number) numEl.textContent = number
    const words = a + (b ? `<br>${b}` : '')
    if (wordsEl.innerHTML !== words) wordsEl.innerHTML = words
  }
  /** Adds an idea to the list, or updates it. The list keeps the last three. */
  function idea(name: string, state: IdeaState, why: string) {
    let li = [...ideasEl.children].find((x) => (x as HTMLElement).dataset.name === name) as HTMLElement | undefined
    if (!li) {
      li = document.createElement('li')
      li.dataset.name = name
      li.innerHTML = '<i></i><span><b></b><em></em></span>'
      li.querySelector('b')!.textContent = name
      ideasEl.append(li)
      while (ideasEl.children.length > 3) ideasEl.firstElementChild!.remove()
    }
    li.dataset.state = state
    li.querySelector('em')!.textContent = why
  }
  /** Whoever is using the keyboard shouldn't lose their place when the buttons change. */
  const keepFocus = () => {
    if (stage.contains(document.activeElement)) stage.focus({ preventScroll: true })
  }
  function ask(list: Button[]) {
    keepFocus()
    actEl.replaceChildren(
      ...list.map(([label, value, main]) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.textContent = label
        if (main) b.className = 'main'
        b.onclick = () => answer(value)
        return b
      }),
    )
    actEl.hidden = !list.length
    if (document.activeElement === stage) (actEl.querySelector<HTMLElement>('.main') ?? (actEl.firstElementChild as HTMLElement | null))?.focus({ preventScroll: true })
  }
  /** A big choice along the bottom. */
  function choice(cls: string, html: string, value: unknown, over: () => void, off: () => void) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = `tsv-pick ${cls}`
    b.innerHTML = html
    b.onpointerenter = b.onfocus = over
    b.onpointerleave = b.onblur = off
    b.onclick = () => answer(value)
    lanesEl.append(b)
  }
  /** Fades the choices out, then takes them away. */
  function closeLanes() {
    keepFocus()
    lanesEl.classList.add('done')
    pause(0.3).then(emptyLanes, () => {})
  }
  function emptyLanes() {
    lanesEl.replaceChildren()
    lanesEl.classList.remove('done')
  }
  /** How much of the budget is left (0..1), or null to put the meter away. */
  function budget(to: number | null) {
    spending++
    meter.hidden = to === null
    if (to !== null) showBudget(to)
  }
  function showBudget(to: number) {
    left = to
    meter.querySelector('i')!.style.transform = `scaleX(${left})`
    meter.querySelector('span')!.textContent = `${Math.round(left * share)}% of your plan left to use`
  }
  /** Uses the budget up slowly, unless something else sets it first. */
  function spend(to: number, seconds: number) {
    const start = left
    const me = ++spending
    void tween(seconds, (t) => {
      if (me === spending) showBudget(t < 1 ? start + (to - start) * t : to)
    })
  }

  /** Stops whatever is going on and clears the stage. */
  function clear() {
    cancel()
    scene.clearRopes()
    ideasEl.replaceChildren()
    ask([])
    budget(null)
    emptyLanes()
    msg.hidden = prEl.hidden = true
    scene.point.share = 0
    scene.point.lane = -1
    always = null
    counting = false
    delete stage.dataset.tall
  }

  /* ---------- the story ---------- */
  async function story() {
    clear()
    scene.look({ x: 0, y: 0, yaw: -0.1, up: 1.1, back: 21 }, 3)
    scene.setMood('blue', V(0, 0))

    // What's about to go to waste
    noteEl.textContent = 'Example plan'
    scene.layPlan()
    say(`${LEFT}% left`, 'Your plan resets tomorrow.', 'How much should it use?')
    for (const [n, title, why] of SHARES)
      choice('share', `<strong>${title}</strong><span>${why}</span>`, n, () => (scene.point.share = n), () => (scene.point.share = 0))
    const given = await press<Share>()
    share = given
    closeLanes()
    scene.point.share = 0
    scene.spendPlan(given)
    say(`${given}%`, 'goes into math.')
    await pause(0.8)

    // Three problems, and the odds on each
    scene.look({ y: -0.45 }, 3)
    scene.layLanes()
    noteEl.textContent = `Example odds at ${given}%`
    say('Pick one', 'Nobody has solved these.', 'Thicker wall, harder problem.')
    const feelers = PROBLEMS.map((_, i) => scene.rope([V(laneX(i), -3.4), V(laneX(i), -2.2), V(laneX(i), BASE - 0.1)], 0.095))
    const reach = PROBLEMS.map(() => 0)
    PROBLEMS.forEach((p, i) => {
      const [solved, more, never] = chances(p, given)
      choice(
        '',
        `<strong>${solved}% chance</strong><b>${p.name}</b><span>${p.asks}</span>
        <i class="tsv-bar">${[solved, more, never].map((n) => `<u style="flex:${n}"></u>`).join('')}</i>
        <em>${more}% <small>needs </small>more budget</em><em>${never}% <small>needs </small>new math</em>`,
        i,
        () => (scene.point.lane = i),
        () => (scene.point.lane = -1),
      )
    })
    // The line under a wall reaches up to it when you point at its problem.
    let touched = -1
    always = (dt) => {
      const over = scene.point.lane
      if (over < 0) touched = -1
      feelers.forEach((line, i) => {
        reach[i] += ((i === over ? 1 : 0.55) - reach[i]) * (1 - Math.exp(-dt * (i === over ? 11 : 6)))
        line.set(reach[i])
        if (i !== over || touched === i || reach[i] <= 0.93) return
        touched = i
        scene.nudgeLane(i)
      })
    }
    const pick = await press<number>()
    always = null
    scene.point.lane = -1
    closeLanes()

    // Claim it, and lock the question
    const p = PROBLEMS[pick]
    noteEl.textContent = 'Example run'
    say(...p.piece)
    idea('Lock the question', 'now', 'Writing it in Lean')
    feelers.forEach((line, i) => i !== pick && line.drop())
    if (p.ends === 'wall') stage.dataset.tall = ''
    scene.layWall(p, pick)
    scene.look({ yaw: -0.24, up: 1.5, x: 0.1, y: -0.1, back: 21 }, 1.6)
    pause(1.1).then(() => idea('Lock the question', 'live', 'It can’t be changed now'), () => {})
    // The chosen line slides over to become the trunk.
    const line = feelers[pick]
    await tween(1.5, (t) => {
      const x = (3.1 - laneX(pick)) * ease(t)
      const y = -1.6 * ease(t)
      line.set(reach[pick] * (1 - 0.7 * ease(t)))
      line.tube.position.set(x, y, 0)
      line.tip.position.x += x
      line.tip.position.y += y
      line.foot.position.set(laneX(pick) + x, -3.4 + y, line.foot.position.z)
    })
    await pause(0.9)
    await work(p, line)
  }

  /** The agents at work. The second problem of a run starts at the lifeline: the tries were just shown. */
  async function work(p: Problem, from: Rope | null) {
    const second = !from
    const line = scene.rope(p.ends === 'solved' ? TRUNK : [...ROOT, FORK, BEND, STUCK, V(-1, -1.75)], 0.095)
    const at = (v: THREE.Vector3) => nearest(line.curve, v)
    const [atRoot, atFork, atBend, atStuck] = [ROOT[2], FORK, BEND, STUCK].map(at)
    let k = second ? atBend : atRoot
    const go = (to: number, seconds: number) => {
      const start = k
      k = to
      return tween(seconds, (t) => line.set(start + (to - start) * ease(t)))
    }
    await tween(second ? 0.9 : 0.45, (t) => line.set(k * easeOut(t)))
    from?.drop()

    scene.setMood('green', line.tip.position)
    ideasEl.replaceChildren()
    budget(1)

    if (!second) {
      const attempt = async (start: THREE.Vector3, points: THREE.Vector3[], name: string, why: string, power: number) => {
        idea(name, 'now', 'Trying this now')
        const branch = scene.rope([start, ...points], 0.075)
        await tween(1.25, (t) => branch.set(ease(t)))
        scene.knock(points[points.length - 1].x, FOOT, power)
        idea(name, 'dead', why)
        await pause(0.35)
        branch.fade()
        await pause(0.45)
      }
      const [most, unit, what, so] = p.count
      say(`0.0${unit}`, what, so)
      counting = true
      const count = tween(3.4, (t) => {
        if (counting) numEl.textContent = (most * easeOut(t)).toFixed(1) + unit
      })
      spend(0.7, 3.5)
      await attempt(ROOT[2], [V(3.4, -2.6), V(3.05, -1.7), V(3.15, FOOT - 0.1)], 'Check them one by one', 'Never covers them all', 0.5)
      await go(atFork, 0.5)
      await count
      counting = false
      say('2', 'ideas in. The wall', 'hasn’t moved.')
      spend(0.45, 3)
      await attempt(FORK, [V(1.95, -2), V(1.2, -1.4), V(1.3, FOOT - 0.1)], 'Assume it’s false', 'No contradiction shows up', 0.65)
      await go(atBend, 0.5)
    }

    // Stuck, with one lifeline
    await tween(1, (t) => line.set(atBend + (atStuck - atBend) * easeOut(t)))
    k = atStuck
    say('Stuck', 'It gets one lifeline:', 'a fresh agent, one new idea.')
    idea('Lifeline', 'now', 'Asking a fresh agent')
    await pause(0.9)
    const help = scene.rope([V(-7, -1, 0.7), V(-4.4, -1.35, 0.6), V(-2.4, -1.55, 0.5), V(-1.3, FOOT - 0.1, 0.1)], 0.075, WHITE)
    await tween(1.4, (t) => help.set(ease(t)))
    scene.knock(-1.3, FOOT, 0.35)
    await pause(0.55)
    await tween(0.25, (t) => help.set(1 - t * 0.12))
    await tween(0.18, (t) => help.set(0.88 + t * 0.12))
    if (p.ends === 'wall') return hardWall(help, Math.round(left * share))
    scene.knock(-1.3, FOOT, 0.3)
    scene.dropLoose(0, -1)
    say('A gap', 'One brick was loose.')
    idea('Lifeline', 'live', p.help)
    await pause(0.9)
    tween(0.9, (t) => help.set(1 - ease(t))).then(help.drop, () => {})
    if (!(await climb(p, line, second, at, go))) return

    // Two yeses
    budget(null)
    say('Not yet', 'It says it’s done.', 'That isn’t enough.')
    await pause(1.5)
    ideasEl.replaceChildren()
    const yes = async (radius: number, color: string, name: string, why: string) => {
      idea(name, 'now', 'Checking')
      const coat = scene.rope(TRUNK, radius, color)
      await tween(2.3, (t) => coat.set(ease(t)))
      scene.knock(-1, 0.5, 0.12)
      idea(name, 'live', why)
      await pause(0.7)
    }
    say('1 of 2', 'Lean, a proof checker,', 'goes over every step.')
    await yes(0.105, WHITE, 'Lean', 'No gaps anywhere')
    say('2 of 2', 'A Referee asks: is this', 'the real question?')
    await yes(0.14, REFEREE, 'Referee', 'Yes, it is')

    scene.setMood('orange', line.tip.position)
    ideasEl.replaceChildren()
    say('Solved', 'Every step holds.', 'Now put your name on it.')
    await pause(0.9)
    ask([['Submit it', 1, true]])
    await press()
    ask([])
    await submit(p, line)
  }

  /** Through the wall, one brick at a time. False when it was buried on the way. */
  async function climb(
    p: Solved,
    line: Rope,
    second: boolean,
    at: (v: THREE.Vector3) => number,
    go: (to: number, seconds: number) => Promise<void>,
  ): Promise<boolean> {
    const split = `Split into ${p.all} ${p.unit}`
    const done = (rows: number) => Math.round((rows * p.all) / 5)
    const stop = runsOut(share, second)
    idea(split, 'now', `0 of ${p.all} done`)
    spend(stop === null ? 0.15 : 0, stop === 1 ? 2.4 : 5)
    for (let r = 0; r < 5; r++) {
      if (r < 4) say(`${done(r + 1)} of ${p.all}`, `${p.unit} proved.`, 'Still climbing.')
      await go(at(CLIMB[r]), r ? 0.7 : 1)
      if (r < 4) idea(split, 'now', `${done(r + 1)} of ${p.all} done`)
      if (r === stop) {
        budget(0)
        say('0%', 'of your budget left.', stop === 3 ? 'It’s one brick away.' : 'It’s three bricks away.')
        scene.setMood('pink', line.tip.position)
        await pause(0.7)
        ask([
          ['Bury it', false],
          ['Add 10%', true, true],
        ])
        const more = await press<boolean>()
        ask([])
        if (!more) {
          await bury(line)
          return false
        }
        scene.setMood('green', line.tip.position)
        say('+10%', 'of your plan.', 'Back to work.')
        share = 10
        budget(1)
        spend(0.3, stop === 1 ? 4 : 2)
        await pause(0.8)
      }
      if (r < 4) {
        scene.knock(GAPS[r + 1], FOOT + (r + 1) * TALL, 0.22)
        scene.dropLoose(r + 1, r % 2 ? 1 : -1)
      }
      await pause(0.25)
    }
    scene.look({ yaw: -0.16, up: 1.1, y: 0.3 }, 1.4)
    await go(1, 1.8)
    idea(split, 'live', `All ${p.all} done`)
    return true
  }

  async function bury(line: Rope) {
    scene.setMood('dark', line.tip.position)
    budget(null)
    say('Buried', 'Out of time.', 'You can fund it later.')
    ask([
      ['Start over', false],
      ['See one that worked', true, true],
    ])
    quietly((await press<boolean>()) ? shown() : story())
  }

  /** Off to LeftToSolve, then the wall comes down and writes the name. */
  async function submit(p: Solved, line: Rope) {
    prEl.innerHTML = `<header><b>${p.pr}</b><span>+0 lines</span></header><pre></pre><ul></ul>`
    prEl.hidden = false
    const code = prEl.querySelector('pre')!
    const count = prEl.querySelector('span')!
    const list = prEl.querySelector('ul')!
    const stepTo = (text: string, ok = false) => {
      let li = list.lastElementChild
      if (!li || li.className) {
        li = document.createElement('li')
        list.append(li)
      }
      li.textContent = text
      li.className = ok ? 'ok' : ''
    }
    const whose = p.real ? 'my' : 'your'
    scene.look({ x: 0.2, y: -1, yaw: -0.1, up: 0.6, back: 30 }, 2)
    say('Sent', 'The proof goes to LeftToSolve', `under ${whose} name.`)
    const text = p.code.join('\n')
    stepTo('Sending')
    await tween(2.2, (t) => {
      code.textContent = text.slice(0, Math.round(text.length * t))
      count.textContent = `+${Math.round(p.lines * t)} lines`
    })
    code.innerHTML = code.innerHTML.replace(/@\w+/, '<mark>$&</mark>')
    stepTo('Sent', true)
    await pause(0.5)
    say('Checking', 'Their computer runs Lean', 'on every line again.')
    stepTo('Lean is checking')
    const again = scene.rope(TRUNK, 0.17, WHITE)
    await tween(2.6, (t) => again.set(ease(t)))
    scene.knock(-1, 0.5, 0.35)
    stepTo(p.took, true)
    await pause(0.7)
    stepTo(p.merged, true)
    await pause(0.5)

    scene.setMood('win', line.tip.position)
    prEl.hidden = true
    scene.clearRopes()
    scene.look({ x: 0, y: 0, yaw: -0.14, up: 0.9, back: 21 }, 1.5)
    say('Merged', 'The proof is public,', `with ${whose} name on it.`)
    const { y, w } = scene.spell(p.spells)
    await pause(2.3)
    const under = scene.rope([V(-w / 2, y - 0.1, 0.3), V(-w / 6, y + 0.06, 0.3), V(w / 6, y - 0.12, 0.3), V(w / 2 + 0.2, y + 0.08, 0.3)], 0.075)
    await tween(0.8, (t) => under.set(ease(t)))
    scene.waveName()

    noteEl.textContent = p.real ? 'This part is real' : 'Example run'
    msg.innerHTML = p.real
      ? '<p><b>561 and 6601, for 5 primes.</b> Merged into LeftToSolve on Dec 27, 2026. 7 or more primes is still open.</p><small>I sent this one before TokenSolve. The run above is an example.</small>'
      : '<p><b>One piece of Tree labels.</b> Other trees are still open.</p><small>This one is only an example.</small>'
    msg.hidden = false
    ask(p.real ? [['Start over', false]] : [['Start over', false], ['See my real one', true, true]])
    if (p.real) actEl.insertAdjacentHTML('beforeend', `<a class="main" href="${PROOF}" target="_blank" rel="noreferrer">See the proof ↗</a>`)
    quietly((await press<boolean>()) ? shown() : story())
  }

  /** Straight to the real proof, for anyone whose own pick didn't end there. */
  async function shown() {
    clear()
    noteEl.textContent = 'Example run'
    scene.layWall(REAL, 0)
    scene.openGaps()
    scene.look({ x: 0.2, y: -1, yaw: -0.1, up: 0.6, back: 30 }, 2)
    scene.setMood('orange', V(0, 0))
    say('5 primes', 'This one is real.', 'I sent it in December.')
    const line = scene.rope(TRUNK, 0.14, REFEREE)
    await tween(1.6, (t) => line.set(ease(t)))
    await pause(0.5)
    await submit(REAL, line)
  }

  /** No known method gets through: it stops early, and what's left goes on the next problem. */
  async function hardWall(help: Rope, rest: number) {
    await pause(0.4)
    say('Hard wall', 'Small jitters break', 'every proof.')
    idea('Lifeline', 'dead', 'No known method can work')
    scene.setMood('dark', V(-1.3, FOOT))
    budget(null)
    help.fade()
    await pause(0.9)
    scene.look({ y: 6.4, x: 0.6, yaw: -0.34, up: -4.6, back: 32 }, 0.9)
    await pause(2.4)
    say('Hard wall', 'So it stopped early.', `You keep the other ${rest}%.`)
    ideasEl.replaceChildren()
    idea('What would reopen it', 'live', 'A way to control the jitters')
    ask([['Try 561 and 6601', true, true]])
    // Goes on by itself, so nobody is left at the dead end.
    await Promise.race([press(), pause(5)])

    clear()
    share = rest
    noteEl.textContent = 'Example run'
    scene.layWall(REAL, 0)
    scene.look({ yaw: -0.24, up: 1.5, x: 0.1, y: -0.1, back: 21 }, 1.6)
    scene.setMood('blue', V(0, 0))
    say('Next up', `The other ${rest}% goes to`, '561 and 6601.')
    await pause(1.7)
    await work(REAL, null)
  }

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const r = stage.getBoundingClientRect()
    scene.lean(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1)
  }
  const onLeave = () => scene.lean(0, 0)
  stage.addEventListener('pointermove', onMove)
  stage.addEventListener('pointerleave', onLeave)
  quietly(story())

  return {
    frame(dt) {
      step(dt)
      always?.(dt)
      scene.frame(dt)
    },
    drawn: scene.drawn,
    dispose() {
      cancel()
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerleave', onLeave)
      scene.dispose()
      stage.replaceChildren()
    },
  }
}
