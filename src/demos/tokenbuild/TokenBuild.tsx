import { useRef } from 'react'
import { useStage } from '../useStage'
import { mountBuild } from './story'
import './tokenbuild.css'

/** TokenBuild's stage: a dull page goes to bed, and a crew of agents hands back better ones. */
export function TokenBuild() {
  const root = useRef<HTMLDivElement>(null)
  useStage(root, mountBuild)
  // The story writes the pages, words and buttons itself.
  return <div ref={root} className="tbd" tabIndex={-1} />
}
