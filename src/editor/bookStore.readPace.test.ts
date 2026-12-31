import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Asset } from '../core'
import { makeFrame, makeSpread } from '../core/testing/fixtures'
import * as assetPool from '../photo/assetPool'
import {
  awaitPendingGalleryFlush,
  enqueueGalleryAssets,
  getAssetTimeMs,
  getBookStoreSnapshot,
  patchAssetRecord,
  resetBookStore,
  setAssetSessionMeta,
  setImportRunning,
  settleAssetPatches,
  subscribeBookPool,
  subscribeBookStore,
} from './bookStore'

function record(i: number, capturedAt?: string): Asset {
  return {
    sourceRootId: 'root',
    relativePath: `trip/IMG_${String(i)}.jpg`,
    byteSize: 100 + i,
    mtimeMs: 1_000 + i,
    ...(capturedAt === undefined ? {} : { capturedAt }),
  }
}

/** `count` photos already read, and the read still on. */
function readingWith(count: number): void {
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
    importExpectedCount: count + 1000,
  })
}

function enqueue(from: number, count: number): void {
  enqueueGalleryAssets(
    Array.from({ length: count }, (_, k) => {
      const i = from + k
      return { assetId: `p${String(i)}`, asset: record(i) }
    }),
  )
}

describe('a read past its first screen', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    })
  })

  afterEach(() => {
    resetBookStore()
    vi.useRealTimers()
  })

  it('takes every waiting photo at one 1 s beat, not a frame at a time', () => {
    readingWith(100)
    const pool = vi.fn()
    const off = subscribeBookPool(pool)
    enqueue(100, 900)
    vi.advanceTimersByTime(999)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(100)
    expect(pool).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(1000)
    expect(pool).toHaveBeenCalledOnce()
    off()
  })

  it('a gallery of 2,000 photos and more takes its waiting photos at a 2 s beat', () => {
    readingWith(2000)
    const pool = vi.fn()
    const off = subscribeBookPool(pool)
    enqueue(2000, 300)
    vi.advanceTimersByTime(1999)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(2000)
    expect(pool).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(2300)
    expect(pool).toHaveBeenCalledOnce()
    off()
  })

  it('a gallery of 5,000 photos and more takes its waiting photos at a 3 s beat', () => {
    readingWith(5000)
    enqueue(5000, 10)
    vi.advanceTimersByTime(2999)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(5000)
    vi.advanceTimersByTime(1)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(5010)
  })

  it('a gallery just under 5,000 photos keeps the 2 s beat', () => {
    readingWith(4999)
    enqueue(4999, 1)
    vi.advanceTimersByTime(2000)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(5000)
  })

  it('a gallery just under 2,000 photos keeps the 1 s beat', () => {
    readingWith(1999)
    enqueue(1999, 1)
    vi.advanceTimersByTime(1000)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(2000)
  })

  it('the tray hears each portion; the rest of the editor at most every 500 ms', () => {
    readingWith(100)
    const pool = vi.fn()
    const general = vi.fn()
    const offPool = subscribeBookPool(pool)
    const offGeneral = subscribeBookStore(general)
    enqueue(100, 10)
    vi.advanceTimersByTime(1000)
    expect(pool).toHaveBeenCalledOnce()
    expect(general).not.toHaveBeenCalled()
    // 500 ms after the beat the rest of the editor hears it
    vi.advanceTimersByTime(499)
    expect(general).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(general).toHaveBeenCalledOnce()
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(110)
    enqueue(110, 10)
    vi.advanceTimersByTime(1500)
    // the next beat and its catch-up: the editor hears the second portion once
    expect(general).toHaveBeenCalledTimes(2)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(120)
    offPool()
    offGeneral()
  })

  it('the read ends: everyone hears at once', () => {
    readingWith(100)
    const general = vi.fn()
    const off = subscribeBookStore(general)
    setImportRunning(false)
    expect(general).toHaveBeenCalled()
    off()
  })

  it('outside a read the tray and the editor hear the same publish', () => {
    resetBookStore()
    const pool = vi.fn()
    const general = vi.fn()
    const offPool = subscribeBookPool(pool)
    const offGeneral = subscribeBookStore(general)
    enqueue(0, 5)
    vi.advanceTimersByTime(1000)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(5)
    expect(pool.mock.calls.length).toBeGreaterThan(0)
    expect(general.mock.calls.length).toBe(pool.mock.calls.length)
    offPool()
    offGeneral()
  })

  it("a beat takes every photo's waiting meta, not only its new photos'", () => {
    readingWith(100)
    enqueue(100, 1)
    const meta = {
      name: 'IMG_7.jpg',
      correctedWidth: 300,
      correctedHeight: 200,
      orientation: 1 as const,
      aspect: 1.5,
    }
    setAssetSessionMeta('p7', meta)
    vi.advanceTimersByTime(1000)
    expect(getBookStoreSnapshot().sessionMeta.get('p7')).toEqual(meta)
  })

  it('patches alone, no photo waiting, land at the beat', () => {
    readingWith(100)
    patchAssetRecord('p3', { contentHash: 'c'.repeat(64) })
    const pool = vi.fn()
    const off = subscribeBookPool(pool)
    vi.advanceTimersByTime(1000)
    expect(getBookStoreSnapshot().book.assets.p3?.contentHash).toBe(
      'c'.repeat(64),
    )
    expect(pool).toHaveBeenCalledOnce()
    off()
  })

  it("the read's end lands the patches waiting for the beat at once", () => {
    readingWith(100)
    patchAssetRecord('p5', { contentHash: 'd'.repeat(64) })
    expect(getBookStoreSnapshot().book.assets.p5?.contentHash).toBeUndefined()
    setImportRunning(false)
    expect(getBookStoreSnapshot().book.assets.p5?.contentHash).toBe(
      'd'.repeat(64),
    )
  })

  it('a beat with nothing left to take tells the tray of the settle alone, once', () => {
    readingWith(100)
    const pool = vi.fn()
    const off = subscribeBookPool(pool)
    patchAssetRecord('p2', { contentHash: 'e'.repeat(64) })
    // a save settles the patch before the beat comes
    settleAssetPatches()
    expect(getBookStoreSnapshot().book.assets.p2?.contentHash).toBe(
      'e'.repeat(64),
    )
    const book = getBookStoreSnapshot().book
    vi.advanceTimersByTime(1000)
    expect(pool).toHaveBeenCalledOnce()
    // nothing new was taken: the same book
    expect(getBookStoreSnapshot().book).toBe(book)
    vi.advanceTimersByTime(3000)
    expect(pool).toHaveBeenCalledOnce()
    off()
  })

  it('a beat with nothing waiting and nothing settled publishes nothing', () => {
    readingWith(100)
    const pool = vi.fn()
    const off = subscribeBookPool(pool)
    enqueue(100, 1)
    // the beat and the editor's catch-up after it
    vi.advanceTimersByTime(1500)
    const heard = pool.mock.calls.length
    vi.advanceTimersByTime(3000)
    expect(pool).toHaveBeenCalledTimes(heard)
    off()
  })

  it('a book opened after a reset in the middle of a catch-up catches up again', () => {
    readingWith(100)
    enqueue(100, 1)
    vi.advanceTimersByTime(1000)
    // the catch-up is armed; the book is left before it comes
    readingWith(100)
    const general = vi.fn()
    const off = subscribeBookStore(general)
    enqueue(100, 1)
    vi.advanceTimersByTime(1000)
    expect(general).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    expect(general).toHaveBeenCalledOnce()
    off()
  })

  it('a publish to everyone before the catch-up takes its place: the editor hears once', () => {
    readingWith(100)
    enqueue(100, 1)
    vi.advanceTimersByTime(1000)
    const general = vi.fn()
    const off = subscribeBookStore(general)
    patchAssetRecord('p1', { contentHash: 'f'.repeat(64) })
    settleAssetPatches()
    expect(general).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(1000)
    expect(general).toHaveBeenCalledOnce()
    off()
  })

  it("before the first screen, a settled patch's frame publishes nothing again", () => {
    readingWith(10)
    const pool = vi.fn()
    const off = subscribeBookPool(pool)
    patchAssetRecord('p1', { contentHash: 'a'.repeat(64) })
    settleAssetPatches()
    expect(pool).toHaveBeenCalledOnce()
    expect(getBookStoreSnapshot().book.assets.p1?.contentHash).toBe(
      'a'.repeat(64),
    )
    vi.advanceTimersByTime(100)
    expect(pool).toHaveBeenCalledOnce()
    off()
  })

  it("a save's settle while the read runs: the editor hears at once, the tray at the read's next beat", () => {
    readingWith(100)
    const pool = vi.fn()
    const general = vi.fn()
    const offPool = subscribeBookPool(pool)
    const offGeneral = subscribeBookStore(general)
    patchAssetRecord('p4', { contentHash: 'b'.repeat(64) })
    settleAssetPatches()
    expect(getBookStoreSnapshot().book.assets.p4?.contentHash).toBe(
      'b'.repeat(64),
    )
    expect(general).toHaveBeenCalledOnce()
    expect(pool).not.toHaveBeenCalled()
    vi.advanceTimersByTime(999)
    expect(pool).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(pool).toHaveBeenCalledOnce()
    // the editor heard it already: the beat tells it nothing again
    vi.advanceTimersByTime(1000)
    expect(general).toHaveBeenCalledOnce()
    offPool()
    offGeneral()
  })

  it("a drain of the waiting list keeps the tray's beat for a settle it was not told of", async () => {
    readingWith(100)
    const pool = vi.fn()
    const offPool = subscribeBookPool(pool)
    patchAssetRecord('p5', { contentHash: 'c'.repeat(64) })
    settleAssetPatches()
    // a rescan's planning drains the list (nothing waits) and cancels the beat
    await awaitPendingGalleryFlush(() => Promise.resolve())
    expect(pool).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(pool).toHaveBeenCalledOnce()
    offPool()
  })

  it('a drain with no settle owed to the tray arms no beat', async () => {
    readingWith(100)
    await awaitPendingGalleryFlush(() => Promise.resolve())
    expect(vi.getTimerCount()).toBe(0)
  })

  it('a beat whose meta the tray holds already tells the tray nothing', () => {
    readingWith(100)
    const meta = {
      name: 'IMG_7.jpg',
      correctedWidth: 300,
      correctedHeight: 200,
      orientation: 1 as const,
      aspect: 1.5,
    }
    setAssetSessionMeta('p7', meta)
    // the beat lands it, the editor catches up
    vi.advanceTimersByTime(4000)
    const pool = vi.fn()
    const off = subscribeBookPool(pool)
    setAssetSessionMeta('p7', { ...meta })
    vi.advanceTimersByTime(4000)
    expect(pool).not.toHaveBeenCalled()
    off()
  })

  it("a drain that lands a patch waiting for the beat: the tray hears of it at the read's next beat", async () => {
    readingWith(100)
    const pool = vi.fn()
    const off = subscribeBookPool(pool)
    patchAssetRecord('p4', { contentHash: 'a'.repeat(64) })
    // the drain cancels the beat the patch waited for; its settle lands the patch
    await awaitPendingGalleryFlush(() => Promise.resolve())
    expect(getBookStoreSnapshot().book.assets.p4?.contentHash).toBe(
      'a'.repeat(64),
    )
    expect(pool).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(pool).toHaveBeenCalledOnce()
    off()
  })

  it('a fresh store owes the tray nothing: a drain and the beats after it tell it nothing', async () => {
    vi.resetModules()
    const fresh = await import('./bookStore')
    // nothing published yet: no publish has cleared what the store owes
    const pool = vi.fn()
    const off = fresh.subscribeBookPool(pool)
    await fresh.awaitPendingGalleryFlush(() => Promise.resolve())
    vi.advanceTimersByTime(4000)
    expect(pool).not.toHaveBeenCalled()
    off()
    fresh.resetBookStore()
  })

  it("every publish to the editor hands the photos on the book's pages to the decoder", () => {
    const used = vi.spyOn(assetPool, 'setBookUsedAssetIds')
    const base = getBookStoreSnapshot().book
    resetBookStore({
      book: {
        ...base,
        assets: { p1: record(1), p2: record(2) },
        gallery: ['p1', 'p2'],
        spreads: [makeSpread({ frames: [makeFrame({ assetId: 'p1' })] })],
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    expect(used).toHaveBeenLastCalledWith(['p1'])
    used.mockRestore()
  })

  it('the tray told of a settle is told once: a later drain and its beat tell it nothing again', async () => {
    readingWith(100)
    const pool = vi.fn()
    const offPool = subscribeBookPool(pool)
    patchAssetRecord('p6', { contentHash: 'd'.repeat(64) })
    settleAssetPatches()
    vi.advanceTimersByTime(1000)
    expect(pool).toHaveBeenCalledOnce()
    await awaitPendingGalleryFlush(() => Promise.resolve())
    vi.advanceTimersByTime(3000)
    expect(pool).toHaveBeenCalledOnce()
    offPool()
  })

  it('settling with nothing waiting publishes nothing', () => {
    readingWith(100)
    const pool = vi.fn()
    const general = vi.fn()
    const offPool = subscribeBookPool(pool)
    const offGeneral = subscribeBookStore(general)
    settleAssetPatches()
    expect(pool).not.toHaveBeenCalled()
    expect(general).not.toHaveBeenCalled()
    offPool()
    offGeneral()
  })

  it('a pool listener taken off hears no more', () => {
    readingWith(100)
    const pool = vi.fn()
    const off = subscribeBookPool(pool)
    off()
    enqueue(100, 1)
    vi.advanceTimersByTime(1000)
    expect(pool).not.toHaveBeenCalled()
  })

  it("a beat's waiting patches land with its photos in one new assets map", () => {
    readingWith(100)
    enqueue(100, 1)
    for (let i = 0; i < 100; i++) {
      patchAssetRecord(`p${String(i)}`, {
        contentHash: i.toString(16).padStart(64, '0'),
      })
    }
    const before = getBookStoreSnapshot().book.assets
    vi.advanceTimersByTime(1000)
    const after = getBookStoreSnapshot().book
    expect(after.assets).not.toBe(before)
    expect(after.gallery).toHaveLength(101)
    expect(after.assets.p99?.contentHash).toBe(
      (99).toString(16).padStart(64, '0'),
    )
    expect(after.assets.p100?.relativePath).toBe('trip/IMG_100.jpg')
  })
})

describe('getAssetTimeMs', () => {
  afterEach(() => {
    resetBookStore()
  })

  it('reads the capture time, then the record a patch makes anew', () => {
    resetBookStore()
    const base = getBookStoreSnapshot().book
    resetBookStore({
      book: {
        ...base,
        assets: { a: record(0, '2024-05-01T10:00:00Z') },
        gallery: ['a'],
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    expect(getAssetTimeMs('a')).toBe(Date.parse('2024-05-01T10:00:00Z'))
    expect(getAssetTimeMs('a')).toBe(Date.parse('2024-05-01T10:00:00Z'))
    patchAssetRecord('a', { capturedAt: '2025-01-02T03:04:05Z' })
    expect(getAssetTimeMs('a')).toBe(Date.parse('2025-01-02T03:04:05Z'))
    expect(getAssetTimeMs('none')).toBeNull()
  })
})
