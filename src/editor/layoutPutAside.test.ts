import { afterEach, describe, expect, it } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import {
  forgetPutAside,
  putAsideOn,
  putBackKey,
  putBackPlan,
  rememberPutAside,
} from './layoutPutAside'

afterEach(forgetPutAside)

/** Spread `s1` with `frames` (`[frameId, assetId?]`), photos `a`, `b`, `c` in the gallery. */
const bookOf = (...frames: (readonly [string, string?])[]) =>
  makeBook({
    assets: { a: {}, b: {}, c: {} },
    gallery: ['a', 'b', 'c'],
    spreads: [
      makeSpread({
        id: 's1',
        frames: frames.map(([id, assetId]) =>
          makeFrame({ id, ...(assetId === undefined ? {} : { assetId }) }),
        ),
      }),
      makeSpread({ id: 's2', frames: [makeFrame({ id: 'o', assetId: 'c' })] }),
    ],
  })

describe('putBackPlan', () => {
  it('the photos still in the tray go into the empty photo frames, in order', () => {
    const book = bookOf(['f1', 'a'], ['f2'], ['f3'])
    expect(putBackPlan(book, 's1', ['c', 'b'])).toEqual([
      { frameId: 'f2', assetId: 'b' },
    ])
  })

  it('no more photos than empty frames; text frames take none', () => {
    const book = makeBook({
      assets: { a: {}, b: {} },
      gallery: ['a', 'b'],
      spreads: [
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({ id: 't', kind: 'text' }),
            makeFrame({ id: 'e' }),
          ],
        }),
      ],
    })
    expect(putBackPlan(book, 's1', ['a', 'b'])).toEqual([
      { frameId: 'e', assetId: 'a' },
    ])
    expect(putBackPlan(book, 'gone', ['a'])).toEqual([])
  })
})

describe('rememberPutAside', () => {
  it('keeps the photos a change sent to the tray, then the older ones still there', () => {
    rememberPutAside(
      bookOf(['f1', 'a'], ['f2', 'b']),
      bookOf(['f1', 'a']),
      's1',
    )
    expect(putAsideOn('s1')).toEqual(['b'])
    rememberPutAside(bookOf(['f1', 'a']), bookOf(), 's1')
    expect(putAsideOn('s1')).toEqual(['a', 'b'])
    // `b` placed again: only `a` stays aside; none left: the spread forgets
    rememberPutAside(bookOf(), bookOf(['f1', 'b']), 's1')
    expect(putAsideOn('s1')).toEqual(['a'])
    rememberPutAside(bookOf(), bookOf(['f1', 'a'], ['f2', 'b']), 's1')
    expect(putAsideOn('s1')).toEqual([])
  })

  it('a photo put aside twice is kept once; another spread’s photos are not this one’s', () => {
    const two = bookOf(['f1', 'a'], ['f2', 'b'])
    rememberPutAside(two, bookOf(['f1', 'a']), 's1')
    rememberPutAside(two, bookOf(['f1', 'a']), 's1')
    expect(putAsideOn('s1')).toEqual(['b'])
    // `c` leaves spread s2 at the same time: s1 does not take it
    const withoutC = {
      ...bookOf(['f1', 'a']),
      spreads: bookOf(['f1', 'a']).spreads.map((s) =>
        s.id === 's2' ? { ...s, frames: [] } : s,
      ),
    }
    rememberPutAside(two, withoutC, 's1')
    expect(putAsideOn('s1')).toEqual(['b'])
    expect(putAsideOn('s2')).toEqual([])
  })

  it('forgetting clears every spread', () => {
    rememberPutAside(bookOf(['f1', 'a']), bookOf(), 's1')
    expect(putAsideOn('s1')).toEqual(['a'])
    forgetPutAside()
    expect(putAsideOn('s1')).toEqual([])
  })
})

describe('putBackKey', () => {
  it('is a new key for every change, counting up', () => {
    const first = putBackKey('s1')
    const next = putBackKey('s1')
    expect(first).toMatch(/^layout-put-back:s1:\d+$/)
    expect(Number(next.split(':').pop())).toBe(
      Number(first.split(':').pop()) + 1,
    )
  })
})
