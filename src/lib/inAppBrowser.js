// Messenger/Facebook's in-app browser (and similar embedded webviews) often
// silently no-ops a Blob download or navigator.share call instead of
// throwing a catchable error — there's nothing to "catch and show an error
// for" after the fact. Detecting this ahead of time lets the UI tell the
// client honestly that they need a real browser, instead of a Download
// button that looks like it worked but didn't.
const IN_APP_BROWSER_PATTERN = /FBAN|FBAV|FB_IAB|FBSV|FBMD|MessengerForiOS/i

export function isInAppBrowser() {
  if (typeof navigator === 'undefined') return false
  return IN_APP_BROWSER_PATTERN.test(navigator.userAgent ?? '')
}

/** Copies `text` to the clipboard, falling back to execCommand for webviews that restrict the Clipboard API. */
export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // fall through to the execCommand fallback below
    }
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.left = '-9999px'
  document.body.appendChild(textarea)
  textarea.focus()
  textarea.select()
  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {
    // copied stays false
  }
  document.body.removeChild(textarea)
  return copied
}
