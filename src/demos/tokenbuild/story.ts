import { createRunner, quietly } from '../runner'
import type { Stage } from '../useStage'
import { TOKENBUILD_LOOKS } from '../../panel/themes'
import { clockAt, CREW, ideas, LANES, LEFT, leftAt, MORNING, ORDERS, REASONS, REST, STEPS, WILD, workTime, type Look, type Order, type OrderId, type PageId } from './nights'
import { dull, PAGES, type Page } from './pages'

const HTML = `<div class="tbd-before"></div><div class="tbd-after"></div>
  <div class="tbd-grip" role="slider" tabindex="0" aria-label="Before and after" aria-valuemin="0" aria-valuemax="100" data-scroll-owner hidden>
    <span class="tbd-tag l">Before</span>
    <i><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5l-5 5 5 5M13 5l5 5-5 5"/></svg></i>
    <span class="tbd-tag r">After</span>
  </div>
  <div class="tbd-morn" hidden></div><div class="tbd-night" aria-hidden="true"></div><div class="tbd-dawn"></div><div class="tbd-dock" aria-live="polite"></div>`
const CURSOR = '<svg viewBox="0 0 22 22"><path d="M3 2l16 7.2-7 2.3-2.8 7z" fill="currentColor" stroke="#0c0e1b" stroke-width="1.5" stroke-linejoin="round"/></svg>'
const RESET = 'Resets at 7 am'

type Button = [label: string, value: string, main?: true]
const words = (title: string, text = '') => `<div class="tbd-in"><h4>${title}</h4>${text ? `<p>${text}</p>` : ''}</div>`
const buttons = (list: Button[]) =>
  `<div class="tbd-acts">${list.map(([label, value, main]) => `<button type="button" data-v="${value}"${main ? ' class="main"' : ''}>${label}</button>`).join('')}</div>`

