import { useState } from 'react'
import { setSound, soundOn } from '../sound/sound'

export function TopBar() {
  const [sound, setOn] = useState(soundOn)
  const toggle = () => {
    const next = !sound
    setOn(next)
    void setSound(next)
  }
  return (
    <header className="topbar">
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
