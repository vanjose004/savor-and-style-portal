import { useEffect } from 'react'

// Module-level (not per-hook-instance) so two modals open at once share one
// counter — the background only unlocks once the LAST one closes, and the
// original styles are only captured/restored once, on the very first lock
// and the very last unlock.
let lockCount = 0
let originalHtmlOverflow = ''
let originalBodyOverflow = ''
let originalBodyPaddingRight = ''

function lockScroll() {
  if (lockCount === 0) {
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    originalHtmlOverflow = document.documentElement.style.overflow
    originalBodyOverflow = document.body.style.overflow
    originalBodyPaddingRight = document.body.style.paddingRight

    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      const currentPaddingRight = parseFloat(window.getComputedStyle(document.body).paddingRight) || 0
      document.body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`
    }
  }
  lockCount += 1
}

function unlockScroll() {
  lockCount = Math.max(0, lockCount - 1)
  if (lockCount === 0) {
    document.documentElement.style.overflow = originalHtmlOverflow
    document.body.style.overflow = originalBodyOverflow
    document.body.style.paddingRight = originalBodyPaddingRight
  }
}

/**
 * Locks page scroll (html + body) for as long as `active` is true. Ref-
 * counted at module scope, so a modal opened on top of another modal
 * doesn't prematurely unlock the background when the first one it closes —
 * only the last active lock restores the original styles. Compensates for
 * the vanished scrollbar with body padding so the page doesn't shift width
 * when the lock engages.
 */
export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined
    lockScroll()
    return () => unlockScroll()
  }, [active])
}