/** Builds the stage inside `stage` and starts telling the story. */
export function mountBuild(stage: HTMLElement): Stage {
  stage.innerHTML = HTML
  const $ = <T extends HTMLElement = HTMLElement>(name: string, inside: HTMLElement = stage) => inside.querySelector<T>(`.tbd-${name}`)!
  const after = $('after')
  const grip = $('grip')
  const night = $('night')
  const morn = $('morn')
  const dawn = $('dawn')
  const dock = $('dock')
  const { tween, pause, press, answer, loop, cancel, step } = createRunner()

  /** Why you said no last time. */
  let told = ''
  /** % of the plan tonight's order uses. */
  let cost = 0

  /* ---------- the whole section takes on whichever page you keep ---------- */
  const section = stage.closest<HTMLElement>('.panel')
  function dress(look: Look) {
    if (!section) return
    section.dataset.look = look
    for (const [name, value] of Object.entries(TOKENBUILD_LOOKS[look])) section.style.setProperty(name, value)
  }

  /* ---------- what's left of the plan ---------- */
  const fuel = document.createElement('div')
  fuel.className = 'tbd-fuel'
  fuel.innerHTML = '<div><b></b><span></span></div><div class="tbd-bar"><i class="tbd-left"></i><i class="tbd-take"></i></div>'
  let fuelOn = false
  /** left: % of the plan still there. take: the slice at its end that would be used. */
  function setFuel(left: number, take: number, note: string) {
    fuel.querySelector('b')!.textContent = `${Math.round(left)}% of your plan left`
    fuel.querySelector('span')!.textContent = note
    $('left', fuel).style.transform = `scaleX(${left / 100})`
    $('take', fuel).style.transform = `translateX(${left - take}%) scaleX(${take / 100})`
  }

  /* ---------- words and buttons ---------- */
  function put(html: string, kind: '' | 'bare' | 'slim' = '') {
    // Whoever is using the keyboard shouldn't lose their place when the buttons change.
    if (dock.contains(document.activeElement)) stage.focus({ preventScroll: true })
    dock.className = `tbd-dock ${kind}`
    dock.innerHTML = html
    if (fuelOn) dock.prepend(fuel)
    dock.querySelectorAll<HTMLElement>('[data-v]').forEach((b) => (b.onclick = () => answer(b.dataset.v)))
    if (document.activeElement === stage) dock.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true })
  }

  /* ---------- before and after ---------- */
  /** Where the line stands, in % from the left. Everything right of it is the new page. */
  let cut = 100
  let glide = 0
  function setCut(to: number) {
    cut = Math.min(100, Math.max(0, to))
    after.style.clipPath = `inset(0 0 0 ${cut}%)`
    grip.style.transform = `translateX(${(cut / 100) * stage.offsetWidth}px)`
    grip.setAttribute('aria-valuenow', String(Math.round(100 - cut)))
    grip.dataset.at = cut < 16 ? 'l' : cut > 84 ? 'r' : ''
  }
  /** Moves the line by itself, until someone takes it. */
  function slide(to: number, seconds: number) {
    const from = cut
    const me = ++glide
    return tween(seconds, (t) => {
      if (me === glide) setCut(from + (to - from) * (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2))
    })
  }
  grip.onpointerdown = (e) => {
    glide++
    grip.setPointerCapture(e.pointerId)
  }
  grip.onpointermove = (e) => {
    if (!grip.hasPointerCapture(e.pointerId)) return
    const r = stage.getBoundingClientRect()
    setCut(((e.clientX - r.left) / r.width) * 100)
  }
  grip.onkeydown = (e) => {
    const by = e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : 0
    if (!by) return
    // Not the deck's arrows.
    e.preventDefault()
    glide++
    setCut(cut + by)
  }

  let page: Page | null = null
  let shown: PageId | null = null
  /** Puts a page behind the line, on its right. */
  function show(id: PageId | null) {
    if (id === shown) return
    page?.stop()
    shown = id
    page = id && PAGES[id](loop)
    after.replaceChildren(...(page ? [page.el] : []))
  }

  /* ---------- the night ---------- */
  let minute = 0
  let clock = 0
  function clockTo(to: number, seconds: number) {
    const from = minute
    const me = ++clock
    const face = $('clock', night)
    void tween(seconds, (t) => {
      // The clock can be told to go on before it got where it was going.
      if (me !== clock) return
      minute = from + (to - from) * t
      setFuel(leftAt(minute, cost), 0, RESET)
      const [time, half] = clockAt(minute)
      face.innerHTML = `${time}<small>${half}</small>`
    })
  }
  const endNight = () => {
    night.classList.remove('on')
    night.setAttribute('aria-hidden', 'true')
  }

  async function work(o: Order) {
    const copy = dull(false).el
    const cards = CREW.map(
      ({ name, color, at: [x, y] }) =>
        `<div class="tbd-far" style="left:${x}%;top:${y}%;--c:${color}"><b>${name}</b><span>Planning</span><ol><li></li><li></li><li></li><li></li></ol></div>`,
    )
    night.innerHTML = `<div class="tbd-sheet"></div>${cards.join('')}<div class="tbd-clock">11:00<small>pm</small></div><button type="button" class="tbd-skip">Skip to morning</button>
      <div class="tbd-cur" style="--c:#ffd84d">${CURSOR}<span>Builder</span></div><div class="tbd-cur" style="--c:#8fe0ff">${CURSOR}<span>Checker</span></div>`
    const sheet = $('sheet', night)
    const [builder, checker] = night.querySelectorAll<HTMLElement>('.tbd-cur')
    const far = night.querySelectorAll<HTMLElement>('.tbd-far')
    const part = (q: string) => copy.querySelector<HTMLElement>(q)!
    const [heading, button, box1, box2, box3] = ['.tbd-d-h', '.tbd-d-btn', '.b1', '.b2', '.b3'].map(part)
    sheet.append(copy)
    const [ground, ink, corners] = o.part
    copy.style.setProperty('--s', ground)
    copy.style.setProperty('--si', ink)
    copy.style.setProperty('--sr', corners)
    // The parts that start out crooked stay crooked until the builder gets to them.
    button.style.setProperty('--t', 'rotate(-7deg) translate(16px,6px)')
    box2.style.setProperty('--t', 'translateY(17px)')
    box3.style.setProperty('--t', 'translateY(-7px)')

    const label = (who: HTMLElement, text: string) => (who.querySelector('span')!.textContent = text)
    const go = (who: HTMLElement, to: HTMLElement) => {
      const a = to.getBoundingClientRect()
      const b = stage.getBoundingClientRect()
      who.style.transform = `translate(${a.left - b.left + a.width * 0.55}px,${a.top - b.top + a.height * 0.5}px)`
      who.classList.add('on')
    }
    const fix = (p: HTMLElement) => {
      p.style.removeProperty('--t')
      p.classList.remove('bad')
      p.classList.add('done')
    }
    const make = async (p: HTMLElement, text: string) => {
      label(builder, text)
      go(builder, p)
      await pause(0.47)
      fix(p)
      if (p === heading) p.textContent = 'Wake up to finished work'
      await pause(0.11)
    }
    // Each project's own agent goes through the same four steps.
    const stepTo = (who: number, n: number) => {
      const f = far[who]
      f.dataset.n = String(n)
      f.querySelector('span')!.textContent = STEPS[n]
      f.classList.toggle('lit', n > 3)
    }
    const all = (...ns: number[]) => ns.forEach((n, who) => stepTo(who, n))
    const skipped = new Promise<void>((done) => ($('skip', night).onclick = () => done()))

    minute = 0
    night.classList.add('on')
    night.removeAttribute('aria-hidden')
    put(words('It works on a copy.', 'Your real page isn’t touched.'), 'bare')

    const shift = async () => {
      await pause(0.65)
      sheet.classList.add('up')
      clockTo(REST[0], 3.3)
      await pause(1.38)
      all(1, 1, 1, 0, 1)
      put(words('Six agents at work.', 'One in every project, all at the same time.'), 'bare')
      await make(heading, 'Fixing the words')
      stepTo(3, 1)
      await make(box1, 'Moving this')
      stepTo(0, 2)
      await make(box2, 'And this')

      // The 5-hour limit: everybody stops, nobody starts over.
      night.classList.add('rest')
      label(builder, 'zzz')
      clockTo(REST[1], 1.7)
      put(words('Everyone rests.', 'The 5-hour limit is used up. After it resets, they pick up where they stopped.'), 'bare')
      await pause(1.9)
      night.classList.remove('rest')
      clockTo(330, 2.6)
      all(3, 2, 2, 1, 2)
      put(words('Back to work.', 'It never spends extra money, and stops at the share you set.'), 'bare')
      await make(box3, 'And this')
      stepTo(0, 4)
      await make(button, 'New button')
      copy.style.backgroundColor = o.ground
      all(4, 2, 3, 2, 3)
      await pause(0.2)

      checker.style.transform = `translate(${stage.offsetWidth}px,${stage.offsetHeight * 0.4}px)`
      await pause(0.04)
      put(words('A second agent tries to break it.', 'It found a dead button, so the work goes back.'), 'bare')
      go(checker, button)
      label(builder, 'Builder')
      await pause(0.62)
      button.classList.replace('done', 'bad')
      button.textContent = 'Broken'
      label(checker, 'Sent back')
      stepTo(2, 4)
      clockTo(400, 1.5)
      await pause(1)
      label(builder, 'Fixing it')
      go(builder, button)
      await pause(0.58)
      fix(button)
      button.textContent = 'Start tonight'
      label(builder, 'Done')
      stepTo(1, 3)
      stepTo(3, 3)
      await pause(0.38)
      label(checker, 'Works now')
      put(words('Fixed, tested, checked again.', 'Your own tests run with and without each change.'), 'bare')
      all(4, 4, 4, 3, 4)
      clockTo(MORNING, 1.5)
      await pause(0.6)
      stepTo(3, 4)
      await pause(1.1)
    }
    const working = shift()
    working.catch(() => {})
    await Promise.race([working, skipped])
    // A skipped night has to stop, too.
    cancel()
    night.classList.remove('rest')
  }

  /* ---------- the morning: every project's result on one screen ---------- */
  function results(o: Order) {
    const stat = (big: string, text: string) => `<div><b>${big}</b>${text}</div>`
    const rows = [...CREW, { name: 'This page', color: '#ffffff' }].map(({ name, color }, i) => {
      const bars = LANES[i].map(([x, w, kept]) => `<i style="left:${x}%;width:${w}%;${kept ? `background:${color}` : ''}"></i>`)
      return `<span>${name}</span><div>${bars.join('')}</div>`
    })
    const tiles = CREW.map(
      (p) =>
        `<div class="tbd-tile"><span style="background:${p.color}">${p.big}</span><b>${p.did}</b>${p.name}${p.lost ? `<em>It costs: ${p.lost}</em>` : ''}</div>`,
    )
    morn.innerHTML = `<h4>${CREW.length + 1} things got better</h4>
      <div class="tbd-stats">${stat(`${cost}%`, 'of your plan, put to use')}${stat(workTime(cost), 'of agent work')}${stat('31', 'files changed')}${stat('9', 'new tests')}</div>
      <div class="tbd-when"><s></s>${rows.join('')}<span></span><p><em>11 pm</em><em>rest</em><em>7 am</em></p></div>
      <div class="tbd-tiles"><button type="button" class="tbd-tile mine"><span>${o.pages.map((p) => `<i class="tbd-m-${p}"></i>`).join('')}</span><b>${o.pages.length > 1 ? 'Three new pages, pick one' : o.idea}</b>This page</button>${tiles.join('')}</div>`
    morn.querySelector<HTMLElement>('.mine')!.onclick = () => answer('open')
  }

  /* ---------- the story ---------- */
  async function order(): Promise<OrderId> {
    const picks = Object.entries(ORDERS).map(([id, o]) => `<button type="button" data-v="${id}"><b>${o.name}<em>${o.cost}%</em></b>${o.about}</button>`)
    put(
      words('This page is boring, and you’re going to bed.', 'What should happen to it tonight? This is an example, so nothing really runs.') +
        `<div class="tbd-picks">${picks.join('')}</div>`,
    )
    dock.querySelectorAll<HTMLElement>('.tbd-picks button').forEach((b) => {
      const o = ORDERS[b.dataset.v as OrderId]
      b.onpointerenter = b.onfocus = () => setFuel(LEFT, o.cost, `${o.name} uses ${o.cost}%`)
      b.onpointerleave = b.onblur = () => cost || setFuel(LEFT, 0, RESET)
    })
    return press<OrderId>()
  }

  /** You can order it from a chat, and lazy ideas don't make it. */
  async function plan(o: Order) {
    put('<div class="tbd-chat"><small>You, in any T3 Code chat</small><p></p></div>')
    const bubble = dock.querySelector('.tbd-chat p')!
    await tween(o.said.length * 0.015, (t) => (bubble.textContent = o.said.slice(0, Math.ceil(o.said.length * t))))
    await pause(0.38)
    const chips = ideas(o).map(({ text, good }, i) => `<li class="${good ? 'good' : 'lazy'}" style="animation-delay:${i * 35}ms">${text}</li>`)
    const why = told ? `Last time you said “${told}”. The agents know.` : 'A second agent throws out anything that would fit any app.'
    dock.insertAdjacentHTML('beforeend', `<div class="tbd-plan">${words('Lots of ideas. Most won’t make it.', why)}<ul class="tbd-chips">${chips.join('')}</ul></div>`)
    await pause(1.25)
    for (const li of dock.querySelectorAll('.lazy')) {
      li.classList.add('out')
      await pause(0.085)
    }
    dock.querySelectorAll('.good').forEach((li) => li.classList.add('keep'))
    dock.querySelector('.tbd-plan h4')!.textContent = 'Tonight’s plan'
    await pause(1.3)
  }

  /** The sun comes up over the stage and leaves the results behind. Returns the other projects you accepted. */
  async function morning(o: Order): Promise<string[]> {
    show(o.pages[0])
    results(o)
    dawn.animate?.(
      [
        { transform: 'translateY(100%)', opacity: 1 },
        { transform: 'translateY(0)', opacity: 1, offset: 0.55 },
        { transform: 'translateY(-30%)', opacity: 0 },
      ],
      { duration: 1500, easing: 'cubic-bezier(.77,0,.175,1)' },
    )
    fuelOn = false
    put('', 'bare')
    await pause(0.8)
    morn.hidden = false
    endNight()
    await pause(0.6)
    const safe = CREW.filter((p) => p.safe)
    put(
      words('Good morning.', 'Nothing changes until you say so.') +
        buttons([
          [`Accept the ${safe.length} safe ones`, 'safe'],
          ['Open yours', 'open', true],
        ]),
      'slim',
    )
    const accept = (await press<string>()) === 'safe'
    if (accept) {
      put(words(`${safe.length} accepted.`, 'Safe means proven, with no downside.') + buttons([['Open yours', 'open', true]]), 'slim')
      const opened = press()
      const tiles = morn.querySelectorAll('.tbd-tile:not(.mine)')
      for (const [i, p] of CREW.entries()) {
        if (!p.safe) continue
        tiles[i].classList.add('yes')
        await pause(0.09)
      }
      await opened
    }
    morn.hidden = true
    return accept ? safe.map((p) => p.name) : []
  }

  /** Before and after, with the trade-off said out loud. True to keep it. */
  async function decide(o: Order): Promise<boolean> {
    const wild = o.pages.length > 1
    let open = true
    const ask = () => {
      const now = WILD[shown!]
      const tabs = o.pages.map((p) => `<button type="button" data-page="${p}" aria-pressed="${p === shown}">${WILD[p]?.name}</button>`)
      put(
        `${wild ? `<div class="tbd-tabs">${tabs.join('')}</div>` : ''}<div class="tbd-line">${words(o.wake[0], `${now?.tip ?? o.wake[1]}<em>${now?.tradeoff ?? o.tradeoff}</em>`)}${buttons([
          ['No thanks', 'no'],
          [wild ? 'Keep this' : 'Keep it', 'keep', true],
        ])}</div>`,
      )
      dock.querySelectorAll<HTMLElement>('[data-page]').forEach((b) => (b.onclick = () => quietly(swap(b.dataset.page as PageId))))
    }
    const swap = async (to: PageId) => {
      if (to === shown) return
      await slide(100, 0.26)
      // They may have decided while it was closing.
      if (!open) return
      show(to)
      ask()
      void slide(4, 0.8)
    }
    grip.hidden = false
    setCut(100)
    ask()
    void slide(wild ? 4 : 42, 1.3)
    const keep = (await press<string>()) === 'keep'
    open = false
    return keep
  }

  async function reject() {
    put(words('What was wrong with it?', 'The next night’s agents get told.') + buttons(REASONS.map((r) => [r, r])))
    told = await press<string>()
    await slide(100, 0.5)
    grip.hidden = true
    show(null)
    put(words(`“${told}.” Noted.`, 'Your page is exactly as it was.') + buttons([['Try another night', '', true]]), 'slim')
    await press()
  }

  /** Tests first, then the whole section becomes it. Returns what to do next. */
  async function keep(o: Order, others: string[]): Promise<OrderId | undefined> {
    const all = ['This page', ...others]
    put(words('Putting it in.', 'Each project’s own tests run first.') + `<ul class="tbd-tests">${all.map((n) => `<li>${n}</li>`).join('')}</ul>`)
    const rows = [...dock.querySelectorAll('.tbd-tests li')]
    const clash = others.length ? rows[rows.length - 1] : null
    for (const li of rows) {
      await pause(0.3)
      li.className = li === clash ? 'broke' : 'pass'
    }
    if (clash) clash.textContent += ': you edited that file, so yours stays'
    await pause(clash ? 1.5 : 0.5)
    await slide(0, 0.65)
    grip.hidden = true
    dress(shown === 'tidy' ? 'dull' : shown!)
    const wild = o.pages.length > 1
    const waste = LEFT - cost
    put(
      words(
        clash ? `${rows.length - 1} changes are in.` : 'It’s in. Your tests pass.',
        `You used ${cost}% of your plan. ${wild ? `Only ${waste}% went to waste.` : `The other ${waste}% is gone.`}`,
      ) + buttons([['Put it back', 'back'], wild ? ['Start over', ''] : ['Now go nuts', 'nuts', true]]),
      'slim',
    )
    const next = await press<'back' | '' | OrderId>()
    if (next !== 'back') return next || undefined
    dress('dull')
    await slide(100, 0.6)
    show(null)
    put(words('Put back.', 'Every file is as it was.') + buttons([['Try another night', '', true]]), 'slim')
    await press()
  }

  async function tell(first?: OrderId): Promise<OrderId | undefined> {
    cancel()
    dress('dull')
    endNight()
    morn.hidden = grip.hidden = true
    setCut(100)
    show(null)
    fuelOn = true
    cost = 0
    setFuel(LEFT, 0, RESET)
    const o = ORDERS[first ?? (await order())]
    cost = o.cost
    setFuel(LEFT, cost, `Using ${cost}% tonight`)
    await plan(o)
    await work(o)
    const others = await morning(o)
    if (await decide(o)) return keep(o, others)
    await reject()
  }
  async function nights() {
    let next: OrderId | undefined
    for (;;) next = await tell(next)
  }

  $('before').append(dull(false).el)
  quietly(nights())

  let width = 0
  return {
    frame(dt) {
      step(dt)
      // The line is placed in px, so a new width moves it.
      if (stage.offsetWidth !== width) {
        width = stage.offsetWidth
        setCut(cut)
      }
    },
    dispose() {
      cancel()
      page?.stop()
      dress('dull')
      stage.replaceChildren()
    },
  }
}
