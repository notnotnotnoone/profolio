export function Footer({ onReplay }: { onReplay: () => void }) {
  return (
    <footer className="footer" id="contact">
      <section className="footer__about" aria-label="About">
        {/* TODO(owner): replace both sentences with your own. */}
        <p>TODO(owner): First sentence about who you are and what you build.</p>
        <p>TODO(owner): Second sentence about how you work.</p>
      </section>
      <p className="footer__status">
        <span className="footer__dot" aria-hidden="true" />
        building this week: TODO(owner)
      </p>
      <nav className="footer__links" aria-label="Contact">
        <a href="https://github.com/notnotnotnoone">GitHub</a>
      </nav>
      <button type="button" className="footer__replay" onClick={onReplay}>
        Replay boot
      </button>
    </footer>
  )
}
