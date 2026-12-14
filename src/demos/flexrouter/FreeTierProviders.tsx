import './demo.css'

export type FreeTierService = {
  id: string
  name: string
  quota: string
  color: string
  kind: 'free' | 'local' | 'partial'
}

export const FREE_TIER_SERVICES: FreeTierService[] = [
  { id: 'groq', name: 'Groq', quota: '~1k req/day', color: '#34d399', kind: 'free' },
  { id: 'cerebras', name: 'Cerebras', quota: '~14.4k req/day', color: '#22d3ee', kind: 'free' },
  { id: 'googleai', name: 'Google AI Studio', quota: '20/d Gemini · 14.4k Gemma', color: '#7dd3fc', kind: 'free' },
  { id: 'openrouter', name: 'OpenRouter', quota: '50/day :free', color: '#f472b6', kind: 'free' },
  { id: 'mistral', name: 'Mistral', quota: '~1 req/s · monthly cap', color: '#fbbf24', kind: 'free' },
  { id: 'nvidia', name: 'NVIDIA NIM', quota: '~40 req/min', color: '#84cc16', kind: 'free' },
  { id: 'llm7', name: 'LLM7.io', quota: 'Free models, $0 balance', color: '#a78bfa', kind: 'free' },
  { id: 'ollama', name: 'Ollama (local)', quota: 'Unlimited · local GPU', color: '#e5e7eb', kind: 'local' },
  { id: 'sambanova', name: 'SambaNova', quota: 'Free tier · low RPM', color: '#fb923c', kind: 'partial' },
  { id: 'siliconflow', name: 'SiliconFlow', quota: 'Free subset', color: '#38bdf8', kind: 'partial' },
]

export function FreeTierProviders() {
  return (
    <section className="fx-services" aria-label="Supported free-tier API services">
      <p className="fx-services-head">
        <span className="fx-slash">//</span> supported free-tier APIs ({FREE_TIER_SERVICES.length})
      </p>
      <ul className="fx-services-grid">
        {FREE_TIER_SERVICES.map((svc) => (
          <li key={svc.id} className="fx-svc">
            <span className="fx-svc-top">
              <i className="fx-dot" style={{ background: svc.color }} aria-hidden="true" />
              <b>{svc.name}</b>
              <em data-kind={svc.kind}>{svc.kind === 'local' ? 'LOCAL' : svc.kind === 'partial' ? 'FREE*' : 'FREE'}</em>
            </span>
            <span className="fx-svc-quota">{svc.quota}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
