/** Unit tests assert the English copy; pin the fallback locale instead of
 * inheriting the developer machine's system language. */
if (typeof navigator !== 'undefined' && navigator.language !== 'en-US') {
  Object.defineProperty(navigator, 'language', { value: 'en-US', configurable: true })
}
