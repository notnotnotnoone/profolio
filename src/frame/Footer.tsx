export function Footer({ onReplay }: { onReplay: () => void }) {
  return (
    <footer className="footer" id="contact">
      <section className="footer__about" aria-label="About">
        <p>I'm notnotnotnoone. I build apps and tools that keep working, and I give each one its own look.</p>
        <p>Most of them start as something I wanted to exist, so I make it, ship it, and move on to the next weird idea.</p>
      </section>
      <nav className="footer__links" aria-label="Contact">
        <a href="https://github.com/notnotnotnoone">GitHub</a>
      </nav>
      <button type="button" className="footer__replay" onClick={onReplay}>
        Replay boot
      </button>
    </footer>
  )
}
