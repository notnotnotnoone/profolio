export type RecordedEvent = {
  t: number
  provider: string
  model: string
  outcome: 'ok' | 'fail' | 'rerouted'
  from?: string
  ms: number
}

export type Recording = {
  recordedAt: string
  providers: string[]
  events: RecordedEvent[]
}
