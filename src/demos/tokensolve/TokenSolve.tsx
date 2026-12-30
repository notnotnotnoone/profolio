import { useRef } from 'react'
import { useStage } from '../useStage'
import { mountSolve } from './story'
import './tokensolve.css'

/** TokenSolve's stage: leftover plan against an unsolved problem, told as a line climbing through a brick wall. */
export function TokenSolve() {
  const root = useRef<HTMLDivElement>(null)
  useStage(root, mountSolve)
  // The story writes the words and buttons itself: they change with the picture, not with React.
  return <div ref={root} className="tsv" data-mood="blue" tabIndex={-1} />
}
