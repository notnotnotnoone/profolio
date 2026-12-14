export const STUDIO0_OBJECT_TYPES = [
  { kind: 'run', name: 'Run', role: 'range stepper', color: '#ff9f2e' },
  { kind: 'countdown', name: 'Countdown', role: 'due clock', color: '#ff9f2e' },
  { kind: 'habit', name: 'Habit', role: '14d streak grid', color: '#ffd23f' },
  { kind: 'steps', name: 'Steps', role: 'weighted checklist', color: '#3ba8ff' },
  { kind: 'drill', name: 'Drill', role: 'flashcard deck', color: '#3ba8ff' },
  { kind: 'bring', name: 'Bring', role: 'pack list', color: '#1fd1e8' },
  { kind: 'focus', name: 'Focus', role: 'session timer', color: '#ff9f2e' },
  { kind: 'quest', name: 'Quest', role: 'milestone DAG', color: '#a452ff' },
  { kind: 'waiting', name: 'Waiting', role: 'blocked tracker', color: '#ffd23f' },
  { kind: 'ping', name: 'Ping', role: 'tap-erase card', color: '#3ed46b' },
  { kind: 'cas', name: 'CAS Dish', role: 'C·A·S hours', color: '#18c9a8' },
] as const

export function ObjectTypesList() {
  return (
    <section className="s0-obj-card" aria-label="Task object types">
      <h3 className="s0-obj-head">Coded Task Objects ({STUDIO0_OBJECT_TYPES.length})</h3>
      <ul className="s0-obj-list">
        {STUDIO0_OBJECT_TYPES.map((obj) => (
          <li key={obj.kind} className="s0-obj-item" data-kind={obj.kind}>
            <i className="s0-obj-pip" style={{ background: obj.color }} aria-hidden="true" />
            <code className="s0-obj-kind">{obj.kind}</code>
            <span className="s0-obj-role">{obj.role}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
