import type { LinkSlot } from '../data/projects'

/** A link slot. Without an href it renders a dimmed, non-clickable label in the same place. */
export function LinkButton({ slot, kind }: { slot: LinkSlot; kind: 'primary' | 'repo' }) {
  const cls = `link-btn link-btn--${kind}`
  return slot.href ? (
    <a className={cls} href={slot.href} target="_blank" rel="noreferrer">
      {slot.label}
    </a>
  ) : (
    <span className={`${cls} link-btn--off`} aria-disabled="true">
      {slot.label}
    </span>
  )
}
