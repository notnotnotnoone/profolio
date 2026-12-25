import { useEffect, useRef, useState } from 'react'
import { setSound, soundOn } from '../sound/sound'

/** Tells the bar when the page's tone flips, so its ink can swap through a dip (see frame.css). */
function useToneSwap(bar: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const el = bar.current
    if (!el) return
    const html = document.documentElement
    const isLight = () => html.dataset.tone === 'light'
    let light = isLight()
    const watch = new MutationObserver(() => {
      if (isLight() === light) return
      light = isLight()
      // Clearing first lets the same swap play again if the tone flips back mid-dip.
      delete el.dataset.swap
      void el.offsetWidth
      el.dataset.swap = light ? 'light' : 'dark'
    })
    watch.observe(html, { attributes: true, attributeFilter: ['data-tone'] })
    const done = (e: AnimationEvent) => {
      if (e.target === el) delete el.dataset.swap
    }
    el.addEventListener('animationend', done)
    return () => {
      watch.disconnect()
      el.removeEventListener('animationend', done)
    }
  }, [bar])
}

export function TopBar() {
  const [sound, setOn] = useState(soundOn)
  const bar = useRef<HTMLElement>(null)
  useToneSwap(bar)
  const toggle = () => {
    const next = !sound
    setOn(next)
    void setSound(next)
  }
  return (
    <header className="topbar" ref={bar}>
      <span className="topbar__handle">notnotnotnoone</span>
      <button type="button" className="topbar__sound" aria-pressed={sound} onClick={toggle}>
        <span className="topbar__bars" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        Sound
      </button>
      <nav className="topbar__nav" aria-label="Elsewhere">
        <a href="https://github.com/notnotnotnoone">GitHub</a>
      </nav>
    </header>
  )
}
