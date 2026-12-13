export const BOOT_MIN_MS = 1200
export const BOOT_CAP_MS = 2500
export const BOOT_STORAGE_KEY = 'nnn.booted'

export function shouldSkipBoot(o: { seenThisSession: boolean; reducedMotion: boolean }): boolean {
  return o.seenThisSession || o.reducedMotion
}

export function bootDoneAt(o: { startedAt: number; readyAt: number | null; now: number }): boolean {
  const elapsed = o.now - o.startedAt
  return elapsed >= BOOT_CAP_MS || (elapsed >= BOOT_MIN_MS && o.readyAt !== null)
}
