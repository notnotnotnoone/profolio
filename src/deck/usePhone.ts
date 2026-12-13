import { useEffect, useState } from 'react'

export const PHONE_QUERY = '(max-width: 767px)'

/** Live check, safe where matchMedia is missing (jsdom, SSR). */
export const isPhone = (): boolean => window.matchMedia?.(PHONE_QUERY).matches ?? false

export function usePhone(): boolean {
  const [phone, setPhone] = useState(isPhone)
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_QUERY)
    if (!mq) return
    const on = () => setPhone(mq.matches)
    on()
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return phone
}
