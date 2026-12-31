import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseCapturedAtMs } from './galleryView'
import {
  getAssetTimeMs,
  getBookStoreSnapshot,
  patchAssetRecord,
  resetBookStore,
} from './bookStore'

vi.mock('./galleryView', async (importOriginal) => {
  const real = await importOriginal<typeof import('./galleryView')>()
  return { ...real, parseCapturedAtMs: vi.fn(real.parseCapturedAtMs) }
})

const parse = vi.mocked(parseCapturedAtMs)

describe("a photo's time", () => {
  afterEach(() => {
    resetBookStore()
  })

  it('is parsed once per record: the tray reads every time again at each size that lands during a read', () => {
    resetBookStore()
    const base = getBookStoreSnapshot().book
    resetBookStore({
      book: {
        ...base,
        assets: {
          a: {
            sourceRootId: 'root',
            relativePath: 'a.jpg',
            byteSize: 1,
            mtimeMs: 1,
            capturedAt: '2024-05-01T10:00:00Z',
          },
        },
        gallery: ['a'],
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    parse.mockClear()
    expect(getAssetTimeMs('a')).toBe(Date.parse('2024-05-01T10:00:00Z'))
    expect(getAssetTimeMs('a')).toBe(Date.parse('2024-05-01T10:00:00Z'))
    expect(parse).toHaveBeenCalledOnce()
    // a patch makes a new record: its time is parsed anew
    patchAssetRecord('a', { capturedAt: '2025-01-02T03:04:05Z' })
    expect(getAssetTimeMs('a')).toBe(Date.parse('2025-01-02T03:04:05Z'))
    expect(parse).toHaveBeenCalledTimes(2)
  })
})
