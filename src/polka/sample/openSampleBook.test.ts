import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
} from '../../project'
import {
  dispatchBookOp,
  getAssetDisplayName,
  getBookStoreSnapshot,
  getAssetCacheKey,
  resetBookStore,
} from '../../editor/bookStore'
import {
  beginMaking,
  clearMaking,
  getMakingSnapshot,
  reportMakingRead,
  skipMaking,
  subscribeMaking,
} from '../../editor/session/makingStore'
import { spreadPlacedIds } from '../editor/tray/trayPhotos'
import {
  attachLibraryForTests,
  configureProjectSession,
  getProjectSessionSnapshot,
  getRegisteredAssetSource,
  leaveEditorForLibrary,
  listLibraryBooks,
  registerAssetSource,
  resetProjectSessionForTests,
  saveBeforePageLeave,
} from '../../editor/projectSession'
import { createMemoryAssetSource } from '../../assets'
import { getThumbUrl, resetThumbCache } from '../../editor/thumbCache'
import { fileName, PHOTOS, photoSrc } from '../kitSample'
import {
  openSampleBook,
  SAMPLE_ROOT_ID,
  SAMPLE_TITLE,
  SAMPLE_TRIM,
} from './openSampleBook'

const ok = vi.fn<typeof fetch>(() =>
  Promise.resolve(new Response(new Uint8Array([1]), { status: 200 })),
)

/** Spy every method of `target`; the spies' calls are the writes. */
function spyAll(target: object): ReturnType<typeof vi.spyOn>[] {
  return Object.entries(target)
    .filter(([, value]) => typeof value === 'function')
    .map(([name]) => vi.spyOn(target as Record<string, () => unknown>, name))
}

function memoryStorageKey() {
  const map = new Map<string, string>()
  return {
    getItem: vi.fn((key: string) => map.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      map.set(key, value)
    }),
    removeItem: vi.fn((key: string) => {
      map.delete(key)
    }),
    clear: vi.fn(() => {
      map.clear()
    }),
    key: (index: number) => [...map.keys()][index] ?? null,
    get length() {
      return map.size
    },
  }
}

