import { useEffect, useState } from 'react'

// Tailwind's `sm` breakpoint (640px) by default. Used where a page needs to
// render two structurally different layouts (not just hide/show via CSS) —
// e.g. the Pipeline board, where mounting both the desktop multi-column and
// mobile single-column layouts at once would register duplicate dnd-kit
// droppable ids.
export function useIsMobile(breakpoint = 640) {
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < breakpoint)

  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`)
    const handler = () => setIsMobile(mql.matches)
    handler()
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [breakpoint])

  return isMobile
}
