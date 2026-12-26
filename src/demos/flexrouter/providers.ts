export type FreeTierService = {
  id: string
  name: string
  /** The free limit in plain words; set for the providers in the picture. */
  limit?: string
}

export const FREE_TIER_SERVICES: FreeTierService[] = [
  { id: 'groq', name: 'Groq', limit: 'about 1,000 requests a day' },
  { id: 'cerebras', name: 'Cerebras' },
  { id: 'googleai', name: 'Google AI Studio', limit: '20 Gemini requests a day' },
  { id: 'openrouter', name: 'OpenRouter' },
  { id: 'mistral', name: 'Mistral', limit: 'about 1 request a second' },
  { id: 'nvidia', name: 'NVIDIA NIM' },
  { id: 'llm7', name: 'LLM7.io', limit: 'free models only' },
  { id: 'ollama', name: 'Ollama' },
  { id: 'sambanova', name: 'SambaNova' },
  { id: 'siliconflow', name: 'SiliconFlow' },
]

const limitOf = (id: string) => FREE_TIER_SERVICES.find((s) => s.id === id)!.limit!

/** The four in the picture, in the order the shader stacks their strands. */
export const PROVIDERS = [
  { id: 'googleai', color: '#22D3EE' },
  { id: 'groq', color: '#19E3A0' },
  { id: 'llm7', color: '#9A6BFF' },
  { id: 'mistral', color: '#FFB224' },
].map((p) => ({ ...p, limit: limitOf(p.id) }))

/** "Cerebras, OpenRouter, ... and SiliconFlow": every preset that is not in the picture. */
export const OTHER_SERVICES = (() => {
  const names = FREE_TIER_SERVICES.filter((s) => !s.limit).map((s) => s.name)
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
})()
