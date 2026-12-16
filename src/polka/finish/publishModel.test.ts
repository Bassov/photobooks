import { describe, expect, it, vi } from 'vitest'
import type {
  PublishFailure,
  PublishSummary,
} from '../../editor/publish/publishText'
import type { HostingSummary } from '../../publish/credentials'
import {
  countsOf,
  failReason,
  hasHosting,
  hostOf,
  publishShownOf,
  publishStep,
  publishWordsOf,
  withoutScheme,
  type PublishRun,
} from './publishModel'

const HOSTING: HostingSummary = {
  accountId: 'a',
  bucket: 'thailand-books',
  accessKeyTail: 'k',
  publicBaseUrl: 'https://photos.example.com',
  status: null,
}

const SUMMARY: PublishSummary = {
  uploaded: 14,
  bytes: 3.2 * 1024 * 1024,
  removed: 0,
  unchanged: 186,
}

const fail = (failure: Partial<PublishFailure>): PublishRun => ({
  at: 'fail',
  unseen: false,
  failure: { code: 'other', message: '', sent: 0, total: 0, ...failure },
})

const failure = (f: Partial<PublishFailure>): PublishFailure => ({
  code: 'other',
  message: '',
  sent: 0,
  total: 0,
  ...f,
})

const DONE: PublishRun = {
  at: 'done',
  unseen: false,
  summary: SUMMARY,
  bookUrl: 'https://photos.example.com/books/lake/',
  homeUrl: 'https://photos.example.com/',
}

describe('hostOf, withoutScheme', () => {
  it('names the host; a value that is not an address stays', () => {
    expect(hostOf('https://photos.example.com/books')).toBe(
      'photos.example.com',
    )
    expect(hostOf('not a url')).toBe('not a url')
  })

  it('drops only the scheme', () => {
    expect(withoutScheme('https://photos.example.com/books/lake/')).toBe(
      'photos.example.com/books/lake/',
    )
    expect(withoutScheme('http://x.dev/a')).toBe('x.dev/a')
    expect(withoutScheme('photos.example.com/a')).toBe('photos.example.com/a')
    expect(withoutScheme('x.dev/go?to=https://y.dev')).toBe(
      'x.dev/go?to=https://y.dev',
    )
  })
})

describe('the module as loaded', () => {
  it('holds the steps and the four reasons Settings fixes from its first load', async () => {
    vi.resetModules()
    const fresh = await import('./publishModel')
    expect(fresh.publishStep('finish')).toBe('Finishing')
    expect(fresh.publishShownOf(fail({ code: 'denied' }), 'b')).toMatchObject({
      inSettings: true,
    })
    expect(fresh.publishShownOf(fail({ code: 'offline' }), 'b')).toMatchObject({
      inSettings: false,
    })
  })
})

describe('publishStep', () => {
  it('says each step in the website’s words; none yet is preparing', () => {
    expect(publishStep(undefined)).toBe('Preparing web images')
    expect(publishStep('prepare')).toBe('Preparing web images')
    expect(publishStep('render')).toBe('Rendering pages')
    expect(publishStep('upload')).toBe('Uploading changed files')
    expect(publishStep('finish')).toBe('Finishing')
  })
})

describe('failReason', () => {
  it('timeout: no answer, and with files sent both sentences (IP06)', () => {
    expect(failReason(failure({ code: 'timeout' }), 'b')).toBe(
      'Cloudflare did not answer in 30 seconds.',
    )
    expect(
      failReason(failure({ code: 'timeout', sent: 12, total: 40 }), 'b'),
    ).toBe(
      'Cloudflare did not answer in 30 seconds. 12 of 40 files went up; trying again sends the rest.',
    )
  })

  it('other: the host’s own answer, from the worker’s message', () => {
    expect(
      failReason(
        failure({
          message: 'Cloudflare answered 503 SlowDown. Please retry.',
          status: 503,
        }),
        'b',
      ),
    ).toBe('Cloudflare answered 503 SlowDown.')
    expect(
      failReason(
        failure({ message: 'Cloudflare answered 500 InternalError.' }),
        'b',
      ),
    ).toBe('Cloudflare answered 500 InternalError.')
    expect(failReason(failure({ message: 'boom', status: 502 }), 'b')).toBe(
      'Cloudflare answered 502.',
    )
    expect(failReason(failure({ message: 'boom' }), 'b')).toBe(
      'Something went wrong.',
    )
    // only the worker's own sentence, at its start, is the host's answer
    expect(
      failReason(
        failure({
          message: 'x Cloudflare answered 503 SlowDown. y',
          status: 503,
        }),
        'b',
      ),
    ).toBe('Cloudflare answered 503.')
  })

  it('offline, build, other: the files sent follow', () => {
    expect(failReason(failure({ code: 'offline' }), 'b')).toBe(
      'This computer is offline. Connect to the internet and try again.',
    )
    expect(
      failReason(failure({ code: 'offline', sent: 3, total: 9 }), 'b'),
    ).toBe(
      'This computer is offline. Connect to the internet and try again. 3 of 9 files went up; trying again sends the rest.',
    )
    expect(failReason(failure({ code: 'build' }), 'b')).toBe(
      'Something went wrong while the site was prepared.',
    )
    expect(
      failReason(
        failure({
          message: 'Cloudflare answered 503 SlowDown. x',
          sent: 1,
          total: 2,
        }),
        'b',
      ),
    ).toBe(
      'Cloudflare answered 503 SlowDown. 1 of 2 files went up; trying again sends the rest.',
    )
  })

  it('the four reasons Settings fixes, with the bucket’s name, never the files sent (IP07)', () => {
    expect(failReason(failure({ code: 'key', sent: 2, total: 4 }), 'b')).toBe(
      'Cloudflare does not recognise the key. It may have been deleted or replaced.',
    )
    expect(failReason(failure({ code: 'cors' }), 'b')).toBe(
      'Cloudflare blocked the upload from this page. Check the CORS policy of the bucket.',
    )
    expect(failReason(failure({ code: 'denied' }), 'thailand-books')).toBe(
      'The key cannot write to “thailand-books”. Give it Object Read and Write on this bucket.',
    )
    expect(failReason(failure({ code: 'bucket' }), 'thailand-books')).toBe(
      'There is no bucket “thailand-books” in this account.',
    )
  })
})

