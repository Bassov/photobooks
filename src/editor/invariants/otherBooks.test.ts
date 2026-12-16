/**
 * FV2-8 invariant: an operation on book A never touches book B. A two-book
 * library on each storage adapter; every operation runs on the open book A,
 * then every file / record of book B must be byte-identical and B's folder
 * must hold no new file.
 */
import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetScanWorker } from '../../assets'
import { stubScanWorker } from '../../assets/scanWorkerMock.test-helpers'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import { resetAssetSources } from '../../photo/assetSources'
import { createMemorySessionState, publishBook } from '../../project'
import {
  invariantLibraries,
  type InvariantLibrary,
} from '../../project/otherBooks.test-helpers'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from '../bookStore'
import { freezeForExport, runExportSite } from '../export/exportSiteRun'
import {
  installEditorLeaveSave,
  installEditorSaveShortcut,
} from '../installEditorSaveShortcut'
import {
  attachLibraryForTests,
  configureProjectSession,
  createBookInLibrary,
  getProjectSessionSnapshot,
  resetProjectSessionForTests,
  saveBookNow,
} from '../projectSession'
import { resetThumbCache } from '../thumbCache'

const runImportBatch = vi.hoisted(() => vi.fn())

vi.mock('../../photo/assetPool', async () => {
  const actual = await vi.importActual<typeof import('../../photo/assetPool')>(
    '../../photo/assetPool',
  )
  return {
    ...actual,
    runImportBatch: (...args: unknown[]): unknown =>
      runImportBatch(...args) as unknown,
  }
})

import { importPhotoFiles } from '../importPhotos'

const BOOK_B = 'book-b'

interface BatchItem {
  assetId: string
  file: File
}

/** The photo worker stand-in: every file decodes to a 10×10 preview. */
function decodeEveryFile(
  items: BatchItem[],
  options?: {
    onResult?: (result: object) => void
    onProgress?: (state: object) => void
  },
) {
  const results = items.map((item) => {
    const result = {
      assetId: item.assetId,
      name: item.file.name,
      correctedWidth: 10,
      correctedHeight: 10,
      orientation: 1,
      previewBuffer: new Uint8Array([9]).buffer,
      previewMimeType: 'image/jpeg',
    }
    options?.onResult?.(result)
    return result
  })
  options?.onProgress?.({
    total: items.length,
    completed: items.length,
    errors: [],
    running: false,
  })
  return Promise.resolve({ results, errors: [] })
}

/** Book B: a placed photo, a published revision and a font beside it. */
async function seedBookB(library: InvariantLibrary): Promise<void> {
  const { storage } = library
  const book = { ...makeBookWithAsset('b-photo'), id: BOOK_B, title: 'B' }
  assert.ok((await storage.createBook(book)).ok)
  const { meta, revision } = publishBook({}, book, 1_000)
  assert.ok((await storage.savePublished(revision)).ok)
  assert.ok((await storage.updateLibrary(() => meta)).ok)
  await library.writeBookFile(BOOK_B, 'b-font.woff2', new Uint8Array([1, 2]))
}

/** The open book A, created in the library after B; returns its id. */
async function openBookA(library: InvariantLibrary): Promise<string> {
  const session = createMemorySessionState()
  configureProjectSession({
    session,
    createStorage: () => library.storage,
    autosaveDebounceMs: 1,
  })
  assert.ok(
    (await attachLibraryForTests({ storage: library.storage, session })).ok,
  )
  const created = await createBookInLibrary('A')
  assert.ok(created.ok)
  return created.value.id
}

/** A user edit on the open book: the first spread takes a 2-up layout. */
function editBookA(): void {
  const spreadId = getBookStoreSnapshot().book.spreads[0]?.id
  assert.ok(spreadId)
  dispatchBookOp({ type: 'applyTemplate', spreadId, templateId: '2-up' })
}

/** The open book's spreads and gallery reached storage (the op did write A). */
async function expectBookASaved(
  library: InvariantLibrary,
  bookA: string,
): Promise<void> {
  await vi.waitFor(async () => {
    const stored = await library.storage.loadBook(bookA)
    assert.ok(stored.ok)
    const open = getBookStoreSnapshot().book
    expect(stored.value.spreads).toEqual(open.spreads)
    expect(stored.value.gallery).toEqual(open.gallery)
    expect(getProjectSessionSnapshot().saving).toBe(false)
  })
}

