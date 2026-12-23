import { describe, expect, it } from 'vitest'

import { tryCacheKeyFromAsset } from '../assets/cacheKey'
import { defaultCoverStyle } from '../core/cover'
import { makeBook } from '../core/testing/fixtures'
import { bookSummaryFromBook } from './bookSummary'

const asset = {
  sourceRootId: 'root-1',
  relativePath: 'a/fog.jpg',
  byteSize: 10,
  mtimeMs: 20,
}

describe('bookSummaryFromBook cover', () => {
  it('exposes the cover-front cache key and crop center', () => {
    const book = makeBook({
      assets: { a1: asset },
      gallery: ['a1'],
      cover: {
        style: defaultCoverStyle(),
        front: {
          text: 'T',
          assetId: 'a1',
          crop: { zoom: 1, center: { x: 0.3, y: 0.4 } },
        },
        spine: { text: '' },
        back: { text: '' },
      },
    })
    const summary = bookSummaryFromBook(book)
    expect(summary.coverCacheKey).toBe(tryCacheKeyFromAsset(asset))
    expect(summary.coverCenter).toEqual({ x: 0.3, y: 0.4 })
  })

  it('carries the Cover screen’s crop: coverCropMove on the trim at the photo’s turned ratio', () => {
    const front = (crop: { zoom: number; center: { x: number; y: number } }) =>
      makeBook({
        settings: { trim: { widthMm: 160, heightMm: 240 } },
        assets: {
          a1: { ...asset, widthPx: 3000, heightPx: 2000, orientation: 6 },
        },
        cover: {
          style: defaultCoverStyle(),
          front: { text: 'T', assetId: 'a1', crop },
          spine: { text: '' },
          back: { text: '' },
        },
      })
    // EXIF 6 stands the 3:2 photo 2:3 on the 2:3 trim: 200 % at x 0.25 moves its middle half the place right
    const zoomed = front({ zoom: 2, center: { x: 0.25, y: 0.5 } })
    expect(bookSummaryFromBook(zoomed).coverCrop).toEqual({
      zoom: 200,
      x: 0.5,
      y: 0,
      turn: 0,
    })
    // as placed: none
    const placed = front({ zoom: 1, center: { x: 0.5, y: 0.5 } })
    expect('coverCrop' in bookSummaryFromBook(placed)).toBe(false)
    // no size: a bare plate's 4:3, whose window on the 2:3 trim is a quarter of its width at 200 %
    const off = { zoom: 2, center: { x: 0.4, y: 0.5 } }
    expect(bookSummaryFromBook(front(off)).coverCrop?.x).toBeCloseTo(0.2, 9)
    const unsized = makeBook({ ...front(off), assets: { a1: asset } })
    expect(bookSummaryFromBook(unsized).coverCrop?.x).toBeCloseTo(0.4, 9)
  })

  it('omits the center without a crop and everything without identity', () => {
    const noCrop = makeBook({
      assets: { a1: asset },
      cover: {
        style: defaultCoverStyle(),
        front: { text: 'T', assetId: 'a1' },
        spine: { text: '' },
        back: { text: '' },
      },
    })
    const withKey = bookSummaryFromBook(noCrop)
    expect(withKey.coverCacheKey).toBeDefined()
    expect('coverCenter' in withKey).toBe(false)

    const noIdentity = makeBook({
      assets: { a1: {} },
      cover: {
        style: defaultCoverStyle(),
        front: { text: 'T', assetId: 'a1' },
        spine: { text: '' },
        back: { text: '' },
      },
    })
    const bare = bookSummaryFromBook(noIdentity)
    expect('coverCacheKey' in bare).toBe(false)
    expect('coverCenter' in bare).toBe(false)
  })
})
