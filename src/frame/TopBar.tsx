export const HEADLINE = 'Apps and tools built to keep working. AI only where it earns its place.'

export function TopBar() {
  return (
    <header className="topbar">
      <span className="topbar__handle">notnotnotnoone</span>
      <p className="topbar__headline">{HEADLINE}</p>
      <nav className="topbar__nav" aria-label="Elsewhere">
        <a href="https://github.com/notnotnotnoone">GitHub</a>
        <a href="#contact">Contact</a>
      </nav>
    </header>
  )
}
