import { sha256HexSync } from './sha256Sync'

/**
 * SHA-256 hex of a string, memoized by the string. Past `max` entries the
 * oldest-inserted one is dropped (a hit does not refresh it). The cap is a
 * parameter so tests can fill a small memo instead of a production-sized one.
 */
export function createDigestMemo(max: number): (text: string) => string {
  const digests = new Map<string, string>()
  return (text) => {
    const known = digests.get(text)
    if (known !== undefined) {
      return known
    }
    const digest = sha256HexSync(text)
    if (digests.size >= max) {
      for (const oldest of digests.keys()) {
        digests.delete(oldest)
        break
      }
    }
    digests.set(text, digest)
    return digest
  }
}
