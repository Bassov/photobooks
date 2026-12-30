/**
 * The state of a book on disk: a 53-bit hash and the length of the exact
 * `book.json` text an adapter last read or wrote. Two states are equal only
 * when the texts are (a hash collision aside), whatever wrote them: a byte
 * for byte copy of the folder is the same state, any other writer (another
 * computer, a cloud copy, another tab or browser) makes another one.
 */
export function bookTextState(text: string): string {
  // cyrb53 (public domain): two 32-bit lanes mixed into 53 bits.
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  const hash = 4294967296 * (2097151 & h2) + (h1 >>> 0)
  return `${String(text.length)}:${hash.toString(36)}`
}
