import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Asset, Book } from '../core'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { getAssetRecord, patchAssetRecord, resetBookStore } from './bookStore'
import type { JpegHeadPassEntry } from './jpegHeadPass'
import {
  DATE_SLICE,
  photosWithoutDates,
  readMissingDates,
} from './readMissingDates'

const runJpegHeadPass = vi.hoisted(() => vi.fn())
const sourceFileFor = vi.hoisted(() => vi.fn())

vi.mock('./jpegHeadPass', () => ({
  runJpegHeadPass: (...args: unknown[]): unknown => runJpegHeadPass(...args),
}))
vi.mock('./thumbMissDecode', () => ({
  sourceFileFor: (...args: unknown[]): unknown => sourceFileFor(...args),
}))

const ROOT = 'root-trip'

const row = (path: string, extra: Partial<Asset> = {}): Asset => ({
  sourceRootId: ROOT,
  relativePath: path,
  byteSize: 10,
  mtimeMs: 5,
  ...extra,
})

/** A book of `n` JPEG rows `d1.jpg`… in the tray, none read yet. */
function trayOf(n: number, more: Record<string, Asset> = {}) {
  const assets: Record<string, Asset> = { ...more }
  const gallery: string[] = []
  for (let i = 1; i <= n; i += 1) {
    assets[`a${String(i)}`] = row(`d${String(i)}.jpg`)
    gallery.push(`a${String(i)}`)
  }
  return { assets, gallery }
}

const notCancelled = (): boolean => false

const openBook = ({ book }: { book: Book }): void => {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

describe('readMissingDates', () => {
  beforeEach(() => {
    runJpegHeadPass.mockReset()
    sourceFileFor.mockReset()
    // the head pass writes what it read: a date and an empty meta
    runJpegHeadPass.mockImplementation(
      (entries: readonly JpegHeadPassEntry[]) => {
        for (const entry of entries) {
          patchAssetRecord(entry.assetId, {
            capturedAt: '2025-07-01T08:00:00.000Z',
            meta: {},
          })
        }
        return Promise.resolve()
      },
    )
    sourceFileFor.mockImplementation((assetId: string) =>
      Promise.resolve(
        new File([new Uint8Array([0xff, 0xd8])], `${assetId}.jpg`, {
          type: 'image/jpeg',
        }),
      ),
    )
  })

  afterEach(() => {
    resetBookStore()
  })

  it('lists the folder’s JPEGs whose head was never read: tray order, then photos only on pages', () => {
    const { assets, gallery } = trayOf(2, {
      read: row('read.jpg', { meta: {} }),
      other: { ...row('other.jpg'), sourceRootId: 'root-else' },
      png: row('p.png'),
      noPath: { sourceRootId: ROOT },
      placed: row('placed.jpeg'),
    })
    openBook({
      book: makeBook({
        assets,
        gallery: [...gallery, 'read', 'other', 'png', 'noPath'],
        spreads: [
          makeSpread({
            id: 's1',
            frames: [makeFrame({ id: 'f1', assetId: 'placed' })],
          }),
        ],
      }),
    })
    expect(photosWithoutDates(ROOT)).toEqual(['a1', 'a2', 'placed'])
  })

  it('reads every missing date in slices of one batch, each its own head pass', async () => {
    const n = DATE_SLICE * 2 + 3
    openBook({ book: makeBook(trayOf(n)) })
    await readMissingDates(ROOT, notCancelled)
    const sizes = runJpegHeadPass.mock.calls.map(
      ([entries]) => (entries as JpegHeadPassEntry[]).length,
    )
    expect(sizes).toEqual([DATE_SLICE, DATE_SLICE, 3])
    expect(photosWithoutDates(ROOT)).toEqual([])
    expect(getAssetRecord(`a${String(n)}`)?.capturedAt).toBe(
      '2025-07-01T08:00:00.000Z',
    )
    // each photo read with its own file
    const first = runJpegHeadPass.mock.calls[0]?.[0] as JpegHeadPassEntry[]
    expect(first[0]?.assetId).toBe('a1')
    expect(first[0]?.file.name).toBe('a1.jpg')
  })

  it('reads nothing when every photo has its date', async () => {
    openBook({
      book: makeBook({
        assets: { a: row('a.jpg', { meta: {} }) },
        gallery: ['a'],
      }),
    })
    await readMissingDates(ROOT, notCancelled)
    expect(runJpegHeadPass).not.toHaveBeenCalled()
    expect(sourceFileFor).not.toHaveBeenCalled()
  })

  it('leaves out a photo whose file cannot be reached', async () => {
    openBook({ book: makeBook(trayOf(2)) })
    sourceFileFor.mockImplementation((assetId: string) =>
      Promise.resolve(
        assetId === 'a1'
          ? undefined
          : new File([new Uint8Array([1])], 'a2.jpg', { type: 'image/jpeg' }),
      ),
    )
    await readMissingDates(ROOT, notCancelled)
    const [entries] = runJpegHeadPass.mock.calls[0] ?? []
    expect((entries as JpegHeadPassEntry[]).map((e) => e.assetId)).toEqual([
      'a2',
    ])
  })

  it('stops at the next slice once the run is cancelled', async () => {
    openBook({ book: makeBook(trayOf(DATE_SLICE * 3)) })
    let cancelled = false
    runJpegHeadPass.mockImplementation(() => {
      cancelled = true
      return Promise.resolve()
    })
    await readMissingDates(ROOT, () => cancelled)
    expect(runJpegHeadPass).toHaveBeenCalledTimes(1)
  })

  it('stops while it finds a slice’s files once the run is cancelled', async () => {
    openBook({ book: makeBook(trayOf(3)) })
    let cancelled = false
    sourceFileFor.mockImplementation(() => {
      cancelled = true
      return Promise.resolve(undefined)
    })
    await readMissingDates(ROOT, () => cancelled)
    expect(sourceFileFor).toHaveBeenCalledTimes(1)
    expect(runJpegHeadPass).not.toHaveBeenCalled()
  })

  it('yields to paint before every slice', async () => {
    openBook({ book: makeBook(trayOf(DATE_SLICE + 1)) })
    vi.useFakeTimers()
    try {
      const run = readMissingDates(ROOT, notCancelled)
      await Promise.resolve()
      // nothing is read in the task that started the run
      expect(runJpegHeadPass).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(0)
      expect(runJpegHeadPass).toHaveBeenCalledTimes(1)
      await vi.runAllTimersAsync()
      await run
      expect(runJpegHeadPass).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