describe('hasHosting', () => {
  it('needs a summary and a last run that found one', () => {
    expect(hasHosting(null, { at: 'rest' })).toBe(false)
    expect(hasHosting(HOSTING, { at: 'rest' })).toBe(true)
    expect(hasHosting(HOSTING, fail({ code: 'unconnected' }))).toBe(false)
    expect(hasHosting(HOSTING, fail({ code: 'key' }))).toBe(true)
  })
})

describe('publishShownOf', () => {
  it('rest, run with its step, done', () => {
    expect(publishShownOf({ at: 'rest' }, 'b')).toEqual({ at: 'rest' })
    expect(
      publishShownOf(
        {
          at: 'run',
          pct: 64,
          percent: 64,
          phase: 'upload',
          done: 3,
          total: 9,
        },
        'b',
      ),
    ).toEqual({ at: 'run', pct: 64, step: 'Uploading changed files' })
    expect(publishShownOf(DONE, 'b')).toEqual({ at: 'done' })
  })

  it('a run that ended unconnected is the card at rest (IP01)', () => {
    expect(publishShownOf(fail({ code: 'unconnected' }), 'b')).toEqual({
      at: 'rest',
    })
  })

  it('a failure: its reason, and Settings for the key’s four', () => {
    expect(publishShownOf(fail({ code: 'offline' }), 'b')).toEqual({
      at: 'fail',
      reason:
        'This computer is offline. Connect to the internet and try again.',
      inSettings: false,
    })
    for (const code of ['key', 'denied', 'bucket', 'cors'] as const) {
      expect(publishShownOf(fail({ code }), 'b')).toMatchObject({
        at: 'fail',
        inSettings: true,
      })
    }
    for (const code of ['timeout', 'other', 'build'] as const) {
      expect(publishShownOf(fail({ code }), 'b')).toMatchObject({
        inSettings: false,
      })
    }
  })
})

describe('countsOf', () => {
  it('what went up, the size as the kit prints it', () => {
    expect(countsOf(SUMMARY)).toBe(
      '14 changed files uploaded, 3.2 MB. 186 were already up to date.',
    )
  })

  it('today’s sentence about the files removed follows', () => {
    expect(countsOf({ ...SUMMARY, removed: 2, removedFrom: 'Lake' })).toBe(
      '14 changed files uploaded, 3.2 MB. 186 were already up to date. 2 removed from “Lake”.',
    )
    expect(countsOf({ ...SUMMARY, removed: 1 })).toBe(
      '14 changed files uploaded, 3.2 MB. 186 were already up to date. 1 removed.',
    )
    expect(countsOf({ ...SUMMARY, removed: 1, removedFrom: '' })).toMatch(
      / 1 removed\.$/,
    )
  })
})

describe('publishWordsOf', () => {
  it('where the book goes or already is, on the hosting’s host', () => {
    const W = publishWordsOf('Lake', HOSTING, { at: 'rest' })
    expect(W.line).toBe('“Lake” goes to photos.example.com')
    expect(W.online).toBe(
      '“Lake” is at photos.example.com. Publishing again sends what changed.',
    )
    expect(W.address).toBe('')
    expect(W.counts).toBe('')
    expect(W.go).toBe('Publish')
  })

  it('a done run: the address without its scheme, the counts', () => {
    const W = publishWordsOf('Lake', HOSTING, DONE)
    expect(W.address).toBe('photos.example.com/books/lake/')
    expect(W.counts).toBe(
      '14 changed files uploaded, 3.2 MB. 186 were already up to date.',
    )
  })

  it('no hosting: no host named', () => {
    expect(publishWordsOf('Lake', null, { at: 'rest' }).line).toBe(
      '“Lake” goes to ',
    )
  })
})
