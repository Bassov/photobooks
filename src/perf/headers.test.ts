import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BASE } from '../polka/kitSample'

const HEADER_SNIPPETS = [
  'Cross-Origin-Opener-Policy: same-origin',
  'Cross-Origin-Embedder-Policy: credentialless',
] as const

const contents = readFileSync(
  resolve(import.meta.dirname, '../../public/_headers'),
  'utf8',
)

/** The sources of one CSP directive, in file order. */
function directive(name: string): string[] {
  const csp = /^\s*Content-Security-Policy:\s*(.+?)\s*$/m.exec(contents)?.[1]
  const found = csp
    ?.split(';')
    .map((part) => part.trim().split(/\s+/))
    .find(([head]) => head === name)
  return found?.slice(1) ?? []
}

describe('isolation headers', () => {
  it('public/_headers declares COOP and COEP for all paths', () => {
    for (const snippet of HEADER_SNIPPETS) {
      expect(contents).toContain(snippet)
    }
  })

  it('connect-src adds exactly the sample origin, nothing wider', () => {
    // 'self' and the R2 buckets came before; the sample trip adds one origin
    // (Designer Spec rd-prod-w1 §9 P08a), read from the kit's address.
    expect(directive('connect-src')).toEqual([
      "'self'",
      'https://*.r2.cloudflarestorage.com',
      new URL(BASE).origin,
    ])
    expect(new URL(BASE).origin).toMatch(/^https:\/\/[a-z0-9.-]+$/)
  })
})
