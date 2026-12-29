import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cacheKeyFromIdentity } from '../assets/cacheKey'
import type { Asset } from '../core'
import { makePlacedTemplateBook } from '../core/testing/fixtures'
import {
  applyBookOpWithoutHistory,
  awaitPendingGalleryFlush,
  dispatchBookOp,
  enqueueGalleryAssets,
  getAssetCacheKey,
  getAssetContentHash,
  getAssetDisplayName,
  getAssetPixelSizeSnapshot,
  getAssetRecord,
  getAssetTimeMs,
  getBookStoreSnapshot,
  getGalleryRelativePathIndex,
  getGalleryScanMatcher,
  getSpreadPaintSnapshot,
  patchAssetRecord,
  redoBook,
  removeFailedImportAssets,
  resetBookStore,
  setImportRunning,
  settleAssetPatches,
  subscribeBookPool,
  subscribeBookStore,
  subscribeGallery,
  subscribeSpread,
  undoBook,
} from './bookStore'

const HASH = 'a'.repeat(64)

function need<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('expected a value')
  }
  return value
}

let frames: FrameRequestCallback[] = []

function runFrame(): void {
  for (const cb of frames.splice(0)) {
    cb(0)
  }
}

function record(i: number): Asset {
  return {
    sourceRootId: 'root',
    relativePath: `trip/IMG_${String(i)}.jpg`,
    byteSize: 100 + i,
    mtimeMs: 1_000 + i,
  }
}

/** `count` photos already in the session book's gallery, then an import starts. */
function startImportWith(count: number): string[] {
  const ids = Array.from({ length: count }, (_, i) => `p${String(i)}`)
  resetBookStore()
  const base = getBookStoreSnapshot().book
  resetBookStore({
    book: {
      ...base,
      assets: Object.fromEntries(ids.map((id, i) => [id, record(i)])),
      gallery: ids,
    },
    sessionMeta: new Map(),
    importRunning: true,
    importExpectedCount: count,
  })
  return ids
}