describe.each(invariantLibraries)(
  'an operation on book A leaves book B byte-identical (%s)',
  (_name, createLibrary) => {
    let library: InvariantLibrary
    let bookA: string
    let bookBBefore: Record<string, string>

    beforeEach(async () => {
      vi.stubGlobal('indexedDB', new IDBFactory())
      vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
        cb(0)
        return 1
      })
      stubScanWorker()
      runImportBatch.mockReset()
      runImportBatch.mockImplementation(decodeEveryFile)
      resetBookStore()
      resetProjectSessionForTests()
      library = createLibrary()
      await seedBookB(library)
      bookA = await openBookA(library)
      bookBBefore = await library.snapshotBook(BOOK_B)
    })

    /** The invariant: every file / record of B as before, no new file. */
    async function expectBookBUntouched(): Promise<void> {
      expect(await library.snapshotBook(BOOK_B)).toEqual(bookBBefore)
    }

    afterEach(() => {
      resetScanWorker()
      resetBookStore()
      resetProjectSessionForTests()
      resetThumbCache()
      resetAssetSources()
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    })

    it('seeds a book B with its book, revision, summary and files', () => {
      expect(Object.keys(bookBBefore)).toEqual(
        expect.arrayContaining([
          'record:book',
          'record:published',
          'record:summary',
          'record:library.json#books',
        ]),
      )
      expect(bookBBefore['record:published']).toContain('"ok":true')
      expect(bookBBefore['record:library.json#books']).toContain('published')
      expect(bookA).not.toBe(BOOK_B)
    })

    it('Save writes only book A', async () => {
      editBookA()
      saveBookNow()

      await expectBookASaved(library, bookA)
      await expectBookBUntouched()
    })

    it('the Ctrl+S shortcut writes only book A', async () => {
      const uninstall = installEditorSaveShortcut(true)
      editBookA()
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 's', ctrlKey: true }),
      )

      await expectBookASaved(library, bookA)
      uninstall()
      await expectBookBUntouched()
    })

    it('autosave writes only book A', async () => {
      editBookA()

      await expectBookASaved(library, bookA)
      await expectBookBUntouched()
    })

    it('the save on page leave writes only book A', async () => {
      const uninstall = installEditorLeaveSave()
      editBookA()
      window.dispatchEvent(new Event('pagehide'))

      await expectBookASaved(library, bookA)
      uninstall()
      await expectBookBUntouched()
    })

    it('importing photos into book A writes only book A', async () => {
      const photo = new File(
        [new Uint8Array([0xff, 0xd8, 0xff, 0xd9])],
        'a.jpg',
        {
          type: 'image/jpeg',
          lastModified: 1_700_000_000_000,
        },
      )

      await importPhotoFiles([photo], {
        libraryBacked: true,
        sourceRootId: 'root-a',
      })
      await vi.waitFor(() => {
        expect(getBookStoreSnapshot().book.gallery).toHaveLength(1)
      })
      saveBookNow()

      await expectBookASaved(library, bookA)
      const stored = await library.storage.loadBook(bookA)
      assert.ok(stored.ok)
      expect(stored.value.gallery).toHaveLength(1)
      await expectBookBUntouched()
    })

    it("Publish's freeze writes only book A's revision", async () => {
      const frozen = await freezeForExport(
        getBookStoreSnapshot().book,
        library.storage,
        2_000,
      )

      expect(frozen.revisions.map((r) => r.book.id)).toEqual([bookA, BOOK_B])
      expect(await library.storage.loadPublished(bookA)).toMatchObject({
        ok: true,
        value: { publishedAtMs: 2_000 },
      })
      await expectBookBUntouched()
    })

    it('site export writes only book A', async () => {
      const done = { done: { books: 2, files: 1, bytes: 1 } }

      await runExportSite({
        book: getBookStoreSnapshot().book,
        storage: library.storage,
        folder: { name: 'Site' } as FileSystemDirectoryHandle,
        now: () => 3_000,
        requestWrite: () => Promise.resolve(true),
        derivatives: {
          request: () => Promise.resolve([]),
          get: () => Promise.resolve(undefined),
          readSource: () => Promise.resolve(new Blob()),
        },
        loadViewer: () =>
          Promise.resolve({ entry: 'assets/site.js', css: [], files: [] }),
        runWorker: (_request, _transfer, onMessage) => {
          onMessage(done)
        },
        dispatch: () => true,
      })

      expect(await library.storage.loadPublished(bookA)).toMatchObject({
        ok: true,
        value: { publishedAtMs: 3_000 },
      })
      await expectBookBUntouched()
    })
  },
)
