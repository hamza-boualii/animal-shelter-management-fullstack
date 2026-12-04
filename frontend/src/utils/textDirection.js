const ARABIC_CHAR_REGEX =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g
const LATIN_CHAR_REGEX = /[A-Za-z\u00C0-\u024F]/g
const STRONG_CHAR_REGEX =
  /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF])|([A-Za-z\u00C0-\u024F])/
const URL_REGEX = /https?:\/\/\S+/gi

/**
 * Determine writing direction ('rtl' or 'ltr') for a single chat message
 * based on its actual text content, handling mixed Arabic and Latin text.
 */
export function detectTextDirection(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return 'ltr'
  }

  const cleaned = text.replace(URL_REGEX, '')
  const arabicMatches = cleaned.match(ARABIC_CHAR_REGEX)
  const arabicCount = arabicMatches ? arabicMatches.length : 0

  if (arabicCount === 0) {
    return 'ltr'
  }

  const latinMatches = cleaned.match(LATIN_CHAR_REGEX)
  const latinCount = latinMatches ? latinMatches.length : 0

  if (latinCount === 0 || arabicCount > latinCount) {
    return 'rtl'
  }
  if (latinCount > arabicCount) {
    return 'ltr'
  }

  const firstStrong = cleaned.match(STRONG_CHAR_REGEX)
  return firstStrong?.[1] ? 'rtl' : 'ltr'
}
