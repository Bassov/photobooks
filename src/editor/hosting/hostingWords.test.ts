import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HOSTING_MESSAGES } from '../hostingForm'
import {
  CHECK_WORDS,
  DISCOVER_WORDS,
  FORM_WORDS,
  SETUP_WORDS,
  setupWords,
} from './hostingWords'

const source = (path: string) =>
  readFileSync(join(process.cwd(), 'src', path), 'utf8')

const MARK = '\u0000'

/** A sentence or a template's literal parts, each found verbatim in `text` (a template: `${…}` between them). */
function copiedFrom(text: string, words: string | ((arg: string) => string)) {
  if (typeof words === 'string') return text.includes(words)
  const parts = words(MARK).split(MARK)
  const pattern = parts
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\$\\{[^}]+\\}')
  return new RegExp(pattern).test(text)
}

describe('hostingWords', () => {
  it('copies CheckCode other and the form fallback word for word', () => {
    const r2 = source('publish/r2Errors.ts')
    expect(copiedFrom(r2, CHECK_WORDS.other)).toBe(true)
    expect(copiedFrom(r2, CHECK_WORDS.otherAnswer)).toBe(true)
    expect(
      copiedFrom(source('editor/HostingSection.tsx'), CHECK_WORDS.notStored),
    ).toBe(true)
  })

  it('copies the form sentences the kit has no FORMAT for', () => {
    expect(FORM_WORDS).toEqual({
      jurisdiction: HOSTING_MESSAGES.jurisdiction,
      http: HOSTING_MESSAGES.http,
      siteAddress: HOSTING_MESSAGES.siteAddress,
    })
  })

  it('copies discover’s and runSetup’s sentences word for word', () => {
    const provision = source('publish/provision.ts')
    const r2 = source('publish/r2Errors.ts')
    for (const words of [
      DISCOVER_WORDS['token-rejected'],
      DISCOVER_WORDS['missing-permission'],
      DISCOVER_WORDS['no-account'],
      ...Object.values(SETUP_WORDS),
    ]) {
      expect(copiedFrom(provision, words), String(words)).toBe(true)
    }
    expect(copiedFrom(r2, DISCOVER_WORDS.offline)).toBe(true)
    expect(copiedFrom(r2, DISCOVER_WORDS.timeout)).toBe(true)
  })

  it('fills each setup sentence from the plan', () => {
    const plan = {
      host: 'books.basov.photo',
      bucket: 'pb-books-basov-photo',
      zone: { name: 'basov.photo' },
    }
    expect(setupWords('bucket-taken', plan)).toBe(
      'The bucket name pb-books-basov-photo is taken. Choose another address.',
    )
    expect(setupWords('zone-inactive', plan)).toBe(
      "basov.photo isn't active in Cloudflare yet. Try again when it is.",
    )
    expect(setupWords('dns-conflict', plan)).toMatch(
      /^books\.basov\.photo already points/,
    )
    expect(setupWords('storage', plan)).toBe(SETUP_WORDS.storage)
  })

  it('fails a sentence that is not in the source', () => {
    expect(copiedFrom('a b c', 'a c')).toBe(false)
    expect(copiedFrom('x ${y} z', (v) => `x ${v} q`)).toBe(false)
  })
})