describe('openSampleBook', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetBookStore()
    resetProjectSessionForTests()
    resetThumbCache()
    clearMaking()
    ok.mockClear()
  })

  afterEach(() => {
    clearMaking()
    resetThumbCache()
    vi.useRealTimers()
    resetBookStore()
    resetProjectSessionForTests()
  })

  it('opens the 91 photos in kit order, the title and 280 × 210, with no library', async () => {
    const result = await openSampleBook({ fetch: ok })

    expect(result).toEqual({ ok: true })
    expect(ok.mock.calls[0]?.[0]).toBe(photoSrc('01', 160))
    expect(PHOTOS[0]?.id).toBe('01')
    const { book } = getBookStoreSnapshot()
    expect(book.title).toBe(SAMPLE_TITLE)
    expect(SAMPLE_TITLE).toBe('Thailand, summer 2026')
    expect(book.settings.trim).toEqual({ widthMm: 280, heightMm: 210 })
    expect(SAMPLE_TRIM).toEqual({ widthMm: 280, heightMm: 210 })
    expect(book.spreads).toHaveLength(3)
    expect(book.gallery).toHaveLength(91)
    expect(book.gallery).toEqual(PHOTOS.map((p) => `sample-${p.id}`))
    const first = PHOTOS[0]
    assert(first !== undefined, 'expected the kit photos')
    expect(book.assets[`sample-${first.id}`]).toEqual({
      sourceRootId: SAMPLE_ROOT_ID,
      relativePath: fileName(first.id),
      widthPx: first.w,
      heightPx: first.h,
      mime: 'image/webp',
      meta: { title: first.alt },
    })
    // no identity → no DerivedCache key → no OPFS write
    expect(getAssetCacheKey(`sample-${first.id}`)).toBeUndefined()
    expect(getRegisteredAssetSource(SAMPLE_ROOT_ID)).toBeDefined()
    expect(getProjectSessionSnapshot()).toMatchObject({
      surface: 'editor',
      bookId: null,
      libraryOpen: false,
      dirty: false,
    })
  })

  it('M288: every photo gets its thumb from the host at 640, with no cache key', async () => {
    expect(await openSampleBook({ fetch: ok })).toEqual({ ok: true })
    await vi.advanceTimersByTimeAsync(0)

    expect(ok.mock.calls.map(([url]) => url)).toEqual([
      photoSrc('01', 160),
      ...PHOTOS.map((p) => photoSrc(p.id, 640)),
    ])
    for (const p of PHOTOS) {
      expect(getAssetCacheKey(`sample-${p.id}`)).toBeUndefined()
      expect(getThumbUrl(`sample-${p.id}`)).toMatch(/^blob:/)
    }
  })

  it('M299: is made as a folder is: reading as the thumbs land, then sorted and placed', async () => {
    const phases: string[] = []
    const stop = subscribeMaking(() => {
      const now = getMakingSnapshot()
      if (now !== null && phases.at(-1) !== now.phase) phases.push(now.phase)
    })
    expect(await openSampleBook({ fetch: ok })).toEqual({ ok: true })
    expect(getMakingSnapshot()).toMatchObject({
      phase: 'reading',
      total: 91,
      read: 0,
    })
    expect(getBookStoreSnapshot().book.spreads).toHaveLength(3)

    await vi.advanceTimersByTimeAsync(0)
    stop()

    expect(phases).toEqual(['reading', 'sorting', 'placing', 'done'])
    const { book } = getBookStoreSnapshot()
    expect(getMakingSnapshot()).toMatchObject({
      phase: 'done',
      read: 91,
      ids: PHOTOS.map((p) => `sample-${p.id}`),
    })
    const placed = spreadPlacedIds(book.spreads)
    expect(placed.size).toBeGreaterThanOrEqual(80)
    expect(book.spreads.length).toBeGreaterThan(3)
  })

  it('M305: each photo is named by its file and described by the kit', async () => {
    await openSampleBook({ fetch: ok })
    // the names land in the store's chunked flushes, as a folder's do
    await vi.advanceTimersByTimeAsync(2_000)

    expect(getAssetDisplayName('sample-03')).toBe('03.webp')
    const third = PHOTOS[2]
    assert(third !== undefined, 'expected the kit photos')
    expect(getBookStoreSnapshot().sessionMeta.get('sample-03')).toEqual({
      name: '03.webp',
      correctedWidth: third.w,
      correctedHeight: third.h,
      orientation: 1,
      aspect: third.w / third.h,
    })
    for (const p of PHOTOS) {
      expect(getAssetDisplayName(`sample-${p.id}`)).toBe(fileName(p.id))
      expect(
        getBookStoreSnapshot().book.assets[`sample-${p.id}`]?.meta,
      ).toEqual({ title: p.alt })
    }
  })

  it('left while reading: nothing is placed and its making is forgotten', async () => {
    const held: (() => void)[] = []
    const slow = vi.fn<typeof fetch>((input) =>
      typeof input === 'string' && input.endsWith('-160.webp')
        ? ok(input)
        : new Promise((resolve) => {
            held.push(() => {
              resolve(new Response(new Uint8Array([1]), { status: 200 }))
            })
          }),
    )
    await openSampleBook({ fetch: slow })
    for (const go of held.splice(0, 2)) go()
    await vi.advanceTimersByTimeAsync(0)
    expect(getMakingSnapshot()).toMatchObject({ phase: 'reading', read: 2 })

    resetProjectSessionForTests()
    for (const go of held) go()
    await vi.advanceTimersByTimeAsync(0)

    expect(getMakingSnapshot()).toBeNull()
  })

  it('M312: Skip while reading places the book at once; the thumbs go on landing', async () => {
    const held: (() => void)[] = []
    const slow = vi.fn<typeof fetch>((input) =>
      typeof input === 'string' && input.endsWith('-160.webp')
        ? ok(input)
        : new Promise((resolve) => {
            held.push(() => {
              resolve(new Response(new Uint8Array([1]), { status: 200 }))
            })
          }),
    )
    await openSampleBook({ fetch: slow })
    for (const go of held.splice(0, 2)) go()
    await vi.advanceTimersByTimeAsync(0)
    expect(getMakingSnapshot()).toMatchObject({ phase: 'reading', read: 2 })
    expect(spreadPlacedIds(getBookStoreSnapshot().book.spreads).size).toBe(0)

    skipMaking()
    await vi.advanceTimersByTimeAsync(0)

    expect(getMakingSnapshot()).toMatchObject({
      phase: 'done',
      read: 91,
      skipped: true,
    })
    const { book } = getBookStoreSnapshot()
    expect(spreadPlacedIds(book.spreads).size).toBeGreaterThanOrEqual(80)
    expect(book.spreads.length).toBeGreaterThan(3)
    // the reading goes on after the skip: every photo still gets its thumb, the making stays done
    while (held.length > 0) {
      for (const go of held.splice(0)) go()
      await vi.advanceTimersByTimeAsync(0)
    }
    for (const p of PHOTOS)
      expect(getThumbUrl(`sample-${p.id}`)).toMatch(/^blob:/)
    expect(getMakingSnapshot()).toMatchObject({ phase: 'done', read: 91 })
  })

  it('a Skip of a later making does not place the sample once it is left', async () => {
    const held: (() => void)[] = []
    const slow = vi.fn<typeof fetch>((input) =>
      typeof input === 'string' && input.endsWith('-160.webp')
        ? ok(input)
        : new Promise((resolve) => {
            held.push(() => {
              resolve(new Response(null, { status: 503 }))
            })
          }),
    )
    await openSampleBook({ fetch: slow })
    resetProjectSessionForTests()
    beginMaking(5)
    skipMaking()
    await vi.advanceTimersByTimeAsync(0)

    expect(getMakingSnapshot()).toMatchObject({
      phase: 'reading',
      total: 5,
      skipped: true,
    })
    for (const go of held) go()
  })

  it('left while reading, a making begun since is kept', async () => {
    const held: (() => void)[] = []
    const slow = vi.fn<typeof fetch>((input) =>
      typeof input === 'string' && input.endsWith('-160.webp')
        ? ok(input)
        : new Promise((resolve) => {
            held.push(() => {
              // a failed read has no body to read: the sample's making ends within this turn's microtasks
              resolve(new Response(null, { status: 503 }))
            })
          }),
    )
    await openSampleBook({ fetch: slow })

    resetProjectSessionForTests()
    beginMaking(91)
    reportMakingRead(1, 91)
    for (const go of held) go()
    await vi.advanceTimersByTimeAsync(0)

    expect(getMakingSnapshot()).toMatchObject({ phase: 'reading', read: 1 })
  })

  it('a book opened after the sample gets none of its thumbs', async () => {
    const held: (() => void)[] = []
    const slow = vi.fn<typeof fetch>((input) =>
      typeof input === 'string' && input.endsWith('-160.webp')
        ? ok(input)
        : new Promise((resolve) => {
            held.push(() => {
              resolve(new Response(new Uint8Array([1]), { status: 200 }))
            })
          }),
    )
    expect(await openSampleBook({ fetch: slow })).toEqual({ ok: true })
    expect(held).toHaveLength(4)

    resetProjectSessionForTests()
    for (const go of held) go()
    await vi.advanceTimersByTimeAsync(0)

    expect(slow).toHaveBeenCalledTimes(5)
    expect(getThumbUrl('sample-01')).toBeUndefined()
  })

  it('writes nothing, even after an edit, with a library bound', async () => {
    const storage = createMemoryLibraryStorage()
    const session = createMemorySessionState()
    const storageKey = memoryStorageKey()
    const leaveCopy = memoryStorageKey()
    configureProjectSession({
      session,
      createStorage: () => storage,
      storageKey,
      leaveCopyStorage: leaveCopy,
      autosaveDebounceMs: 10,
    })
    await attachLibraryForTests({ storage, session })
    await leaveEditorForLibrary()
    const before = await listLibraryBooks()
    assert(before.ok, 'expected the book list')
    expect(getProjectSessionSnapshot().surface).toBe('library')
    const spies = [
      ...spyAll(storage),
      ...spyAll(session),
      storageKey.setItem,
      storageKey.removeItem,
      leaveCopy.setItem,
      leaveCopy.removeItem,
    ]
    for (const spy of spies) spy.mockClear()

    expect(await openSampleBook({ fetch: ok })).toEqual({ ok: true })
    const spreadId = getBookStoreSnapshot().book.spreads[0]?.id
    assert(spreadId !== undefined, 'expected a spread')
    dispatchBookOp({ type: 'applyTemplate', spreadId, templateId: '2-up' })
    await vi.advanceTimersByTimeAsync(5_000)
    expect(saveBeforePageLeave()).toBe(false)

    expect(getBookStoreSnapshot().book.spreads[0]?.templateId).toBe('2-up')
    expect(getProjectSessionSnapshot()).toMatchObject({
      surface: 'editor',
      bookId: null,
      dirty: false,
      savePhase: 'idle',
    })
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
    const after = await listLibraryBooks()
    assert(after.ok, 'expected the book list')
    expect(after.value).toHaveLength(before.value.length)
  })

  it('drops the roots of the earlier session book', async () => {
    registerAssetSource('earlier-root', createMemoryAssetSource())

    await openSampleBook({ fetch: ok })

    expect(getRegisteredAssetSource('earlier-root')).toBeUndefined()
  })

  it('refuses while a library book is open', async () => {
    const storage = createMemoryLibraryStorage()
    const session = createMemorySessionState()
    configureProjectSession({ session, createStorage: () => storage })
    await attachLibraryForTests({ storage, session })
    const open = getBookStoreSnapshot().book

    expect(await openSampleBook({ fetch: ok })).toEqual({
      ok: false,
      code: 'book-open',
    })
    expect(getBookStoreSnapshot().book).toBe(open)
    // the gate's read only: no thumb of a sample that did not open
    await vi.advanceTimersByTimeAsync(0)
    expect(ok).toHaveBeenCalledTimes(1)
    // and no making of a book that did not open
    expect(getMakingSnapshot()).toBeNull()
  })

  it('stays where it was when the host fails', async () => {
    const before = getProjectSessionSnapshot()
    const book = getBookStoreSnapshot().book

    const result = await openSampleBook({
      fetch: () => Promise.resolve(new Response(null, { status: 503 })),
    })

    expect(result).toEqual({ ok: false, code: 'sample-missing' })
    expect(getProjectSessionSnapshot().surface).toBe(before.surface)
    expect(getBookStoreSnapshot().book).toBe(book)
    expect(getRegisteredAssetSource(SAMPLE_ROOT_ID)).toBeUndefined()
  })
})