describe('asset patches during an import', () => {
  beforeEach(() => {
    frames = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frames.push(cb)
      return frames.length
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      frames[id - 1] = () => undefined
    })
  })

  afterEach(() => {
    resetBookStore()
    vi.unstubAllGlobals()
  })

  it('applies 1,000 patches of one beat as one new assets object', () => {
    // past the read's first screen the patches ride the store's 250 ms beat
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const ids = startImportWith(1000)
    const listener = vi.fn()
    subscribeBookPool(listener)
    const before = getBookStoreSnapshot().book.assets
    const seen = new Set<object>()
    for (const [i, id] of ids.entries()) {
      patchAssetRecord(id, { contentHash: i.toString(16).padStart(64, '0') })
      seen.add(getBookStoreSnapshot().book.assets)
    }
    expect(seen).toEqual(new Set([before]))
    expect(listener).not.toHaveBeenCalled()

    vi.advanceTimersByTime(250)
    const after = getBookStoreSnapshot().book.assets
    expect(after).not.toBe(before)
    seen.add(after)
    expect(seen.size - 1).toBe(1)
    expect(listener).toHaveBeenCalledOnce()
    expect(after.p999?.contentHash).toBe((999).toString(16).padStart(64, '0'))
    expect(after.p999?.relativePath).toBe('trip/IMG_999.jpg')
    vi.useRealTimers()
  })

  it('every reader sees a patch right after it is made', () => {
    startImportWith(1)
    patchAssetRecord('p0', {
      contentHash: HASH,
      capturedAt: '2024-05-01T10:00:00Z',
      meta: { camera: 'X' },
      widthPx: 4000,
      heightPx: 3000,
    })
    patchAssetRecord('p0', { mtimeMs: 7, relativePath: 'trip/renamed.jpg' })
    expect(getBookStoreSnapshot().book.assets.p0?.contentHash).toBeUndefined()

    expect(getAssetContentHash('p0')).toBe(HASH)
    expect(getAssetRecord('p0')?.meta).toEqual({ camera: 'X' })
    expect(getAssetTimeMs('p0')).toBe(Date.parse('2024-05-01T10:00:00Z'))
    expect(getAssetPixelSizeSnapshot('p0')).toEqual({
      widthPx: 4000,
      heightPx: 3000,
    })
    expect(getAssetCacheKey('p0')).toBe(
      cacheKeyFromIdentity({
        sourceRootId: 'root',
        relativePath: 'trip/renamed.jpg',
        byteSize: 100,
        mtimeMs: 7,
      }),
    )
    expect(getAssetDisplayName('p0')).toBe('renamed.jpg')
    expect(getGalleryRelativePathIndex().get('trip/renamed.jpg')).toBe('p0')
    expect(
      getGalleryScanMatcher().match({
        sourceRootId: 'root',
        relativePath: 'trip/renamed.jpg',
        byteSize: 100,
        mtimeMs: 7,
      })?.assetId,
    ).toBe('p0')
    // A patch that changes nothing over the waiting one is a no-op.
    patchAssetRecord('p0', { contentHash: HASH })
    expect(frames).toHaveLength(1)
  })

  it('a record with nothing waiting is the book record itself; an unknown id has none', () => {
    startImportWith(1)
    expect(getAssetRecord('p0')).toBe(getBookStoreSnapshot().book.assets.p0)
    expect(getAssetRecord('missing')).toBeUndefined()
  })

  it('a patch back to the book value replaces the one still waiting', () => {
    startImportWith(1)
    patchAssetRecord('p0', { mtimeMs: 5 })
    patchAssetRecord('p0', { mtimeMs: 1_000 })
    expect(getAssetTimeMs('p0')).toBe(1_000)
    runFrame()
    expect(getBookStoreSnapshot().book.assets.p0?.mtimeMs).toBe(1_000)
  })

  it('a placed photo repaints its spread on the frame its patch lands', () => {
    resetBookStore()
    const base = getBookStoreSnapshot().book
    const placed = makePlacedTemplateBook('2-up', ['p0'])
    const spreadId = need(placed.spreads[0]?.id)
    resetBookStore({
      book: { ...base, ...placed, assets: { p0: record(0) } },
      sessionMeta: new Map(),
      importRunning: true,
      importExpectedCount: 1,
    })
    const paintBefore = getSpreadPaintSnapshot(spreadId)
    const repaint = vi.fn()
    subscribeSpread(spreadId, repaint)
    patchAssetRecord('p0', { widthPx: 4000, heightPx: 3000 })
    expect(repaint).not.toHaveBeenCalled()
    runFrame()
    expect(repaint).toHaveBeenCalled()
    expect(getSpreadPaintSnapshot(spreadId)).not.toBe(paintBefore)
  })

  it('a gallery flush of a bare id keeps every other record', () => {
    startImportWith(2)
    patchAssetRecord('p0', { contentHash: HASH })
    const galleryListener = vi.fn()
    subscribeGallery(galleryListener)
    enqueueGalleryAssets([{ assetId: 'bare' }])
    need(frames[1])(0)
    expect(galleryListener).toHaveBeenCalledOnce()
    const assets = getBookStoreSnapshot().book.assets
    expect(assets.p0).toEqual({ ...record(0), contentHash: HASH })
    expect(assets.p1).toEqual(record(1))
    expect(getBookStoreSnapshot().book.gallery).toContain('bare')
  })

  it('a photo queued again does not take back an early patch it already used', () => {
    resetBookStore()
    enqueueGalleryAssets([{ assetId: 'x' }])
    patchAssetRecord('x', { contentHash: 'b'.repeat(64) })
    need(frames[0])(0)
    expect(getBookStoreSnapshot().book.assets.x?.contentHash).toBe(
      'b'.repeat(64),
    )
    patchAssetRecord('x', { contentHash: HASH })
    enqueueGalleryAssets([{ assetId: 'x', asset: record(3) }])
    runFrame()
    expect(getBookStoreSnapshot().book.assets.x?.contentHash).toBe(HASH)
  })

  it('a path index skips a gallery id without a record', () => {
    startImportWith(1)
    const book = getBookStoreSnapshot().book
    resetBookStore({
      book: { ...book, gallery: [...book.gallery, 'ghost'] },
      sessionMeta: new Map(),
      importRunning: true,
      importExpectedCount: 2,
    })
    expect([...getGalleryRelativePathIndex()]).toEqual([
      ['trip/IMG_0.jpg', 'p0'],
    ])
  })

  it('a time read falls back to the waiting mtime before a capture date', () => {
    startImportWith(1)
    patchAssetRecord('p0', { mtimeMs: 42 })
    expect(getAssetTimeMs('p0')).toBe(42)
  })

  it('a save in the middle settles what waits, once, and the frame then adds nothing', () => {
    startImportWith(2)
    const listener = vi.fn()
    subscribeBookStore(listener)
    patchAssetRecord('p0', { contentHash: HASH })
    patchAssetRecord('p1', { contentHash: HASH })

    settleAssetPatches()
    const settled = getBookStoreSnapshot().book.assets
    expect(settled.p0?.contentHash).toBe(HASH)
    expect(settled.p1?.contentHash).toBe(HASH)
    expect(listener).toHaveBeenCalledOnce()

    runFrame()
    expect(getBookStoreSnapshot().book.assets).toBe(settled)
    expect(listener).toHaveBeenCalledOnce()
    settleAssetPatches()
    expect(listener).toHaveBeenCalledOnce()
  })

  it('awaitPendingGalleryFlush (a new book before its save) applies what waits', async () => {
    startImportWith(1)
    patchAssetRecord('p0', { contentHash: HASH })
    await awaitPendingGalleryFlush(() => Promise.resolve())
    expect(getBookStoreSnapshot().book.assets.p0?.contentHash).toBe(HASH)
  })

  it('the end of an import applies what waits', () => {
    startImportWith(1)
    patchAssetRecord('p0', { contentHash: HASH })
    setImportRunning(false)
    expect(getBookStoreSnapshot().book.assets.p0?.contentHash).toBe(HASH)
  })

  it('a gallery flush carries the waiting patches in its own copy', () => {
    startImportWith(1)
    patchAssetRecord('p0', { contentHash: HASH })
    const before = getBookStoreSnapshot().book.assets
    enqueueGalleryAssets([{ assetId: 'late', asset: record(9) }])
    const flush = need(frames[1])
    flush(0)
    const after = getBookStoreSnapshot().book.assets
    expect(after).not.toBe(before)
    expect(after.p0?.contentHash).toBe(HASH)
    expect(after.late?.relativePath).toBe('trip/IMG_9.jpg')
    runFrame()
    expect(getBookStoreSnapshot().book.assets).toBe(after)
  })

  it('Undo and Redo keep the waiting patches and the layout step', () => {
    startImportWith(1)
    const spreadId = need(getBookStoreSnapshot().book.spreads[0]?.id)
    const templateBefore = getBookStoreSnapshot().book.spreads[0]?.templateId
    dispatchBookOp({ type: 'applyTemplate', spreadId, templateId: '2-up' })
    patchAssetRecord('p0', { contentHash: HASH })

    undoBook()
    let book = getBookStoreSnapshot().book
    expect(book.spreads[0]?.templateId).toBe(templateBefore)
    expect(book.assets.p0?.contentHash).toBe(HASH)

    patchAssetRecord('p0', { mtimeMs: 9 })
    redoBook()
    book = getBookStoreSnapshot().book
    expect(book.spreads[0]?.templateId).toBe('2-up')
    expect(book.assets.p0?.mtimeMs).toBe(9)
  })

  it('a book op applies to the patched records', () => {
    startImportWith(2)
    patchAssetRecord('p0', { contentHash: HASH })
    dispatchBookOp({ type: 'addSpread', id: 'extra' })
    expect(getBookStoreSnapshot().book.assets.p0?.contentHash).toBe(HASH)
  })

  it('a change nothing can undo applies to the patched records', () => {
    startImportWith(1)
    patchAssetRecord('p0', { contentHash: HASH })
    applyBookOpWithoutHistory({ type: 'addSpread', id: 'fill' })
    const book = getBookStoreSnapshot().book
    expect(book.spreads.some((s) => s.id === 'fill')).toBe(true)
    expect(book.assets.p0?.contentHash).toBe(HASH)
  })

  it('a book switched with patches waiting never gets them', () => {
    startImportWith(1)
    patchAssetRecord('p0', { contentHash: HASH })
    const other = getBookStoreSnapshot().book
    resetBookStore({
      book: { ...other, id: 'other-book', assets: { p0: record(0) } },
      sessionMeta: new Map(),
      importRunning: true,
      importExpectedCount: 1,
    })
    runFrame()
    settleAssetPatches()
    setImportRunning(false)
    expect(getBookStoreSnapshot().book.assets.p0).toEqual(record(0))
    expect(getAssetContentHash('p0')).toBeUndefined()
  })

  it('a removed import drops its waiting patch and is not brought back', () => {
    startImportWith(2)
    patchAssetRecord('p0', { contentHash: HASH })
    patchAssetRecord('p1', { contentHash: HASH })
    removeFailedImportAssets(['p0'])
    runFrame()
    const assets = getBookStoreSnapshot().book.assets
    expect(assets.p0).toBeUndefined()
    expect(assets.p1?.contentHash).toBe(HASH)
  })

  it('outside an import a patch lands at once', () => {
    startImportWith(1)
    setImportRunning(false)
    const listener = vi.fn()
    subscribeBookStore(listener)
    patchAssetRecord('p0', { contentHash: HASH })
    expect(getBookStoreSnapshot().book.assets.p0?.contentHash).toBe(HASH)
    expect(listener).toHaveBeenCalledOnce()
    expect(frames).toHaveLength(0)
  })
})
