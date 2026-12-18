import { describe, expect, it, vi } from 'vitest'
import {
  booksOf,
  distOf,
  siteRunAfterPick,
  siteShownOf,
  siteWordsOf,
  type SiteRun,
} from './siteModel'

const DONE: SiteRun = {
  at: 'done',
  unseen: false,
  folder: 'Sites',
  summary: { books: 3, files: 214, bytes: 48.2 * 1024 * 1024 },
}

const failed = (code: Extract<SiteRun, { at: 'fail' }>['code']): SiteRun => ({
  at: 'fail',
  unseen: false,
  code,
  folder: 'Family',
})

describe('booksOf', () => {
  it('the book alone, with others, past three counted', () => {
    expect(booksOf('Lake', [])).toBe('“Lake” as it is now.')
    expect(booksOf('Lake', ['Ruby'])).toBe(
      '“Lake” as it is now, with 1 book saved there before: Ruby.',
    )
    expect(booksOf('Lake', ['A', 'B', 'C'])).toBe(
      '“Lake” as it is now, with 3 books saved there before: A, B, C.',
    )
    expect(booksOf('Lake', ['A', 'B', 'C', 'D', 'E'])).toBe(
      '“Lake” as it is now, with 5 books saved there before: A, B, C and 2 more.',
    )
  })
})

describe('siteRunAfterPick (round 98 M293)', () => {
  it('an end a folder chosen since answered is rest', () => {
    const fail = failed('not-our-export')
    expect(siteRunAfterPick(fail, fail)).toStrictEqual({ at: 'rest' })
    expect(siteRunAfterPick(DONE, DONE)).toStrictEqual({ at: 'rest' })
  })

  it('a later end, an end with no pick and a run going on stand', () => {
    const fail = failed('not-our-export')
    const again = failed('not-our-export')
    expect(siteRunAfterPick(again, fail)).toBe(again)
    expect(siteRunAfterPick(fail, null)).toBe(fail)
    const run: SiteRun = { at: 'run', pct: 5, percent: 5, phase: 'render' }
    expect(siteRunAfterPick(run, run)).toBe(run)
  })
})

describe('siteShownOf', () => {
  it('rest, run with its step, done', () => {
    expect(siteShownOf({ at: 'rest' })).toEqual({ at: 'rest' })
    expect(
      siteShownOf({ at: 'run', pct: 40, percent: 40, phase: 'render' }),
    ).toEqual({ at: 'run', pct: 40, step: 'Rendering pages' })
    expect(
      siteShownOf({ at: 'run', pct: 1, percent: 1, phase: 'prepare' }),
    ).toMatchObject({ step: 'Preparing photos' })
    expect(
      siteShownOf({ at: 'run', pct: 90, percent: 90, phase: 'write' }),
    ).toMatchObject({ step: 'Writing files' })
    expect(siteShownOf(DONE)).toEqual({ at: 'done' })
  })

  it('each failure: its sentence with the folder’s name; another program’s folder asks for another (SE05, SE06)', () => {
    expect(siteShownOf(failed('not-our-export'))).toEqual({
      at: 'fail',
      reason:
        'The folder dist in “Family” is not a Polka website, so it was left as it is. Choose another folder.',
      foreign: true,
    })
    expect(siteShownOf(failed('permission'))).toEqual({
      at: 'fail',
      reason:
        'Polka cannot write to “Family”. Allow access to the folder and try again.',
      foreign: false,
    })
    expect(siteShownOf(failed('quota'))).toEqual({
      at: 'fail',
      reason: 'The disk is full.',
      foreign: false,
    })
    expect(siteShownOf(failed('unknown'))).toEqual({
      at: 'fail',
      reason: 'Something went wrong while the website was written.',
      foreign: false,
    })
  })
})

describe('siteWordsOf', () => {
  it('a folder chosen: its name and dist, no path; the books', () => {
    const W = siteWordsOf('Lake', 'Sites', ['Ruby'], { at: 'rest' })
    expect(W.into).toBe(
      'Goes into Sites/dist and replaces the website saved there.',
    )
    expect(W.books).toBe(
      '“Lake” as it is now, with 1 book saved there before: Ruby.',
    )
    expect(W.done).toBe('')
    expect(W.pick).toBe('Choose folder…')
  })

  it('a done run: what was written where, how to look at it (SE04)', () => {
    const W = siteWordsOf('Lake', 'Other', [], DONE)
    expect(W.done).toBe('3 books, 214 files, 48.2 MB in Sites/dist')
    expect(W.status.done).toBe('The website is in Sites/dist')
    expect(W.serve).toBe(
      'A browser opens it from a web server. On this computer, in the folder Sites, for example:',
    )
    expect(W.command).toBe('npx serve dist')
  })

  it('no folder: nothing named', () => {
    expect(siteWordsOf('Lake', null, [], { at: 'rest' }).into).toBe(
      'Goes into /dist and replaces the website saved there.',
    )
    expect(distOf('X')).toBe('X/dist')
  })
})

describe('the module as loaded', () => {
  it('names the website’s folder from its first load', async () => {
    vi.resetModules()
    const fresh = await import('./siteModel')
    expect(fresh.distOf('Sites')).toBe('Sites/dist')
  })
})
