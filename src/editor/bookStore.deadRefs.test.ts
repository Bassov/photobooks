import { afterEach, describe, expect, it } from 'vitest'
import {
  checkBookInvariants,
  deadAssetIds,
  parseBook,
  serializeBook,
  type Book,
  type BookOp,
} from '../core'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  redoBook,
  removeFailedImportAsset,
  removeFailedImportAssets,
  resetBookStore,
  undoBook,
} from './bookStore'

afterEach(() => {
  resetBookStore()
})

const SPREAD = 'spread-dead'
const FRAMES = ['frame-a', 'frame-b']

/** Two empty frames, photos `ids` in the tray. */
function open(ids: readonly string[]): void {
  const book = makeBook({
    assets: Object.fromEntries(ids.map((id) => [id, {}])),
    gallery: [...ids],
    spreads: [
      makeSpread({
        id: SPREAD,
        frames: FRAMES.map((id, z) => makeFrame({ id, z })),
      }),
    ],
  })
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function book(): Book {
  return getBookStoreSnapshot().book
}

/** The store's book holds no dead photo and saves into a book that opens clean. */
function expectOpenable(): void {
  expect([...deadAssetIds(book())]).toEqual([])
  expect(checkBookInvariants(book())).toEqual({ ok: true })
  const parsed = parseBook(JSON.parse(JSON.stringify(serializeBook(book()))))
  expect(parsed).toMatchObject({ ok: true })
  expect(parsed.ok && parsed.emptied).toBeFalsy()
}

function place(assetId: string, frameId = FRAMES[0] ?? ''): BookOp {
  return { type: 'place', spreadId: SPREAD, frameId, assetId }
}

function frameAsset(index: number): string | undefined {
  return book().spreads[0]?.frames[index]?.assetId
}

/** Place, take back, remove by `remove`, then Redo and Undo over the removal. */
function walk(ids: readonly string[], remove: () => void): void {
  open(ids)
  ids.forEach((id, index) => {
    dispatchBookOp(place(id, FRAMES[index]))
  })
  ids.forEach(() => {
    undoBook()
  })
  expect(frameAsset(0)).toBeUndefined()
  remove()
  for (const id of ids) {
    expect(book().gallery).not.toContain(id)
  }
  ids.forEach(() => {
    redoBook()
    expectOpenable()
  })
  expect(frameAsset(0)).toBeUndefined()
  undoBook()
  expectOpenable()
}

describe('a removed photo never comes back through Undo/Redo', () => {
  it('tray Remove (removeManyFromGallery)', () => {
    walk(['a1'], () => {
      dispatchBookOp({ type: 'removeManyFromGallery', assetIds: ['a1'] })
    })
  })

  it('removing a missing photo (removeFromGallery)', () => {
    walk(['a1'], () => {
      dispatchBookOp({ type: 'removeFromGallery', assetId: 'a1' })
    })
  })

  it('Change photo folder and a rescan of vanished files (removeFailedImportAssets)', () => {
    walk(['a1', 'a2'], () => {
      removeFailedImportAssets(['a1', 'a2'])
    })
  })

  it('a failed import (removeFailedImportAsset)', () => {
    walk(['a1'], () => {
      removeFailedImportAsset('a1')
    })
  })

  it('several photos removed at once', () => {
    walk(['a1', 'a2'], () => {
      dispatchBookOp({ type: 'removeManyFromGallery', assetIds: ['a1', 'a2'] })
    })
  })

  it('keeps the history and the rest of the step', () => {
    open(['a1', 'a2'])
    dispatchBookOp(place('a2', FRAMES[1]))
    dispatchBookOp(place('a1'))
    undoBook()
    dispatchBookOp({ type: 'removeManyFromGallery', assetIds: ['a1'] })
    expect(getHistorySnapshot().canRedo).toBe(true)
    redoBook()
    expect(frameAsset(0)).toBeUndefined()
    expect(frameAsset(1)).toBe('a2')
    expectOpenable()
  })

  it('the cover photo', () => {
    open(['a1'])
    dispatchBookOp({ type: 'setCoverPhoto', assetId: 'a1' })
    undoBook()
    dispatchBookOp({ type: 'removeManyFromGallery', assetIds: ['a1'] })
    redoBook()
    expect(book().cover.front.assetId).toBeUndefined()
    expectOpenable()
  })

  it('an endpaper photo', () => {
    open(['a1'])
    dispatchBookOp({ type: 'setEndpaperPhoto', side: 'back', assetId: 'a1' })
    undoBook()
    dispatchBookOp({ type: 'removeManyFromGallery', assetIds: ['a1'] })
    redoBook()
    expect(book().endpapers.back.assetId).toBeUndefined()
    expectOpenable()
  })
})
