import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Asset } from '../core'
import * as bookStore from './bookStore'
import {
  enqueueGalleryAssets,
  getBookStoreSnapshot,
  removeFailedImportAsset,
  resetBookStore,
} from './bookStore'
import * as importBodyReads from './importBodyReads'
import { reuseIdentityKey } from './importBodyReads'
import { createImportReadIndex, type ImportReadIndex } from './importPhotos'

const ROOT = 'root'

function row(path: string, mtimeMs: number): Asset {
  return { sourceRootId: ROOT, relativePath: path, byteSize: 3, mtimeMs }
}

function setGallery(
  gallery: readonly string[],
  assets: Record<string, Asset>,
): void {
  resetBookStore({
    book: { ...getBookStoreSnapshot().book, gallery: [...gallery], assets },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const BASE: Record<string, Asset> = {
  a: row('a.jpg', 1),
  b: row('b.jpg', 2),
}

function pathHit(index: ImportReadIndex, path: string, mtimeMs: number) {
  return index.pathIndex().get(reuseIdentityKey(path, 3, mtimeMs))
}

function listedHit(index: ImportReadIndex, path: string, mtimeMs: number) {
  return index.listed().match({
    sourceRootId: ROOT,
    relativePath: path,
    byteSize: 3,
    mtimeMs,
  })?.assetId
}

describe('createImportReadIndex', () => {
  let builds: { path: () => number; listed: () => number }
  let index: ImportReadIndex

  beforeEach(() => {
    resetBookStore()
    setGallery(['a', 'b'], BASE)
    const path = vi.spyOn(importBodyReads, 'buildReuseIndex')
    const listed = vi.spyOn(bookStore, 'getGalleryScanMatcher')
    builds = {
      path: () => path.mock.calls.length,
      listed: () => listed.mock.calls.length,
    }
    index = createImportReadIndex()
  })

  afterEach(() => {
    index.dispose()
    resetBookStore()
    vi.restoreAllMocks()
  })

  it('builds each index once over the gallery and answers from it', () => {
    expect(pathHit(index, 'a.jpg', 1)).toBe('a')
    expect(listedHit(index, 'b.jpg', 2)).toBe('b')
    expect(pathHit(index, 'b.jpg', 2)).toBe('b')
    expect(listedHit(index, 'a.jpg', 1)).toBe('a')
    expect(builds.path()).toBe(1)
    expect(builds.listed()).toBe(1)
  })

  it('takes ids appended to the gallery in without building again', () => {
    index.pathIndex()
    index.listed()
    setGallery(['a', 'b', 'c'], { ...BASE, c: row('c.jpg', 3) })

    expect(pathHit(index, 'c.jpg', 3)).toBe('c')
    expect(listedHit(index, 'c.jpg', 3)).toBe('c')
    expect(builds.path()).toBe(1)
    expect(builds.listed()).toBe(1)
  })

  it('keeps the first id of a path, size and date appended twice', () => {
    index.pathIndex()
    setGallery(['a', 'b', 'a2'], { ...BASE, a2: row('a.jpg', 1) })

    expect(pathHit(index, 'a.jpg', 1)).toBe('a')
    expect(builds.path()).toBe(1)
  })

  it('builds an index not yet asked for over the whole gallery when first asked', () => {
    index.listed()
    setGallery(['a', 'b', 'c'], { ...BASE, c: row('c.jpg', 3) })

    expect(pathHit(index, 'c.jpg', 3)).toBe('c')
    expect(pathHit(index, 'a.jpg', 1)).toBe('a')
    expect(builds.path()).toBe(1)
  })

  it('builds the pairing again for an appended row with a path but no size or date', () => {
    index.pathIndex()
    index.listed()
    setGallery(['a', 'b', 'old'], {
      ...BASE,
      old: { relativePath: 'old.jpg' },
    })

    expect(listedHit(index, 'old.jpg', 9)).toBe('old')
    expect(builds.listed()).toBe(2)
    expect(builds.path()).toBe(1)
  })

  it.each([
    ['a size', { relativePath: 'old.jpg', byteSize: 3 }],
    ['a date', { relativePath: 'old.jpg', mtimeMs: 9 }],
  ])(
    'builds the pairing again for an appended row with a path and only %s',
    (_, old) => {
      index.listed()
      setGallery(['a', 'b', 'old'], { ...BASE, old })

      index.listed()
      expect(builds.listed()).toBe(2)
    },
  )

  it('builds nothing again for an appended row without a path, or with an empty one', () => {
    index.pathIndex()
    index.listed()
    setGallery(['a', 'b', 'none', 'bare', 'empty', 'ghost'], {
      ...BASE,
      none: { byteSize: 3, mtimeMs: 4 },
      bare: { sourceRootId: ROOT },
      empty: { relativePath: '' },
    })

    expect(pathHit(index, 'a.jpg', 1)).toBe('a')
    expect(listedHit(index, 'a.jpg', 1)).toBe('a')
    expect(builds.path()).toBe(1)
    expect(builds.listed()).toBe(1)
  })

  it.each([
    ['dropped', ['a'], { a: BASE.a }],
    ['reordered', ['b', 'a'], BASE],
    ['replaced, then grown', ['a', 'x', 'b'], { ...BASE, x: row('x.jpg', 5) }],
  ] as const)(
    'builds both again for a gallery that %s ids',
    (_, gallery, assets) => {
      index.pathIndex()
      index.listed()
      setGallery(gallery, assets as Record<string, Asset>)

      index.pathIndex()
      index.listed()
      expect(builds.path()).toBe(2)
      expect(builds.listed()).toBe(2)
    },
  )

  it('answers for a dropped id as a fresh index does', () => {
    setGallery(['a', 'b', 'b2'], { ...BASE, b2: row('b.jpg', 2) })
    expect(pathHit(index, 'b.jpg', 2)).toBe('b')
    setGallery(['a', 'b2'], {
      a: BASE.a ?? row('a.jpg', 1),
      b2: row('b.jpg', 2),
    })

    expect(pathHit(index, 'b.jpg', 2)).toBe('b2')
  })

  it('builds both again after a removal the gallery does not show yet', () => {
    index.pathIndex()
    index.listed()
    enqueueGalleryAssets([{ assetId: 'queued', asset: row('q.jpg', 7) }])
    removeFailedImportAsset('queued')

    index.pathIndex()
    index.listed()
    expect(builds.path()).toBe(2)
    expect(builds.listed()).toBe(2)
  })

  it('stops following removals once disposed', () => {
    index.pathIndex()
    index.dispose()
    enqueueGalleryAssets([{ assetId: 'queued', asset: row('q.jpg', 7) }])
    removeFailedImportAsset('queued')

    index.pathIndex()
    expect(builds.path()).toBe(1)
  })
})
