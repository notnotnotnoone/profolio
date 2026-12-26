export function CompletionistPitchExtra() {
  return (
    <div className="cm-extra">
      <div className="cm-card">
        <h3>4-Layer Local Ranking</h3>
        <ul>
          <li>
            <b>Our own Llama:</b> a 362M-parameter model we fine-tuned reads your sentence and picks first. The other layers fill in the rest.
          </li>
          <li>
            <b>Base vocabulary:</b> ~146k English words ranked by Zipf frequency.
          </li>
          <li>
            <b>Local context:</b> WikiText-103 SQLite bigrams &amp; trigrams rank nearby words.
          </li>
          <li>
            <b>Personal habits:</b> learns your words and pairs after 3 deliberate typings—never pastes.
          </li>
        </ul>
      </div>

      <div className="cm-shortcuts" aria-label="Completionist keyboard shortcuts">
        <span><kbd>Tab</kbd> accept</span>
        <span><kbd>Enter</kbd> newline</span>
        <span><kbd>Ctrl+→</kbd> next word</span>
        <span><kbd>Win+Space</kbd> toggle IME</span>
      </div>

      <p className="cm-safe">
        Auto-silenced in passwords, URLs, terminals, and code editors.
      </p>
    </div>
  )
}
