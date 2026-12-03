'use client'

import { useEffect, useState } from 'react'

/** Live match for a CSS media query; null until the first client render. */
export function useMediaQuery(query: string): boolean | null {
  const [match, setMatch] = useState<boolean | null>(null)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const update = () => setMatch(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [query])
  return match
}
