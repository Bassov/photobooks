import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { captionPhoto, photoCaption } from './photoActions'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      assets: { a: {} },
      gallery: ['a'],
      spreads: [
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({ id: 'photo', assetId: 'a', caption: 'Old' }),
            makeFrame({ id: 'bare', z: 1 }),
            makeFrame({ id: 'text', kind: 'text', caption: 'Words', z: 2 }),
          ],
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  resetBookStore()
})

describe('photoCaption', () => {
  it('reads the photo frame’s caption; none, a text frame or a missing one read empty', () => {
    expect(photoCaption({ spreadId: 's1', frameId: 'photo' })).toBe('Old')
    expect(photoCaption({ spreadId: 's1', frameId: 'bare' })).toBe('')
    expect(photoCaption({ spreadId: 's1', frameId: 'text' })).toBe('')
    expect(photoCaption({ spreadId: 's1', frameId: 'gone' })).toBe('')
    expect(photoCaption({ spreadId: 'nope', frameId: 'photo' })).toBe('')
  })
})

describe('captionPhoto', () => {
  it('keeps the trimmed text as its own step; two captions are two steps', () => {
    captionPhoto({ spreadId: 's1', frameId: 'photo' }, '  New ')
    captionPhoto({ spreadId: 's1', frameId: 'bare' }, 'Other')
    const frames = getBookStoreSnapshot().book.spreads[0]?.frames ?? []
    expect(frames.find((f) => f.id === 'photo')?.caption).toBe('New')
    expect(frames.find((f) => f.id === 'bare')?.caption).toBe('Other')
    expect(getHistorySnapshot().undoLabel).toBe('Edit caption')
    undoBook()
    const after = getBookStoreSnapshot().book.spreads[0]?.frames ?? []
    expect(after.find((f) => f.id === 'bare')?.caption).toBeUndefined()
    expect(after.find((f) => f.id === 'photo')?.caption).toBe('New')
  })
})
