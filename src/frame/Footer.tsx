export function Footer({ onReplay }: { onReplay: () => void }) {
  return (
    <footer className="footer" id="contact">
      <nav className="footer__links" aria-label="Contact">
        <a href="https://github.com/notnotnotnoone">GitHub</a>
      </nav>
      <button type="button" className="footer__replay" onClick={onReplay}>
        Replay boot
      </button>
    </footer>
  )
}
