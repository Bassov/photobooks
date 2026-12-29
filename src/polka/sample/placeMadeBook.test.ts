import { afterEach, describe, expect, it } from 'vitest'
import type { Book } from '../../core'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  type AssetSessionMeta,
} from '../../editor/bookStore'
import {
  beginMaking,
  clearMaking,
  getMakingSnapshot,
} from '../../editor/session/makingStore'
import { placeMadeBook } from './placeMadeBook'

interface Photo {
  id: string
  name: string
  /** `'no record'`: the photo has no asset record (the fill leaves it out). */
  capturedAt?: string
}

/** The open book holds `photos` in its gallery (in this order), none placed. */
function bookOf(photos: readonly Photo[]): void {
  const sessionMeta = new Map<string, AssetSessionMeta>()
  const assets: Book['assets'] = {}
  for (const photo of photos) {
    if (photo.capturedAt !== 'no record') {
      assets[photo.id] =
        photo.capturedAt === undefined ? {} : { capturedAt: photo.capturedAt }
    }
    sessionMeta.set(photo.id, {
      name: photo.name,
      correctedWidth: 150,
      correctedHeight: 100,
      orientation: 1,
      aspect: 1.5,
    })
  }
  resetBookStore({
    book: {
      ...getBookStoreSnapshot().book,
      assets,
      gallery: photos.map((photo) => photo.id),
    },
    sessionMeta,
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** The open book's placed photos, spread by spread, frame by frame. */
function placedOrder(): string[] {
  return getBookStoreSnapshot().book.spreads.flatMap((spread) =>
    spread.frames.flatMap((frame) =>
      frame.assetId === undefined ? [] : [frame.assetId],
    ),
  )
}

afterEach(() => {
  clearMaking()
  resetBookStore()
})

describe('placeMadeBook (the sample trip’s fill)', () => {
  it('dated photos land in date order, whatever the names say', () => {
    bookOf([
      { id: 'a', name: 'a.jpg', capturedAt: '2024:05:02 09:00:00' },
      { id: 'b', name: 'b.jpg', capturedAt: '2024-05-03T09:00:00' },
      { id: 'c', name: 'c.jpg', capturedAt: '2024:05:01 09:00:00' },
    ])
    beginMaking(3)

    placeMadeBook()

    expect(placedOrder()).toEqual(['c', 'a', 'b'])
    expect(getMakingSnapshot()).toMatchObject({
      phase: 'done',
      ids: ['c', 'a', 'b'],
    })
  })

  it('photos with no date land in name order (numeric, any case)', () => {
    bookOf([
      { id: 'ten', name: 'img10.jpg' },
      { id: 'two', name: 'img2.jpg' },
      { id: 'one', name: 'IMG1.jpg' },
    ])

    placeMadeBook()

    expect(placedOrder()).toEqual(['one', 'two', 'ten'])
  })

  it('undated photos land after the dated ones, by name', () => {
    bookOf([
      { id: 'z', name: 'z.jpg' },
      { id: 'b', name: 'b.jpg', capturedAt: '2024:05:02 09:00:00' },
      { id: 'c', name: 'c.jpg', capturedAt: 'no record' },
      { id: 'a', name: 'a.jpg', capturedAt: '2023:01:01 09:00:00' },
    ])
    beginMaking(4)

    placeMadeBook()

    expect(getMakingSnapshot()?.ids).toEqual(['a', 'b', 'c', 'z'])
    // `c` has no asset record: the fill leaves it out.
    expect(placedOrder()).toEqual(['a', 'b', 'z'])
  })

  it('photos taken at the same time land by name', () => {
    bookOf([
      { id: 'b', name: 'b.jpg', capturedAt: '2024:05:02 09:00:00' },
      { id: 'c', name: 'c.jpg', capturedAt: '2024:05:01 09:00:00' },
      { id: 'a', name: 'a.jpg', capturedAt: '2024:05:02 09:00:00' },
    ])

    placeMadeBook()

    expect(placedOrder()).toEqual(['c', 'a', 'b'])
  })

  it('the fill is one change with nothing to undo', () => {
    bookOf([
      { id: 'a', name: 'a.jpg' },
      { id: 'b', name: 'b.jpg' },
    ])

    placeMadeBook()

    expect(placedOrder()).toEqual(['a', 'b'])
    expect(getHistorySnapshot()).toEqual(
      expect.objectContaining({ canUndo: false, canRedo: false }),
    )
  })
})
