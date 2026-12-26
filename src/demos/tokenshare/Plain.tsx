/** Without WebGL: the same rows to the same scale, in plain HTML. */
import { PEOPLE, PINS, PLANS, WEEKS, type Tally } from './data'

type Props = {
  near: boolean
  plan: number
  year: Float32Array
  tally: Tally
  onZoom: (plan: number) => void
}

export function Plain({ near, plan, year, tally, onZoom }: Props) {
  if (!near)
    return (
      <ul className="tks-plain tks-plain--all" aria-hidden="true">
        {PEOPLE.map((p, r) => (
          // The tiles below are the keyboard's way in.
          <li key={p.name} onClick={() => onZoom(r)}>
            <span>{p.name}</span>
            <div>
              {PEOPLE.map((q, k) => (
                <i key={q.name} data-person={q.name} style={{ width: `${(tally.used[r][k] / WEEKS) * 100}%`, background: q.color, order: k === r ? 0 : 1 }} />
              ))}
            </div>
          </li>
        ))}
      </ul>
    )
  const order = [plan, ...PEOPLE.map((_, k) => k).filter((k) => k !== plan)]
  return (
    <div className="tks-plain tks-plain--one" aria-hidden="true">
      <div>
        {Array.from({ length: WEEKS }, (_, i) => (
          <span key={i}>
            {order.map((k) => (
              <i key={k} style={{ height: `${year[(plan * WEEKS + i) * PLANS + k] * 100}%`, background: PEOPLE[k].color }} />
            ))}
          </span>
        ))}
      </div>
      {plan === 0 && (
        <ul>
          {PINS.map(([week, title, what]) => (
            <li key={week}>
              <b>{title}</b> {what}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
