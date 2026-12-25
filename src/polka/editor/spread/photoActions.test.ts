import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import {
  captionPhoto,
  photoCaption,
  photoZoom,
  removePhoto,
  rotatePhoto,
  zoomPhoto,
} from './photoActions'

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

const PHOTO = { spreadId: 's1', frameId: 'photo' }
const BARE = { spreadId: 's1', frameId: 'bare' }

function frame(id: string) {
  return getBookStoreSnapshot().book.spreads[0]?.frames.find((f) => f.id === id)
}

describe('photoZoom / zoomPhoto', () => {
  it('reads 100 with no crop and the crop zoom in whole percent', () => {
    expect(photoZoom(PHOTO)).toBe(100)
    expect(photoZoom({ spreadId: 's1', frameId: 'gone' })).toBe(100)
    zoomPhoto(PHOTO, 163.4, 'a')
    expect(photoZoom(PHOTO)).toBe(163)
    zoomPhoto(PHOTO, 163.6, 'a')
    expect(photoZoom(PHOTO)).toBe(164)
    expect(getHistorySnapshot().undoLabel).toBe('Crop')
  })

  it('a drag of the slider is one step; an empty frame takes no zoom', () => {
    zoomPhoto(PHOTO, 150, 'a')
    zoomPhoto(PHOTO, 200, 'a')
    zoomPhoto(BARE, 200, 'a')
    expect(frame('bare')?.crop).toBeUndefined()
    undoBook()
    expect(frame('photo')?.crop).toBeUndefined()
    expect(getHistorySnapshot().undoLabel).toBeNull()
  })

  it('two drags (two keys) are two steps: Undo takes back the second only', () => {
    zoomPhoto(PHOTO, 150, 'a')
    zoomPhoto(PHOTO, 200, 'b')
    undoBook()
    expect(photoZoom(PHOTO)).toBe(150)
    undoBook()
    expect(frame('photo')?.crop).toBeUndefined()
  })
})

describe('rotatePhoto', () => {
  it('turns the photo a quarter clockwise, each turn its own step `Rotate photo`', () => {
    rotatePhoto(PHOTO)
    expect(frame('photo')?.crop?.quarterTurns).toBe(1)
    rotatePhoto(PHOTO)
    expect(frame('photo')?.crop?.quarterTurns).toBe(2)
    expect(getHistorySnapshot().undoLabel).toBe('Rotate photo')
    undoBook()
    expect(frame('photo')?.crop?.quarterTurns).toBe(1)
  })

  it('a turn after a zoom is a step of its own; an empty frame is not turned', () => {
    zoomPhoto(PHOTO, 200, 'a')
    rotatePhoto(PHOTO)
    rotatePhoto(BARE)
    expect(frame('bare')?.crop).toBeUndefined()
    // a frame no longer there: nothing
    expect(() => {
      rotatePhoto({ spreadId: 's1', frameId: 'gone' })
      zoomPhoto({ spreadId: 's1', frameId: 'gone' }, 200, 'a')
    }).not.toThrow()
    undoBook()
    expect(photoZoom(PHOTO)).toBe(200)
  })
})

describe('removePhoto', () => {
  it('empties the frame in one step `Remove photo`', () => {
    removePhoto(PHOTO)
    expect(frame('photo')?.assetId).toBeUndefined()
    expect(getHistorySnapshot().undoLabel).toBe('Remove photo')
    undoBook()
    expect(frame('photo')?.assetId).toBe('a')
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
