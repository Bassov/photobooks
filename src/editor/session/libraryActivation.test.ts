import { beforeEach, describe, expect, it, vi } from 'vitest'
import { noteEmptiedOnLoad } from '../../core'
import { restoredStatus } from '../editorStatus'
import {
  makeBook,
  makeCustomPrintProfile,
  makeFrame,
  makeSpread,
} from '../../core/testing/fixtures'
import assert from 'node:assert/strict'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
  type SessionDirectoryHandle,
  type StorageFailureCode,
  type StorageResult,
} from '../../project'
import { createFakeBrowserDirectory } from '../../project/fsa/browserDirectory.test-helpers'
import { LOCK_BANNER_MESSAGE } from './bookLockController'
import {
  createLibraryActivation,
  humanMessageForCode,
  STORAGE_UNAVAILABLE_MESSAGE,
  type LibraryActivation,
} from './libraryActivation'
import { createTestDeps, type TestDeps } from './libraryActivation.test-helpers'

function failure(code: StorageFailureCode): StorageResult<never> {
  return { ok: false, code }
}

function bookWithFrameAsset(id: string, assetId: string) {
  return makeBook({
    id,
    gallery: [],
    assets: { [assetId]: {} },
    spreads: [
      makeSpread({
        frames: [
          makeFrame({ id: 'empty-frame' }),
          makeFrame({
            id: 'filled-frame',
            assetId,
            crop: { zoom: 1, center: { x: 0.5, y: 0.5 } },
          }),
        ],
      }),
      makeSpread({
        id: 'spread-empty',
        frames: [makeFrame({ id: 'frame-empty-spread' })],
      }),
    ],
  })
}

describe('createLibraryActivation', () => {
  let t: TestDeps
  let controller: LibraryActivation

  beforeEach(() => {
    t = createTestDeps()
    controller = createLibraryActivation(t.host)
  })

  it('createLibrary picker cancel leaves state unchanged', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const created = await lib.createBook(makeBook({ id: 'open-book' }))
    expect(created.ok).toBe(true)
    t.storage = lib
    t.libraryId = 'lib-open'
    t.bookId = 'open-book'
    t.heldLocks.add('open-book')
    t.surface = 'editor'
    t.status = { kind: 'open', libraryId: 'lib-open', bookId: 'open-book' }
    t.pickDirectory = () => Promise.resolve(null)

    const result = await controller.createLibrary()
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.homeError).toBe('Library folder was not selected.')
    expect(t.storage).toBe(lib)
    expect(t.libraryId).toBe('lib-open')
    expect(t.bookId).toBe('open-book')
    expect(t.heldLocks.has('open-book')).toBe(true)
    expect(t.surface).toBe('editor')
  })

  it('whenRestoreSettled waits for a pending restore to land', async () => {
    let releaseRecall!: (value: StorageResult<SessionDirectoryHandle>) => void
    t.host.recallLibraryHandle = () =>
      new Promise((resolve) => {
        releaseRecall = resolve
      })
    const restoring = controller.tryRestore()
    let settled = false
    const waiting = controller.whenRestoreSettled().then(() => {
      settled = true
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(settled).toBe(false)
    releaseRecall(failure('not-found'))
    await restoring
    await waiting
    expect(settled).toBe(true)
    expect(t.surface).toBe('welcome')
  })

  it('openLibrary picker cancel leaves state unchanged', async () => {
    t.pickDirectory = () => Promise.resolve(null)
    const result = await controller.openLibrary()
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.homeError).toBe('Library folder was not selected.')
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBeNull()
    expect(t.bookId).toBeNull()
    expect(t.status).toEqual({ kind: 'idle' })
  })

  it('permission denied on selectRecentLibrary leaves library unbound', async () => {
    t.recallResults.set('recent-a', failure('permission-required'))
    const result = await controller.selectRecentLibrary('recent-a')
    expect(result).toEqual({ ok: false, code: 'permission-required' })
    expect(t.accessPhase).toBe('permission-required')
    expect(t.pendingRegrant).toEqual({ libraryId: 'recent-a', bookId: null })
    expect(t.setPendingRegrant).toHaveBeenCalledWith('recent-a', null)
    expect(t.status).toEqual({
      kind: 'error',
      code: 'permission-required',
      action: 'open recent library',
    })
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBeNull()
    expect(t.bookId).toBeNull()
  })

  it('permission denied on tryRestore keeps library id for re-grant', async () => {
    t.persisted = { libraryId: 'lib-r', bookId: 'book-r' }
    t.recallResults.set('lib-r', failure('permission-required'))
    const result = await controller.tryRestore()
    expect(result).toEqual({ ok: true, value: null })
    expect(t.accessPhase).toBe('permission-required')
    expect(t.status).toEqual({
      kind: 'error',
      code: 'permission-required',
      action: 'restore library',
    })
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBe('lib-r')
    expect(t.bookId).toBeNull()
    expect(t.surface).toBe('welcome')
    expect(t.restorePending).toBe(false)
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()
  })

  it('switch open library never writes the previous book into the new library', async () => {
    const libA = createMemoryLibraryStorage()
    const libB = createMemoryLibraryStorage()
    await libA.updateLibrary({})
    await libB.updateLibrary({})
    const bookA = makeBook({
      id: 'book-a',
      gallery: ['asset-a'],
      assets: {
        'asset-a': {
          sourceRootId: 'root-a',
          relativePath: 'a.jpg',
          byteSize: 1,
          mtimeMs: 1,
        },
      },
    })
    const bookB = makeBook({
      id: 'book-b',
      gallery: ['asset-b'],
      assets: {
        'asset-b': {
          sourceRootId: 'root-b',
          relativePath: 'b.jpg',
          byteSize: 1,
          mtimeMs: 1,
        },
      },
    })
    expect((await libA.createBook(bookA)).ok).toBe(true)
    expect((await libB.createBook(bookB)).ok).toBe(true)

    const handleA = createFakeBrowserDirectory({ name: 'LibA' })
    t.storagesByHandle.set('LibA', libA)
    t.storagesByHandle.set('LibB', libB)
    t.resolveIdByHandle.set('LibA', 'lib-a')
    t.resolveIdByHandle.set('LibB', 'lib-b')

    t.storage = libB
    t.libraryId = 'lib-b'
    t.bookId = 'book-b'
    t.book = bookB
    t.heldLocks.add('book-b')
    t.surface = 'editor'

    t.pickDirectory = () => Promise.resolve(handleA)
    const opened = await controller.openLibrary()
    expect(opened.ok).toBe(true)
    expect(t.libraryId).toBe('lib-a')
    // browse mode binds the folder without auto-opening a book
    expect(t.bookId).toBeNull()
    expect(t.surface).toBe('library')

    const listedA = await libA.listBooks()
    expect(listedA.ok).toBe(true)
    assert(listedA.ok, 'expected list A')
    expect(listedA.value.some((entry) => entry.id === 'book-b')).toBe(false)
    const listedB = await libB.listBooks()
    expect(listedB.ok).toBe(true)
    assert(listedB.ok, 'expected list B')
    expect(listedB.value.some((entry) => entry.id === 'book-b')).toBe(true)
  })

  it('new library starts from a clean empty book and does not copy the previous book', async () => {
    const libOld = createMemoryLibraryStorage()
    const libNew = createMemoryLibraryStorage()
    await libOld.updateLibrary({})
    const previous = makeBook({
      id: 'prev-book',
      gallery: ['asset-prev'],
      assets: {
        'asset-prev': {
          sourceRootId: 'root-prev',
          relativePath: 'p.jpg',
          byteSize: 1,
          mtimeMs: 1,
        },
      },
    })
    expect((await libOld.createBook(previous)).ok).toBe(true)

    t.storage = libOld
    t.libraryId = 'lib-old'
    t.bookId = 'prev-book'
    t.book = previous
    t.heldLocks.add('prev-book')
    t.surface = 'editor'
    t.dirty = true

    const handleNew = createFakeBrowserDirectory({ name: 'LibNew' })
    t.storagesByHandle.set('LibNew', libNew)
    t.resolveIdByHandle.set('LibNew', 'lib-new')
    t.pickDirectory = () => Promise.resolve(handleNew)

    const created = await controller.createLibrary()
    expect(created.ok).toBe(true)
    expect(t.libraryId).toBe('lib-new')
    expect(t.bookId).not.toBe('prev-book')
    expect(t.book.gallery).toEqual([])
    expect(t.dirty).toBe(false)
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()

    const listed = await libNew.listBooks()
    expect(listed.ok).toBe(true)
    assert(listed.ok, 'expected list')
    expect(listed.value.some((entry) => entry.id === 'prev-book')).toBe(false)
  })

  it('open empty library never adopts foreign in-memory content', async () => {
    const emptyLib = createMemoryLibraryStorage()
    await emptyLib.updateLibrary({})
    t.book = makeBook({
      id: 'foreign',
      gallery: ['asset-x'],
      assets: {
        'asset-x': {
          sourceRootId: 'root-x',
          relativePath: 'x.jpg',
          byteSize: 1,
          mtimeMs: 1,
        },
      },
    })
    const handle = createFakeBrowserDirectory({ name: 'EmptyLib' })
    t.storagesByHandle.set('EmptyLib', emptyLib)
    t.resolveIdByHandle.set('EmptyLib', 'lib-empty')
    t.pickDirectory = () => Promise.resolve(handle)

    const opened = await controller.openLibrary()
    expect(opened.ok).toBe(true)
    expect(t.book.gallery).toEqual([])
    expect(t.assetClears).toBeGreaterThan(0)
    expect(t.clearAssetSources).toHaveBeenCalled()
    const listed = await emptyLib.listBooks()
    expect(listed.ok).toBe(true)
    assert(listed.ok, 'expected list')
    expect(listed.value.some((entry) => entry.id === 'foreign')).toBe(false)
  })

  it('open empty library clears foreign frame-only content', async () => {
    const emptyLib = createMemoryLibraryStorage()
    await emptyLib.updateLibrary({})
    t.book = bookWithFrameAsset('foreign-frames', 'frame-asset')
    const handle = createFakeBrowserDirectory({ name: 'EmptyFrames' })
    t.storagesByHandle.set('EmptyFrames', emptyLib)
    t.resolveIdByHandle.set('EmptyFrames', 'lib-frames')
    t.pickDirectory = () => Promise.resolve(handle)

    const opened = await controller.openLibrary()
    expect(opened.ok).toBe(true)
    expect(t.book.gallery).toEqual([])
    expect(
      t.book.spreads.some((spread) =>
        spread.frames.some((frame) => frame.assetId !== undefined),
      ),
    ).toBe(false)
    expect(t.clearAssetSources).toHaveBeenCalled()
  })

  it('flush failure aborts createLibrary without releasing the open book', async () => {
    const lib = createMemoryLibraryStorage()
    t.storage = lib
    t.libraryId = 'lib-open'
    t.bookId = 'open-book'
    t.heldLocks.add('open-book')
    t.flushResult = failure('not-found')
    t.pickDirectory = () =>
      Promise.resolve(createFakeBrowserDirectory({ name: 'Ignored' }))

    const result = await controller.createLibrary()
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.storage).toBe(lib)
    expect(t.libraryId).toBe('lib-open')
    expect(t.bookId).toBe('open-book')
    expect(t.heldLocks.has('open-book')).toBe(true)
    expect(t.releaseHeldBookLock).not.toHaveBeenCalled()
  })

  it('createLibrary when already clean skips releaseOpenBook side effects', async () => {
    const libNew = createMemoryLibraryStorage()
    const handleNew = createFakeBrowserDirectory({ name: 'CleanNew' })
    t.storagesByHandle.set('CleanNew', libNew)
    t.resolveIdByHandle.set('CleanNew', 'lib-clean')
    t.pickDirectory = () => Promise.resolve(handleNew)

    expect(t.storage).toBeNull()
    expect(t.bookId).toBeNull()
    t.book = makeBook({ id: 'session-book', gallery: [] })
    const created = await controller.createLibrary()
    expect(created.ok).toBe(true)
    expect(t.setActiveIds).not.toHaveBeenCalled()
    expect(t.setHomeError).toHaveBeenCalledWith(null)
    // browse mode binds without adopting a book id
    expect(t.bookId).toBeNull()
    expect(t.libraryId).toBe('lib-clean')
    expect(t.surface).toBe('library')
    // Empty in-memory book must not be reset on browse bind.
    expect(t.book.id).toBe('session-book')
    expect(t.clearAssetSources).not.toHaveBeenCalled()
  })

  it('createLibrary still releases when storage is bound but bookId is null', async () => {
    const libOld = createMemoryLibraryStorage()
    await libOld.updateLibrary({})
    t.storage = libOld
    t.libraryId = 'lib-old'
    t.bookId = null
    const libNew = createMemoryLibraryStorage()
    const handleNew = createFakeBrowserDirectory({ name: 'ReleasePartial' })
    t.storagesByHandle.set('ReleasePartial', libNew)
    t.resolveIdByHandle.set('ReleasePartial', 'lib-new')
    t.pickDirectory = () => Promise.resolve(handleNew)

    const created = await controller.createLibrary()
    expect(created.ok).toBe(true)
    expect(t.setActiveIds).toHaveBeenCalledWith({
      libraryId: null,
      bookId: null,
    })
    expect(t.setStatus).toHaveBeenCalledWith({ kind: 'idle' })
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.setDirty).toHaveBeenCalledWith(false)
    expect(t.clearBlockedAndPending).toHaveBeenCalled()
    expect(t.releaseHeldBookLock).toHaveBeenCalled()
    expect(t.libraryId).toBe('lib-new')
  })

  it('createLibrary releases when storage is null but stale bookId remains', async () => {
    t.storage = null
    t.bookId = 'stale-book'
    t.libraryId = null
    const libNew = createMemoryLibraryStorage()
    const handleNew = createFakeBrowserDirectory({ name: 'StaleBookId' })
    t.storagesByHandle.set('StaleBookId', libNew)
    t.resolveIdByHandle.set('StaleBookId', 'lib-stale-clear')
    t.pickDirectory = () => Promise.resolve(handleNew)

    const created = await controller.createLibrary()
    expect(created.ok).toBe(true)
    expect(t.setActiveIds).toHaveBeenCalledWith({
      libraryId: null,
      bookId: null,
    })
    expect(t.setStatus).toHaveBeenCalledWith({ kind: 'idle' })
  })

  it('createLibrary updateLibrary failure sets homeError and status action', async () => {
    const lib = createMemoryLibraryStorage()
    lib.updateLibrary = () => Promise.resolve(failure('not-found'))
    const handle = createFakeBrowserDirectory({ name: 'CreateFail' })
    t.storagesByHandle.set('CreateFail', lib)
    t.pickDirectory = () => Promise.resolve(handle)

    const result = await controller.createLibrary()
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.homeError).toBe('Could not create the library folder.')
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'create library',
    })
  })

  it('createLibrary keeps the publish statuses, templates and print profiles of an existing library.json', async () => {
    const lib = createMemoryLibraryStorage()
    const books = { 'book-1': { status: 'published' as const } }
    const templates = [
      {
        id: 'user-a',
        name: 'A',
        pages: 2 as const,
        slots: [{ x: 0, y: 0, w: 50, h: 100 }],
      },
    ]
    const printProfiles = [makeCustomPrintProfile()]
    const defaultPrintProfileId = 'custom-lab'
    await lib.updateLibrary({
      books,
      templates,
      printProfiles,
      defaultPrintProfileId,
    })
    const handle = createFakeBrowserDirectory({ name: 'CreateKeep' })
    t.storagesByHandle.set('CreateKeep', lib)
    t.pickDirectory = () => Promise.resolve(handle)

    const created = await controller.createLibrary()
    expect(created.ok).toBe(true)
    expect(await lib.getLibrary()).toEqual({
      ok: true,
      value: { books, templates, printProfiles, defaultPrintProfileId },
    })
  })

  it('createLibrary writes library.json as one change of the file as stored', async () => {
    const lib = createMemoryLibraryStorage()
    const written: unknown[] = []
    const update = lib.updateLibrary.bind(lib)
    lib.updateLibrary = (change) => {
      written.push(change)
      return update(change)
    }
    const handle = createFakeBrowserDirectory({ name: 'CreateFresh' })
    t.storagesByHandle.set('CreateFresh', lib)
    t.pickDirectory = () => Promise.resolve(handle)

    const created = await controller.createLibrary()
    expect(created.ok).toBe(true)
    expect(written).toHaveLength(1)
    const change = written[0] as (meta: object) => object
    const stored = { books: { b: { status: 'draft' } } }
    expect(change(stored)).toBe(stored)
  })

  it('openLibrary getLibrary failure sets homeError and status action', async () => {
    const lib = createMemoryLibraryStorage()
    lib.getLibrary = () => Promise.resolve(failure('not-found'))
    const handle = createFakeBrowserDirectory({ name: 'OpenFail' })
    t.storagesByHandle.set('OpenFail', lib)
    t.pickDirectory = () => Promise.resolve(handle)

    const result = await controller.openLibrary()
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.homeError).toBe('Could not open the library folder.')
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'open library',
    })
  })

  it('openLibrary flush failure aborts without binding', async () => {
    t.flushResult = failure('corrupted')
    t.pickDirectory = () =>
      Promise.resolve(createFakeBrowserDirectory({ name: 'FlushOpen' }))
    t.storagesByHandle.set('FlushOpen', createMemoryLibraryStorage())

    const result = await controller.openLibrary()
    expect(result).toEqual({ ok: false, code: 'corrupted' })
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBeNull()
  })

  it('activateLoadedBook returns not-found when libraryId is missing', async () => {
    t.libraryId = null
    const result = await controller.activateLoadedBook(
      makeBook({ id: 'orphan', gallery: [] }),
    )
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.bookId).toBeNull()
    expect(t.resetAutosave).not.toHaveBeenCalled()
  })

  it('activateLoadedBook returns lock failure without mutating book state', async () => {
    t.libraryId = 'lib-lock'
    t.takeBookLockResult = failure('locked-elsewhere')
    const result = await controller.activateLoadedBook(
      makeBook({ id: 'locked-book', gallery: [] }),
    )
    expect(result).toEqual({ ok: false, code: 'locked-elsewhere' })
    expect(t.bookId).toBeNull()
    expect(t.persistIds).not.toHaveBeenCalled()
    expect(t.resetAutosave).not.toHaveBeenCalled()
  })

  it('activateLoadedBook success tracks resetAutosave and editor status', async () => {
    t.libraryId = 'lib-ok'
    t.dirty = true
    const next = makeBook({ id: 'activated', gallery: [] })
    const result = await controller.activateLoadedBook(next)
    // A book without masters opens with an empty default "Master A".
    const withDefault = {
      ...next,
      parents: [{ id: 'parent-1', name: 'Master A', frames: [], guides: [] }],
      defaultParentId: 'parent-1',
    }
    expect(result).toEqual({ ok: true, value: withDefault })
    expect(t.book).toEqual(withDefault)
    expect(t.bookId).toBe('activated')
    expect(t.dirty).toBe(false)
    expect(t.persistIds).toHaveBeenCalled()
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.surface).toBe('editor')
    expect(t.editorStatus).toBe('Book restored')
    expect(t.status).toEqual({
      kind: 'open',
      libraryId: 'lib-ok',
      bookId: 'activated',
    })
  })

  it('activateLoadedBook names the photos a damaged save lost', async () => {
    t.libraryId = 'lib-ok'
    const next = makeBook({ id: 'repaired', gallery: [] })
    noteEmptiedOnLoad(next, 2)
    await controller.activateLoadedBook(next)
    expect(t.editorStatus).toBe(
      'Book restored. 2 photos can’t be found; their places are empty',
    )
  })

  it('restoredStatus counts one photo', () => {
    expect(restoredStatus(0)).toBe('Book restored')
    expect(restoredStatus(1)).toBe(
      'Book restored. 1 photo can’t be found; its place is empty',
    )
  })

  it('activateLoadedBook awaits onBookActivated when provided', async () => {
    t.libraryId = 'lib-ok'
    const onBookActivated = vi.fn().mockResolvedValue(undefined)
    t.host.doc.activated = onBookActivated
    const next = makeBook({
      id: 'with-photo-root',
      gallery: [],
      parents: [{ id: 'm', name: 'Master A', frames: [], guides: [] }],
      defaultParentId: 'm',
    })
    // A book that has its default master opens as stored.
    await expect(controller.activateLoadedBook(next)).resolves.toEqual({
      ok: true,
      value: next,
    })
    expect(t.book).toBe(next)
    expect(onBookActivated).toHaveBeenCalledTimes(1)
  })

  // reopen-before-folder-check: the folder check runs behind the open editor
  it('openBookFromHome opens an editable editor while the folder check never ends', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const target = makeBook({ id: 'home-book', gallery: [] })
    expect((await lib.createBook(target)).ok).toBe(true)
    t.storagesByHandle.set('HomeLib', lib)
    t.remembered.set(
      'lib-home',
      createFakeBrowserDirectory({ name: 'HomeLib' }),
    )
    const activated = vi.fn(() => new Promise<void>(() => undefined))
    t.host.doc.activated = activated

    const opened = await controller.openBookFromHome('lib-home', 'home-book')

    expect(opened.ok).toBe(true)
    expect(activated).toHaveBeenCalledTimes(1)
    expect(t.surface).toBe('editor')
    expect(t.host.store.get().actionBusy).toBe(false)
    expect(t.host.store.get().status).toEqual({
      kind: 'open',
      libraryId: 'lib-home',
      bookId: 'home-book',
    })
  })

  it('tryRestore opens an editable editor while the folder check never ends', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const target = makeBook({ id: 'kept-book', gallery: [] })
    expect((await lib.createBook(target)).ok).toBe(true)
    t.storagesByHandle.set('KeptLib', lib)
    t.remembered.set(
      'lib-kept',
      createFakeBrowserDirectory({ name: 'KeptLib' }),
    )
    t.persisted = { libraryId: 'lib-kept', bookId: 'kept-book' }
    t.host.doc.activated = () => new Promise<void>(() => undefined)

    const restored = await controller.tryRestore()
    await controller.whenRestoreSettled()

    expect(restored.ok).toBe(true)
    expect(t.surface).toBe('editor')
    expect(t.host.store.get().actionBusy).toBe(false)
    expect(t.host.store.get().restorePending).toBe(false)
    let checkSettled = false
    void controller.whenFolderCheckSettled().then(() => {
      checkSettled = true
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(checkSettled).toBe(false)
  })

  it('a folder check that fails after the editor opened leaves the book open', async () => {
    t.libraryId = 'lib-ok'
    t.host.doc.activated = () => Promise.reject(new Error('walk failed'))
    const next = makeBook({ id: 'walk-fails', gallery: [] })

    const opened = await controller.activateLoadedBook(next)
    await controller.whenFolderCheckSettled()

    expect(opened.ok).toBe(true)
    expect(t.surface).toBe('editor')
    expect(t.bookId).toBe('walk-fails')
  })

  it('whenFolderCheckSettled waits for the folder check behind the editor', async () => {
    t.libraryId = 'lib-ok'
    let finish = (): void => undefined
    t.host.doc.activated = () =>
      new Promise<void>((resolve) => {
        finish = resolve
      })
    let settled = false
    await controller.activateLoadedBook(makeBook({ id: 'b', gallery: [] }))
    const waiting = controller.whenFolderCheckSettled().then(() => {
      settled = true
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(settled).toBe(false)
    finish()
    await waiting
    expect(settled).toBe(true)
  })

  it('adoptCurrentBookInLibrary fails when storage is missing', async () => {
    t.storage = null
    t.libraryId = 'lib-only'
    const result = await controller.adoptCurrentBookInLibrary()
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'adopt book',
    })
  })

  it('adoptCurrentBookInLibrary fails when libraryId is missing', async () => {
    t.storage = createMemoryLibraryStorage()
    t.libraryId = null
    const result = await controller.adoptCurrentBookInLibrary()
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'adopt book',
    })
  })

  it('adoptCurrentBookInLibrary activates existing empty current book', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const existing = makeBook({ id: 'existing-empty', gallery: [] })
    expect((await lib.createBook(existing)).ok).toBe(true)
    t.storage = lib
    t.libraryId = 'lib-adopt'
    t.book = makeBook({ id: 'existing-empty', gallery: [] })

    const adopted = await controller.adoptCurrentBookInLibrary()
    expect(adopted.ok).toBe(true)
    assert(adopted.ok, 'expected adopt')
    expect(adopted.value.id).toBe('existing-empty')
    expect(t.bookId).toBe('existing-empty')
    expect(t.editorStatus).toBe('Book restored')
    expect(t.resetAutosave).toHaveBeenCalled()
  })

  it('adoptCurrentBookInLibrary keeps contentful current when existing and lock ok', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const existing = makeBook({
      id: 'contentful',
      gallery: ['g1'],
      assets: { g1: {} },
    })
    expect((await lib.createBook(existing)).ok).toBe(true)
    t.storage = lib
    t.libraryId = 'lib-adopt'
    t.book = makeBook({
      id: 'contentful',
      gallery: ['g1'],
      assets: { g1: {} },
    })

    const adopted = await controller.adoptCurrentBookInLibrary()
    expect(adopted).toEqual({ ok: true, value: existing })
    expect(t.bookId).toBe('contentful')
    expect(t.persistIds).toHaveBeenCalled()
    expect(t.status).toEqual({
      kind: 'open',
      libraryId: 'lib-adopt',
      bookId: 'contentful',
    })
    expect(t.editorStatus).toBeNull()
  })

  it('adoptCurrentBookInLibrary returns lock failure for contentful existing', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const existing = makeBook({
      id: 'contentful-lock',
      gallery: ['g1'],
      assets: { g1: {} },
    })
    expect((await lib.createBook(existing)).ok).toBe(true)
    t.storage = lib
    t.libraryId = 'lib-adopt'
    t.book = makeBook({
      id: 'contentful-lock',
      gallery: ['g1'],
      assets: { g1: {} },
    })
    t.takeBookLockResult = failure('locked-elsewhere')

    const adopted = await controller.adoptCurrentBookInLibrary()
    expect(adopted).toEqual({ ok: false, code: 'locked-elsewhere' })
    expect(t.bookId).toBeNull()
    expect(t.persistIds).not.toHaveBeenCalled()
  })

  it('adoptCurrentBookInLibrary createBook failure sets adopt status', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    lib.createBook = () => Promise.resolve(failure('not-found'))
    t.storage = lib
    t.libraryId = 'lib-adopt'
    t.book = makeBook({ id: 'missing-create', gallery: [] })

    const adopted = await controller.adoptCurrentBookInLibrary()
    expect(adopted).toEqual({ ok: false, code: 'not-found' })
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'adopt book',
    })
  })

  it('adoptCurrentBookInLibrary createBook lock failure returns code', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.storage = lib
    t.libraryId = 'lib-adopt'
    t.book = makeBook({ id: 'new-lock-fail', gallery: [] })
    t.takeBookLockResult = failure('locked-elsewhere')

    const adopted = await controller.adoptCurrentBookInLibrary()
    expect(adopted).toEqual({ ok: false, code: 'locked-elsewhere' })
    expect(t.bookId).toBeNull()
  })

  it('adoptCurrentBookInLibrary creates the in-memory book when missing', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.storage = lib
    t.libraryId = 'lib-adopt'
    t.book = makeBook({ id: 'new-adopt', gallery: [] })

    const adopted = await controller.adoptCurrentBookInLibrary()
    expect(adopted.ok).toBe(true)
    assert(adopted.ok, 'expected adopt')
    expect(adopted.value.id).toBe('new-adopt')
    expect(t.bookId).toBe('new-adopt')
    expect(t.editorStatus).toBe('Book created in library')
    expect(t.status).toEqual({
      kind: 'open',
      libraryId: 'lib-adopt',
      bookId: 'new-adopt',
    })
    const loaded = await lib.loadBook('new-adopt')
    expect(loaded.ok).toBe(true)
  })

  it('bindLibrary remember failure rolls back storage and lock', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.host.rememberLibraryHandle = () => Promise.resolve(failure('not-found'))
    controller.setHost(t.host)

    const bound = await controller.bindLibrary(
      'lib-fail',
      createFakeBrowserDirectory({ name: 'Fail' }),
      lib,
      'adopt',
    )
    expect(bound.ok).toBe(false)
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBeNull()
    expect(t.bookId).toBeNull()
    expect(t.surface).toBe('library')
    expect(t.homeError).toBe('Could not remember this library. Try again.')
    expect(t.setHomeError).toHaveBeenCalledWith(
      'Could not remember this library. Try again.',
    )
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'open library',
    })
    expect(t.setStatus).toHaveBeenCalledWith({
      kind: 'error',
      code: 'not-found',
      action: 'open library',
    })
    expect(t.heldLocks.size).toBe(0)
    expect(t.clearAssetSources).toHaveBeenCalled()
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()
    expect(t.setDirty).toHaveBeenCalledWith(false)
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.clearBlockedAndPending).toHaveBeenCalled()
    expect(t.setSurface).toHaveBeenCalledWith('library')
    expect(t.book.id).toBe('empty-book-id')
  })

  it('bindLibrary activation failure rolls back and emits', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    lib.createBook = () => Promise.resolve(failure('not-found'))
    t.book = makeBook({ id: 'will-fail', gallery: [] })

    const bound = await controller.bindLibrary(
      'lib-act-fail',
      createFakeBrowserDirectory({ name: 'ActFail' }),
      lib,
      'adopt',
    )
    expect(bound).toEqual({ ok: false, code: 'not-found' })
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBeNull()
    expect(t.bookId).toBeNull()
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'open library',
    })
    expect(t.emit).toHaveBeenCalled()
  })

  it('bindLibrary open mode fails when storage disappears before list', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.host.doc.withoutDirtyTrackingAsync = async (fn) => {
      t.storage = null
      return fn()
    }
    controller.setHost(t.host)

    const bound = await controller.bindLibrary(
      'lib-gone',
      createFakeBrowserDirectory({ name: 'Gone' }),
      lib,
      'open',
    )
    expect(bound).toEqual({ ok: false, code: 'not-found' })
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'open library',
    })
    expect(t.emit).toHaveBeenCalled()
  })

  it('bindLibrary open mode listBooks failure sets open library status', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    lib.listBooks = () => Promise.resolve(failure('corrupted'))

    const bound = await controller.bindLibrary(
      'lib-list-fail',
      createFakeBrowserDirectory({ name: 'ListFail' }),
      lib,
      'open',
    )
    expect(bound).toEqual({ ok: false, code: 'corrupted' })
    expect(t.setStatus).toHaveBeenCalledWith({
      kind: 'error',
      code: 'corrupted',
      action: 'open library',
    })
    expect(t.status).toEqual({
      kind: 'error',
      code: 'corrupted',
      action: 'open library',
    })
    expect(t.emit).toHaveBeenCalled()
  })

  it('bindLibrary defaults to adopt mode when mode is omitted', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.book = makeBook({ id: 'default-adopt', gallery: [] })

    const bound = await controller.bindLibrary(
      'lib-default-mode',
      createFakeBrowserDirectory({ name: 'DefaultMode' }),
      lib,
    )
    expect(bound.ok).toBe(true)
    expect(t.bookId).toBe('default-adopt')
    expect(t.editorStatus).toBe('Book created in library')
    expect(t.setStatus).toHaveBeenCalledWith({
      kind: 'open',
      libraryId: 'lib-default-mode',
      bookId: null,
    })
    expect(t.setBookId).toHaveBeenCalledWith(null)
    expect(t.persistIds).toHaveBeenCalled()
  })

  it('bindLibrary open prefers current contentful id over earlier contentful', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const other = makeBook({
      id: 'other-filled',
      gallery: ['g1'],
      assets: { g1: {} },
    })
    const current = makeBook({
      id: 'current-filled',
      gallery: ['g2'],
      assets: { g2: {} },
    })
    expect((await lib.createBook(other)).ok).toBe(true)
    expect((await lib.createBook(current)).ok).toBe(true)
    t.book = makeBook({
      id: 'current-filled',
      gallery: ['g2'],
      assets: { g2: {} },
    })

    const bound = await controller.bindLibrary(
      'lib-current-prefer',
      createFakeBrowserDirectory({ name: 'CurrentPrefer' }),
      lib,
      'open',
    )
    expect(bound.ok).toBe(true)
    expect(t.bookId).toBe('current-filled')
    expect(t.book.id).toBe('current-filled')
  })

  it('bindLibrary open empty library leaves empty session book untouched', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.book = makeBook({ id: 'already-empty', gallery: [] })

    const bound = await controller.bindLibrary(
      'lib-empty-keep',
      createFakeBrowserDirectory({ name: 'EmptyKeep' }),
      lib,
      'open',
    )
    expect(bound.ok).toBe(true)
    expect(t.clearAssetSources).not.toHaveBeenCalled()
    expect(t.book.id).toBe('already-empty')
    expect(t.bookId).toBe('already-empty')
  })

  it('bindLibrary success does not clear non-permission access phase', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.accessPhase = 'locked-elsewhere'
    t.book = makeBook({ id: 'keep-phase', gallery: [] })

    const bound = await controller.bindLibrary(
      'lib-keep-phase',
      createFakeBrowserDirectory({ name: 'KeepPhase' }),
      lib,
      'adopt',
    )
    expect(bound.ok).toBe(true)
    expect(t.accessPhase).toBe('locked-elsewhere')
    expect(t.setAccessPhase).not.toHaveBeenCalled()
  })

  it('bindLibrary open mode pickAndActivate failure propagates', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    expect(
      (await lib.createBook(makeBook({ id: 'pick-lock', gallery: [] }))).ok,
    ).toBe(true)
    t.takeBookLockResult = failure('locked-elsewhere')

    const bound = await controller.bindLibrary(
      'lib-pick-fail',
      createFakeBrowserDirectory({ name: 'PickFail' }),
      lib,
      'open',
    )
    expect(bound).toEqual({ ok: false, code: 'locked-elsewhere' })
    expect(t.storage).toBeNull()
    expect(t.emit).toHaveBeenCalled()
  })

  it('bindLibrary open empty library adopt failure after clearing foreign content', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    lib.createBook = () => Promise.resolve(failure('not-found'))
    t.book = makeBook({
      id: 'foreign-clear',
      gallery: ['asset-x'],
      assets: { 'asset-x': {} },
    })

    const bound = await controller.bindLibrary(
      'lib-empty-fail',
      createFakeBrowserDirectory({ name: 'EmptyFail' }),
      lib,
      'open',
    )
    expect(bound).toEqual({ ok: false, code: 'not-found' })
    expect(t.clearAssetSources).toHaveBeenCalled()
    expect(t.book.id).toBe('empty-book-id')
    expect(t.emit).toHaveBeenCalled()
  })

  it('bindLibrary open prefers contentful book and matches current id', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const empty = makeBook({ id: 'empty-one', gallery: [] })
    const contentful = makeBook({
      id: 'match-me',
      gallery: ['g1'],
      assets: { g1: {} },
    })
    expect((await lib.createBook(empty)).ok).toBe(true)
    expect((await lib.createBook(contentful)).ok).toBe(true)
    t.book = makeBook({
      id: 'match-me',
      gallery: ['g1'],
      assets: { g1: {} },
    })

    const bound = await controller.bindLibrary(
      'lib-match',
      createFakeBrowserDirectory({ name: 'Match' }),
      lib,
      'open',
    )
    expect(bound.ok).toBe(true)
    expect(t.bookId).toBe('match-me')
    expect(t.editorStatus).toBe('Book restored')
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()
    expect(t.surface).toBe('editor')
  })

  it('bindLibrary open skips failed loads and prefers first contentful', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const empty = makeBook({ id: 'empty-first', gallery: [] })
    const contentful = makeBook({
      id: 'with-content',
      gallery: ['g1'],
      assets: { g1: {} },
    })
    expect((await lib.createBook(empty)).ok).toBe(true)
    expect((await lib.createBook(contentful)).ok).toBe(true)
    const realLoad = lib.loadBook.bind(lib)
    lib.loadBook = async (id) => {
      if (id === 'empty-first') {
        return failure('not-found')
      }
      return realLoad(id)
    }
    t.book = makeBook({ id: 'other-session', gallery: [] })

    const bound = await controller.bindLibrary(
      'lib-skip',
      createFakeBrowserDirectory({ name: 'Skip' }),
      lib,
      'open',
    )
    expect(bound.ok).toBe(true)
    expect(t.bookId).toBe('with-content')
  })

  it('bindLibrary open adopts when all listed books fail to load', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    expect(
      (await lib.createBook(makeBook({ id: 'ghost', gallery: [] }))).ok,
    ).toBe(true)
    lib.loadBook = () => Promise.resolve(failure('not-found'))
    t.book = makeBook({ id: 'session-adopt', gallery: [] })

    const bound = await controller.bindLibrary(
      'lib-all-fail',
      createFakeBrowserDirectory({ name: 'AllFail' }),
      lib,
      'open',
    )
    expect(bound.ok).toBe(true)
    expect(t.bookId).toBe('session-adopt')
    expect(t.editorStatus).toBe('Book created in library')
  })

  it('bindLibrary open prefers contentful over empty when current id differs', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const empty = makeBook({ id: 'empty-a', gallery: [] })
    const contentful = makeBook({
      id: 'content-b',
      gallery: ['g1'],
      assets: { g1: {} },
    })
    expect((await lib.createBook(empty)).ok).toBe(true)
    expect((await lib.createBook(contentful)).ok).toBe(true)
    t.book = makeBook({ id: 'session-other', gallery: [] })

    const bound = await controller.bindLibrary(
      'lib-prefer',
      createFakeBrowserDirectory({ name: 'Prefer' }),
      lib,
      'open',
    )
    expect(bound.ok).toBe(true)
    expect(t.bookId).toBe('content-b')
  })

  it('bindLibrary open pickAndActivate fails when storage cleared after list', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    expect(
      (await lib.createBook(makeBook({ id: 'listed', gallery: [] }))).ok,
    ).toBe(true)
    const realList = lib.listBooks.bind(lib)
    lib.listBooks = async () => {
      const listed = await realList()
      t.storage = null
      return listed
    }

    const bound = await controller.bindLibrary(
      'lib-pick-storage',
      createFakeBrowserDirectory({ name: 'PickStorage' }),
      lib,
      'open',
    )
    expect(bound).toEqual({ ok: false, code: 'not-found' })
    expect(t.emit).toHaveBeenCalled()
  })

  it('bindLibrary clears permission-required phase on success', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.accessPhase = 'permission-required'
    t.book = makeBook({ id: 'after-perm', gallery: [] })

    const bound = await controller.bindLibrary(
      'lib-perm-clear',
      createFakeBrowserDirectory({ name: 'PermClear' }),
      lib,
      'adopt',
    )
    expect(bound.ok).toBe(true)
    expect(t.accessPhase).toBe('idle')
    expect(t.emit).toHaveBeenCalled()
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.surface).toBe('editor')
  })

  it('selectRecentLibrary catch returns not-found', async () => {
    t.recallThrows.add('boom-lib')
    const result = await controller.selectRecentLibrary('boom-lib')
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.homeError).toBeNull()
  })

  it('selectRecentLibrary non-permission recall sets homeError', async () => {
    t.recallResults.set('missing-lib', failure('not-found'))
    const result = await controller.selectRecentLibrary('missing-lib')
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.homeError).toBe('Could not open that recent library.')
    expect(t.accessPhase).toBe('idle')
  })

  it('selectRecentLibrary listBooks failure sets list books status', async () => {
    const lib = createMemoryLibraryStorage()
    lib.listBooks = () => Promise.resolve(failure('not-found'))
    const handle = createFakeBrowserDirectory({ name: 'RecentList' })
    t.storagesByHandle.set('RecentList', lib)
    t.remembered.set('recent-list', handle)

    const result = await controller.selectRecentLibrary('recent-list')
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.homeError).toBe('Could not list books.')
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'list books',
    })
  })

  it('selectRecentLibrary clears permission-required phase and emits', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const handle = createFakeBrowserDirectory({ name: 'RecentOk' })
    t.storagesByHandle.set('RecentOk', lib)
    t.remembered.set('recent-ok', handle)
    t.accessPhase = 'permission-required'

    const result = await controller.selectRecentLibrary('recent-ok')
    expect(result.ok).toBe(true)
    expect(t.accessPhase).toBe('idle')
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.emit).toHaveBeenCalled()
  })

  it('selectRecentLibrary does not clear locked-elsewhere phase', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const handle = createFakeBrowserDirectory({ name: 'RecentLocked' })
    t.storagesByHandle.set('RecentLocked', lib)
    t.remembered.set('recent-locked', handle)
    t.accessPhase = 'locked-elsewhere'

    const result = await controller.selectRecentLibrary('recent-locked')
    expect(result.ok).toBe(true)
    expect(t.accessPhase).toBe('locked-elsewhere')
    expect(t.setAccessPhase).not.toHaveBeenCalled()
  })

  it('openBookFromHome activates the requested book', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const target = makeBook({ id: 'home-book', gallery: [] })
    expect((await lib.createBook(target)).ok).toBe(true)
    const handle = createFakeBrowserDirectory({ name: 'HomeLib' })
    t.storagesByHandle.set('HomeLib', lib)
    t.remembered.set('lib-home', handle)

    const opened = await controller.openBookFromHome('lib-home', 'home-book')
    expect(opened.ok).toBe(true)
    assert(opened.ok, 'expected open')
    expect(opened.value.id).toBe('home-book')
    expect(t.libraryId).toBe('lib-home')
    expect(t.bookId).toBe('home-book')
    expect(t.surface).toBe('editor')
    expect(t.homeError).toBeNull()
    expect(t.emit).toHaveBeenCalled()
    expect(t.resetAutosave).toHaveBeenCalled()
  })

  it('openBookFromHome uses already-bound storage without recalling', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const target = makeBook({ id: 'bound-book', gallery: [] })
    expect((await lib.createBook(target)).ok).toBe(true)
    t.storage = lib
    t.libraryId = 'lib-bound'
    const recall = vi.fn(t.host.recallLibraryHandle)
    t.host.recallLibraryHandle = recall
    controller.setHost(t.host)

    const opened = await controller.openBookFromHome('lib-bound', 'bound-book')
    expect(opened.ok).toBe(true)
    expect(t.bookId).toBe('bound-book')
    expect(t.surface).toBe('editor')
    expect(recall).not.toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()
  })

  it('openBookFromHome recalls when storage is bound to a different library id', async () => {
    const libBound = createMemoryLibraryStorage()
    const libOther = createMemoryLibraryStorage()
    await libBound.updateLibrary({})
    await libOther.updateLibrary({})
    expect(
      (await libOther.createBook(makeBook({ id: 'other-book', gallery: [] })))
        .ok,
    ).toBe(true)
    t.storage = libBound
    t.libraryId = 'lib-bound'
    const handle = createFakeBrowserDirectory({ name: 'OtherLib' })
    t.storagesByHandle.set('OtherLib', libOther)
    t.remembered.set('lib-other', handle)

    const opened = await controller.openBookFromHome('lib-other', 'other-book')
    expect(opened.ok).toBe(true)
    expect(t.libraryId).toBe('lib-other')
    expect(t.bookId).toBe('other-book')
    expect(t.storage).toBe(libOther)
  })

  it('openBookFromHome bound load failure stays on library without clearing storage', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.storage = lib
    t.libraryId = 'lib-bound'
    t.accessPhase = 'permission-required'
    t.emit.mockClear()
    t.clearBlockedAndPending.mockClear()
    t.setAccessPhase.mockClear()

    const result = await controller.openBookFromHome('lib-bound', 'missing')
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.storage).toBe(lib)
    expect(t.libraryId).toBe('lib-bound')
    expect(t.surface).toBe('library')
    expect(t.homeError).toBe('Could not open that book.')
    expect(t.accessPhase).toBe('idle')
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.clearBlockedAndPending).toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()
  })

  it('openBookFromHome bound activate failure clears assets on library', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    expect(
      (await lib.createBook(makeBook({ id: 'bound-lock-fail', gallery: [] })))
        .ok,
    ).toBe(true)
    t.storage = lib
    t.libraryId = 'lib-bound'
    t.takeBookLockResult = failure('locked-elsewhere')
    t.clearAssetSources.mockClear()
    t.emit.mockClear()

    const result = await controller.openBookFromHome(
      'lib-bound',
      'bound-lock-fail',
    )
    expect(result).toEqual({ ok: false, code: 'locked-elsewhere' })
    expect(t.storage).toBe(lib)
    expect(t.libraryId).toBe('lib-bound')
    expect(t.surface).toBe('library')
    expect(t.editorStatus).toBe('')
    expect(t.clearAssetSources).toHaveBeenCalled()
    expect(t.book.id).toBe('empty-book-id')
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.clearBlockedAndPending).toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()
  })

  it('openBookFromHome catch returns not-found', async () => {
    t.recallThrows.add('lib-throw')
    t.homeError = 'stale'
    const result = await controller.openBookFromHome('lib-throw', 'book-x')
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.setHomeError).toHaveBeenCalledWith(null)
    expect(t.homeError).toBeNull()
  })

  it('openBookFromHome permission denied sets pending regrant for book', async () => {
    t.recallResults.set('lib-perm', failure('permission-required'))
    const result = await controller.openBookFromHome('lib-perm', 'book-perm')
    expect(result).toEqual({ ok: false, code: 'permission-required' })
    expect(t.setPendingRegrant).toHaveBeenCalledWith('lib-perm', 'book-perm')
    expect(t.status).toEqual({
      kind: 'error',
      code: 'permission-required',
      action: 'open book',
    })
    expect(t.accessPhase).toBe('permission-required')
  })

  it('openBookFromHome non-permission recall sets homeError', async () => {
    t.recallResults.set('lib-miss', failure('not-found'))
    const result = await controller.openBookFromHome('lib-miss', 'book-miss')
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.homeError).toBe('Could not open that book.')
  })

  it('openBookFromHome load failure rolls back to home', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const handle = createFakeBrowserDirectory({ name: 'HomeLoadFail' })
    t.storagesByHandle.set('HomeLoadFail', lib)
    t.remembered.set('lib-load-fail', handle)
    t.accessPhase = 'permission-required'

    const result = await controller.openBookFromHome('lib-load-fail', 'missing')
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBeNull()
    expect(t.bookId).toBeNull()
    expect(t.surface).toBe('library')
    expect(t.homeError).toBe('Could not open that book.')
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'open book',
    })
    expect(t.setStatus).toHaveBeenCalledWith({
      kind: 'error',
      code: 'not-found',
      action: 'open book',
    })
    expect(t.accessPhase).toBe('idle')
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.clearBlockedAndPending).toHaveBeenCalled()
    expect(t.setSurface).toHaveBeenCalledWith('library')
    expect(t.emit).toHaveBeenCalled()
    expect(t.persistIds).toHaveBeenCalled()
    expect(t.setLibraryId).toHaveBeenCalledWith(null)
    expect(t.setBookId).toHaveBeenCalledWith(null)
  })

  it('openBookFromHome activate failure rolls back and clears assets', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    expect(
      (await lib.createBook(makeBook({ id: 'lock-fail-book', gallery: [] })))
        .ok,
    ).toBe(true)
    const handle = createFakeBrowserDirectory({ name: 'HomeActFail' })
    t.storagesByHandle.set('HomeActFail', lib)
    t.remembered.set('lib-act-fail', handle)
    t.takeBookLockResult = failure('locked-elsewhere')

    const result = await controller.openBookFromHome(
      'lib-act-fail',
      'lock-fail-book',
    )
    expect(result).toEqual({ ok: false, code: 'locked-elsewhere' })
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBeNull()
    expect(t.bookId).toBeNull()
    expect(t.surface).toBe('library')
    expect(t.homeError).toBe(LOCK_BANNER_MESSAGE)
    expect(t.editorStatus).toBe('')
    expect(t.clearAssetSources).toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()
    expect(t.book.id).toBe('empty-book-id')
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.clearBlockedAndPending).toHaveBeenCalled()
    expect(t.persistIds).toHaveBeenCalled()
    expect(t.setLibraryId).toHaveBeenCalledWith(null)
    expect(t.setBookId).toHaveBeenCalledWith(null)
  })

  it('openBookFromHome remember failure rolls back lock and autosave', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    expect(
      (await lib.createBook(makeBook({ id: 'rem-fail-book', gallery: [] }))).ok,
    ).toBe(true)
    const handle = createFakeBrowserDirectory({ name: 'HomeRemFail' })
    t.storagesByHandle.set('HomeRemFail', lib)
    t.remembered.set('lib-rem-fail', handle)
    t.host.rememberLibraryHandle = () => Promise.resolve(failure('not-found'))
    controller.setHost(t.host)

    const result = await controller.openBookFromHome(
      'lib-rem-fail',
      'rem-fail-book',
    )
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBeNull()
    expect(t.bookId).toBeNull()
    expect(t.surface).toBe('library')
    expect(t.homeError).toBe('Could not remember this library. Try again.')
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'open book',
    })
    expect(t.setStatus).toHaveBeenCalledWith({
      kind: 'error',
      code: 'not-found',
      action: 'open book',
    })
    expect(t.clearAssetSources).toHaveBeenCalled()
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()
    expect(t.setDirty).toHaveBeenCalledWith(false)
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.clearBlockedAndPending).toHaveBeenCalled()
    expect(t.setSurface).toHaveBeenCalledWith('library')
    expect(t.book.id).toBe('empty-book-id')
    expect(t.heldLocks.size).toBe(0)
  })

  it('openBookFromHome clears permission-required before load', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    expect(
      (await lib.createBook(makeBook({ id: 'perm-clear-book', gallery: [] })))
        .ok,
    ).toBe(true)
    const handle = createFakeBrowserDirectory({ name: 'HomePermClear' })
    t.storagesByHandle.set('HomePermClear', lib)
    t.remembered.set('lib-home-perm', handle)
    t.accessPhase = 'permission-required'

    const opened = await controller.openBookFromHome(
      'lib-home-perm',
      'perm-clear-book',
    )
    expect(opened.ok).toBe(true)
    expect(t.accessPhase).toBe('idle')
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.setStatus).toHaveBeenCalledWith({
      kind: 'open',
      libraryId: 'lib-home-perm',
      bookId: null,
    })
    expect(t.setHomeError).toHaveBeenCalledWith(null)
  })

  it('openBookFromHome does not clear locked-elsewhere before load', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    expect(
      (await lib.createBook(makeBook({ id: 'keep-lock-book', gallery: [] })))
        .ok,
    ).toBe(true)
    const handle = createFakeBrowserDirectory({ name: 'HomeKeepLock' })
    t.storagesByHandle.set('HomeKeepLock', lib)
    t.remembered.set('lib-home-keep', handle)
    t.accessPhase = 'locked-elsewhere'

    const opened = await controller.openBookFromHome(
      'lib-home-keep',
      'keep-lock-book',
    )
    expect(opened.ok).toBe(true)
    expect(t.accessPhase).toBe('locked-elsewhere')
  })

  it('tryRestore loads the persisted book when recall succeeds', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const restored = makeBook({ id: 'restored-book', gallery: [] })
    expect((await lib.createBook(restored)).ok).toBe(true)
    const handle = createFakeBrowserDirectory({ name: 'RestoreLib' })
    t.storagesByHandle.set('RestoreLib', lib)
    t.remembered.set('lib-restore', handle)
    t.persisted = { libraryId: 'lib-restore', bookId: 'restored-book' }
    t.activeIds = { libraryId: 'lib-restore', bookId: 'restored-book' }
    t.emit.mockClear()
    let surfaceWhenLoadStarted: string | undefined
    const originalLoad = lib.loadBook.bind(lib)
    lib.loadBook = async (id) => {
      surfaceWhenLoadStarted = t.surface
      return originalLoad(id)
    }

    const result = await controller.tryRestore()
    expect(result.ok).toBe(true)
    assert(result.ok, 'expected restore')
    expect(result.value?.id).toBe('restored-book')
    expect(t.bookId).toBe('restored-book')
    expect(t.surface).toBe('editor')
    expect(t.restorePending).toBe(false)
    expect(t.preferredLibraryId).toBe('lib-restore')
    expect(t.cancelAutosave).toHaveBeenCalled()
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.emit).toHaveBeenCalled()
    // no editor surface while the book loads: it would draw the session's stand-in book (whole-book-page-shape)
    expect(surfaceWhenLoadStarted).toBeDefined()
    expect(surfaceWhenLoadStarted).not.toBe('editor')
    expect(t.setSurface).toHaveBeenCalledTimes(1)
  })

  it('tryRestore with granted handle and no bookId goes to library', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const handle = createFakeBrowserDirectory({ name: 'LibX' })
    t.storagesByHandle.set('LibX', lib)
    t.remembered.set('lib-x', handle)
    t.persisted = { libraryId: 'lib-x', bookId: null }
    t.emit.mockClear()
    let emitsBeforeRestoreDone = 0
    t.setRestorePending.mockImplementation((next: boolean) => {
      if (!next) {
        emitsBeforeRestoreDone = t.emit.mock.calls.length
      }
      t.restorePending = next
    })
    const result = await controller.tryRestore()
    expect(result).toEqual({ ok: true, value: null })
    expect(t.surface).toBe('library')
    expect(t.accessPhase).toBe('idle')
    expect(t.cancelAutosave).toHaveBeenCalled()
    expect(t.setSurface).toHaveBeenCalledWith('library')
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.setRestorePending).toHaveBeenCalledWith(true)
    expect(t.setRestorePending).toHaveBeenCalledWith(false)
    expect(t.emit).toHaveBeenCalled()
    // Mid-restore emit (library surface) before the finally restorePending=false emit.
    expect(emitsBeforeRestoreDone).toBeGreaterThan(1)
    expect(t.restorePending).toBe(false)
  })

  it('tryRestore recall throw goes to welcome', async () => {
    t.persisted = { libraryId: 'lib-throw', bookId: 'book-throw' }
    t.recallThrows.add('lib-throw')
    const result = await controller.tryRestore()
    expect(result).toEqual({ ok: true, value: null })
    expect(t.surface).toBe('welcome')
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBeNull()
    expect(t.bookId).toBeNull()
    expect(t.persisted).toEqual({ libraryId: null, bookId: null })
    expect(t.clearPersistedIdKeys).toHaveBeenCalled()
    expect(t.setActiveIds).toHaveBeenCalledWith({
      libraryId: null,
      bookId: null,
    })
    expect(t.setDirty).toHaveBeenCalledWith(false)
    expect(t.setAccessPhase).toHaveBeenCalledWith('idle')
    expect(t.clearBlockedAndPending).toHaveBeenCalled()
    expect(t.setStatus).toHaveBeenCalledWith({ kind: 'idle' })
    expect(t.setSurface).toHaveBeenCalledWith('welcome')
    expect(t.emit).toHaveBeenCalled()
    expect(t.resetAutosave).toHaveBeenCalled()
  })

  it('tryRestore non-permission recall goes to welcome', async () => {
    // A remembered library (label stored) whose handle is not found is kept.
    t.persisted = { libraryId: 'lib-gone', bookId: 'book-gone' }
    t.activeIds = { libraryId: 'lib-gone', bookId: 'book-gone' }
    t.recallResults.set('lib-gone', failure('not-found'))
    t.labels.set('lib-gone', 'Trip photos')
    t.storage = createMemoryLibraryStorage()
    t.bookId = 'stale-book'
    t.dirty = true
    t.accessPhase = 'locked-elsewhere'
    t.status = { kind: 'open', libraryId: 'lib-gone', bookId: 'stale-book' }
    t.heldLocks.add('stale-book')
    const result = await controller.tryRestore()
    expect(result).toEqual({ ok: true, value: null })
    expect(t.surface).toBe('welcome')
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBe('lib-gone')
    expect(t.bookId).toBeNull()
    expect(t.dirty).toBe(false)
    expect(t.accessPhase).toBe('idle')
    expect(t.heldLocks.size).toBe(0)
    expect(t.libraryMissing).toBe(true)
    expect(t.persisted).toEqual({ libraryId: 'lib-gone', bookId: 'book-gone' })
    expect(t.preferredLibraryId).toBe('lib-gone')
    expect(t.clearPersistedIdKeys).not.toHaveBeenCalled()
    expect(t.setActiveIds).not.toHaveBeenCalled()
    expect(t.clearBlockedAndPending).toHaveBeenCalled()
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.status).toEqual({ kind: 'idle' })
    expect(t.restorePending).toBe(false)
    expect(t.emit).toHaveBeenCalled()
  })

  it('tryRestore forgets a not-found library that has no stored label', async () => {
    t.persisted = { libraryId: 'lib-never', bookId: 'book-never' }
    t.recallResults.set('lib-never', failure('not-found'))
    t.labels.set('other-lib', 'Other')
    const result = await controller.tryRestore()
    expect(result).toEqual({ ok: true, value: null })
    expect(t.surface).toBe('welcome')
    expect(t.libraryId).toBeNull()
    expect(t.libraryMissing).toBe(false)
    expect(t.clearPersistedIdKeys).toHaveBeenCalled()
    expect(t.setActiveIds).toHaveBeenCalledWith({
      libraryId: null,
      bookId: null,
    })
  })

  it('tryRestore keeps other recall failures forgetting even with a label', async () => {
    t.persisted = { libraryId: 'lib-bad', bookId: null }
    t.recallResults.set('lib-bad', failure('corrupted'))
    t.labels.set('lib-bad', 'Bad')
    await controller.tryRestore()
    expect(t.libraryId).toBeNull()
    expect(t.libraryMissing).toBe(false)
    expect(t.clearPersistedIdKeys).toHaveBeenCalled()
  })

  it('tryRestore keeps a granted library whose folder reads NotFoundError', async () => {
    t.persisted = { libraryId: 'lib-del', bookId: 'book-del' }
    t.remembered.set(
      'lib-del',
      createFakeBrowserDirectory({ name: 'DeletedLib' }),
    )
    t.goneFolders.add('DeletedLib')
    const result = await controller.tryRestore()
    expect(result).toEqual({ ok: true, value: null })
    expect(t.surface).toBe('welcome')
    expect(t.storage).toBeNull()
    expect(t.libraryId).toBe('lib-del')
    expect(t.libraryMissing).toBe(true)
    expect(t.clearPersistedIdKeys).not.toHaveBeenCalled()
    expect(t.persisted).toEqual({ libraryId: 'lib-del', bookId: 'book-del' })
  })

  it('retryLibrary (tryRestore again) clears libraryMissing when the folder is back', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.persisted = { libraryId: 'lib-back', bookId: null }
    t.remembered.set(
      'lib-back',
      createFakeBrowserDirectory({ name: 'BackLib' }),
    )
    t.storagesByHandle.set('BackLib', lib)
    t.goneFolders.add('BackLib')
    await controller.tryRestore()
    expect(t.libraryMissing).toBe(true)

    t.goneFolders.delete('BackLib')
    const retried = await controller.tryRestore()
    expect(retried).toEqual({ ok: true, value: null })
    expect(t.libraryMissing).toBe(false)
    expect(t.storage).toBe(lib)
    expect(t.surface).toBe('library')
  })

  it('retryLibrary (tryRestore again) keeps libraryMissing while the folder is still gone', async () => {
    t.persisted = { libraryId: 'lib-still', bookId: null }
    t.recallResults.set('lib-still', failure('not-found'))
    t.labels.set('lib-still', 'Still gone')
    await controller.tryRestore()
    expect(t.libraryMissing).toBe(true)
    const retried = await controller.tryRestore()
    expect(retried).toEqual({ ok: true, value: null })
    expect(t.libraryMissing).toBe(true)
    expect(t.libraryId).toBe('lib-still')
    expect(t.surface).toBe('welcome')
  })

  it('changeLibraryFolder (openLibrary) clears libraryMissing', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const handle = createFakeBrowserDirectory({ name: 'NewLib' })
    t.storagesByHandle.set('NewLib', lib)
    t.resolveIdByHandle.set('NewLib', 'lib-new')
    t.libraryMissing = true
    t.pickDirectory = () => Promise.resolve(handle)
    const opened = await controller.openLibrary()
    expect(opened.ok).toBe(true)
    expect(t.libraryId).toBe('lib-new')
    expect(t.libraryMissing).toBe(false)
  })

  it('switchBackLibrary returns to the folder a change left, only if it was bound', async () => {
    const libOld = createMemoryLibraryStorage()
    const libNew = createMemoryLibraryStorage()
    await libNew.updateLibrary({})
    const oldHandle = createFakeBrowserDirectory({ name: 'OldLib' })
    t.storagesByHandle.set('OldLib', libOld)
    t.storagesByHandle.set('NewLib', libNew)
    t.resolveIdByHandle.set('NewLib', 'lib-new')
    t.remembered.set('lib-old', oldHandle)
    t.libraryId = 'lib-old'
    t.pickDirectory = () =>
      Promise.resolve(createFakeBrowserDirectory({ name: 'NewLib' }))

    // Restore still waits for permission: nothing is bound, nothing to go back to.
    expect((await controller.openLibrary()).ok).toBe(true)
    expect(t.libraryId).toBe('lib-new')
    await expect(controller.switchBackLibrary()).resolves.toEqual(
      failure('not-found'),
    )

    t.storage = libOld
    t.libraryId = 'lib-old'
    expect((await controller.openLibrary()).ok).toBe(true)
    expect((await controller.switchBackLibrary()).ok).toBe(true)
    expect(t.libraryId).toBe('lib-old')
    expect(t.storage).toBe(libOld)
  })

  it('a change of folder under the same id bumps recentsRevision: the shelf reads the books again', async () => {
    const libA = createMemoryLibraryStorage()
    const libB = createMemoryLibraryStorage()
    await libA.updateLibrary({})
    await libB.updateLibrary({})
    t.storagesByHandle.set('A', libA)
    t.storagesByHandle.set('B', libB)
    t.resolveIdByHandle.set('A', 'lib-default')
    t.resolveIdByHandle.set('B', 'lib-default')
    const revision = () => t.host.store.get().recentsRevision
    const answers = ['A', 'B', 'A']
    t.pickDirectory = () =>
      Promise.resolve(
        createFakeBrowserDirectory({ name: answers.shift() ?? 'none' }),
      )

    expect((await controller.openLibrary()).ok).toBe(true)
    const first = revision()
    expect((await controller.openLibrary()).ok).toBe(true)
    expect(t.libraryId).toBe('lib-default')
    expect(revision()).toBe(first + 1)
    expect((await controller.openLibrary()).ok).toBe(true)
    expect(t.libraryId).toBe('lib-default')
    expect(t.storage).toBe(libA)
    expect(revision()).toBe(first + 2)
  })

  it('a cancelled change of folder keeps recentsRevision', async () => {
    const before = t.host.store.get().recentsRevision
    await controller.openLibrary()
    expect(t.host.store.get().recentsRevision).toBe(before)
  })

  it('openLibrary picker cancel keeps libraryMissing', async () => {
    t.libraryMissing = true
    await controller.openLibrary()
    expect(t.libraryMissing).toBe(true)
  })

  it('checkLibraryFolder flags the open library missing when its folder is gone', async () => {
    t.storage = createMemoryLibraryStorage()
    t.libraryId = 'lib-open'
    t.remembered.set(
      'lib-open',
      createFakeBrowserDirectory({ name: 'OpenLib' }),
    )
    t.goneFolders.add('OpenLib')
    t.emit.mockClear()
    await controller.checkLibraryFolder()
    expect(t.libraryMissing).toBe(true)
    expect(t.emit).toHaveBeenCalled()
  })

  it('checkLibraryFolder leaves the flag when the folder reads, the handle is not stored, or no library is open', async () => {
    t.storage = createMemoryLibraryStorage()
    t.libraryId = 'lib-open'
    t.remembered.set(
      'lib-open',
      createFakeBrowserDirectory({ name: 'OpenLib' }),
    )
    await controller.checkLibraryFolder()
    expect(t.libraryMissing).toBe(false)

    t.goneFolders.add('OpenLib')
    t.libraryId = 'lib-unstored'
    await controller.checkLibraryFolder()
    expect(t.libraryMissing).toBe(false)

    t.libraryId = 'lib-open'
    t.storage = null
    await controller.checkLibraryFolder()
    expect(t.libraryMissing).toBe(false)

    t.storage = createMemoryLibraryStorage()
    t.libraryId = null
    t.emit.mockClear()
    const peek = vi.spyOn(t.host, 'peekLibraryHandle')
    await controller.checkLibraryFolder()
    expect(t.libraryMissing).toBe(false)
    expect(t.emit).not.toHaveBeenCalled()
    expect(peek).not.toHaveBeenCalled()
  })

  it('openBookFromHome: a not-found book read flags libraryMissing only when the folder is gone', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    t.storage = lib
    t.libraryId = 'lib-b'
    t.remembered.set('lib-b', createFakeBrowserDirectory({ name: 'LibB' }))

    const present = await controller.openBookFromHome('lib-b', 'no-such-book')
    expect(present).toEqual({ ok: false, code: 'not-found' })
    expect(t.libraryMissing).toBe(false)

    t.goneFolders.add('LibB')
    const gone = await controller.openBookFromHome('lib-b', 'no-such-book')
    expect(gone).toEqual({ ok: false, code: 'not-found' })
    expect(t.libraryMissing).toBe(true)
    expect(t.surface).toBe('library')
  })

  it('openBookFromHome: a non-not-found book read does not probe the folder', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    lib.loadBook = () => Promise.resolve(failure('corrupted'))
    t.storage = lib
    t.libraryId = 'lib-c'
    t.remembered.set('lib-c', createFakeBrowserDirectory({ name: 'LibC' }))
    t.goneFolders.add('LibC')
    await controller.openBookFromHome('lib-c', 'any-book')
    expect(t.libraryMissing).toBe(false)
  })

  it('openBookFromHome through a recalled library clears libraryMissing', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    expect((await lib.createBook(makeBook({ id: 'b1', gallery: [] }))).ok).toBe(
      true,
    )
    t.storagesByHandle.set('RecLib', lib)
    t.remembered.set('lib-rec', createFakeBrowserDirectory({ name: 'RecLib' }))
    t.libraryMissing = true
    const opened = await controller.openBookFromHome('lib-rec', 'b1')
    expect(opened.ok).toBe(true)
    expect(t.libraryMissing).toBe(false)
  })

  it('tryRestore storage-unavailable keeps persisted ids and shows an error on welcome', async () => {
    t.persisted = { libraryId: 'lib-blocked', bookId: 'book-1' }
    t.recallResults.set('lib-blocked', failure('storage-unavailable'))
    t.storage = createMemoryLibraryStorage()
    t.bookId = 'stale-book'
    t.dirty = true
    t.homeError = 'previous error'
    t.heldLocks.add('stale-book')
    const result = await controller.tryRestore()
    expect(result).toEqual({ ok: true, value: null })
    expect(t.surface).toBe('welcome')
    expect(t.storage).toBeNull()
    expect(t.bookId).toBeNull()
    expect(t.dirty).toBe(false)
    expect(t.heldLocks.size).toBe(0)
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.setHomeError).toHaveBeenCalledWith(null)
    expect(t.clearPersistedIdKeys).not.toHaveBeenCalled()
    expect(t.setActiveIds).not.toHaveBeenCalled()
    expect(t.homeError).toBe(STORAGE_UNAVAILABLE_MESSAGE)
    expect(t.status).toEqual({
      kind: 'error',
      code: 'storage-unavailable',
      action: 'restore library',
    })
  })

  it('tryRestore load failure sets restore book status', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const handle = createFakeBrowserDirectory({ name: 'RestoreLoad' })
    t.storagesByHandle.set('RestoreLoad', lib)
    t.remembered.set('lib-restore-load', handle)
    t.persisted = { libraryId: 'lib-restore-load', bookId: 'missing-book' }

    const result = await controller.tryRestore()
    expect(result).toEqual({ ok: false, code: 'not-found' })
    expect(t.homeError).toBe('Could not restore the previous book.')
    expect(t.status).toEqual({
      kind: 'error',
      code: 'not-found',
      action: 'restore book',
    })
    expect(t.setStatus).toHaveBeenCalledWith({
      kind: 'error',
      code: 'not-found',
      action: 'restore book',
    })
    expect(t.setSurface).not.toHaveBeenCalledWith('editor')
    expect(t.setSurface).toHaveBeenCalledWith('library')
    expect(t.surface).toBe('library')
    expect(t.storage).toBe(lib)
    expect(t.libraryId).toBe('lib-restore-load')
  })

  it('tryRestore permission path keeps library id for re-grant', async () => {
    t.persisted = { libraryId: 'lib-r2', bookId: 'book-r2' }
    t.storage = createMemoryLibraryStorage()
    t.recallResults.set('lib-r2', failure('permission-required'))
    t.setPendingRegrant.mockClear()
    const result = await controller.tryRestore()
    expect(result).toEqual({ ok: true, value: null })
    expect(t.setLibraryId).toHaveBeenCalledWith('lib-r2')
    expect(t.setBookId).toHaveBeenCalledWith(null)
    expect(t.storage).toBeNull()
    expect(t.setPendingRegrant).toHaveBeenCalledWith('lib-r2', 'book-r2')
    expect(t.setDirty).toHaveBeenCalledWith(false)
    expect(t.resetAutosave).toHaveBeenCalled()
    expect(t.setSurface).toHaveBeenCalledWith('welcome')
    expect(t.setStatus).toHaveBeenCalledWith({
      kind: 'error',
      code: 'permission-required',
      action: 'restore library',
    })
  })

  it('tryRestore uses defaultLibraryId when persisted libraryId is null', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const restored = makeBook({ id: 'default-book', gallery: [] })
    expect((await lib.createBook(restored)).ok).toBe(true)
    const handle = createFakeBrowserDirectory({ name: 'DefaultLib' })
    t.storagesByHandle.set('DefaultLib', lib)
    t.remembered.set('library', handle)
    t.persisted = { libraryId: null, bookId: 'default-book' }
    t.activeIds = { libraryId: 'library', bookId: 'default-book' }

    const result = await controller.tryRestore()
    expect(result.ok).toBe(true)
    assert(result.ok, 'expected restore')
    expect(result.value?.id).toBe('default-book')
    expect(t.libraryId).toBe('library')
  })

  it('tryRestore preferredLibraryId catch sets null', async () => {
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const restored = makeBook({ id: 'pref-book', gallery: [] })
    expect((await lib.createBook(restored)).ok).toBe(true)
    const handle = createFakeBrowserDirectory({ name: 'PrefLib' })
    t.storagesByHandle.set('PrefLib', lib)
    t.remembered.set('lib-pref', handle)
    t.persisted = { libraryId: 'lib-pref', bookId: 'pref-book' }
    t.getActiveIdsImpl = () => Promise.reject(new Error('active ids boom'))

    const result = await controller.tryRestore()
    expect(result.ok).toBe(true)
    expect(t.preferredLibraryId).toBeNull()
    expect(t.restorePending).toBe(false)
    expect(t.emit).toHaveBeenCalled()
  })

  it('busy skip returns not-found for createLibrary', async () => {
    t.host.store.busy = () => Promise.resolve(undefined)
    controller.setHost(t.host)
    t.pickDirectory = () =>
      Promise.resolve(createFakeBrowserDirectory({ name: 'Busy' }))
    await expect(controller.createLibrary()).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
  })

  it('busy skip returns not-found for openLibrary and selectRecentLibrary', async () => {
    t.host.store.busy = () => Promise.resolve(undefined)
    controller.setHost(t.host)
    await expect(controller.openLibrary()).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(controller.selectRecentLibrary('x')).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
  })

  it('busy skip returns not-found for openBookFromHome and null for tryRestore', async () => {
    t.host.store.busy = () => Promise.resolve(undefined)
    controller.setHost(t.host)
    await expect(controller.openBookFromHome('a', 'b')).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(controller.tryRestore()).resolves.toEqual({
      ok: true,
      value: null,
    })
  })

  it('uses memory session helpers without browser globals', async () => {
    const session = createMemorySessionState()
    const lib = createMemoryLibraryStorage()
    await lib.updateLibrary({})
    const handle = { name: 'MemLib' } as SessionDirectoryHandle
    await session.rememberLibraryHandle('mem', handle, 'MemLib')
    t.storagesByHandle.set('MemLib', lib)
    t.remembered.set('mem', handle)
    t.pickDirectory = () => Promise.resolve(handle as FileSystemDirectoryHandle)
    t.resolveIdByHandle.set('MemLib', 'mem')

    const opened = await controller.openLibrary()
    expect(opened.ok).toBe(true)
    expect(t.libraryId).toBe('mem')
    expect(vi.isFakeTimers()).toBe(false)
  })

  it('humanMessageForCode names lock, storage and permission failures; else the fallback', () => {
    expect(humanMessageForCode('locked-elsewhere', 'fallback')).toBe(
      LOCK_BANNER_MESSAGE,
    )
    expect(humanMessageForCode('storage-unavailable', 'fallback')).toBe(
      STORAGE_UNAVAILABLE_MESSAGE,
    )
    expect(humanMessageForCode('permission-required', 'fallback')).toBe(
      'Folder access is required. Use Grant access and allow write permission.',
    )
    expect(humanMessageForCode('not-found', 'fallback')).toBe('fallback')
    expect(humanMessageForCode('corrupted', 'fallback')).toBe('fallback')
  })

  it('an error status shows its message on the editor status line; open does not', async () => {
    t.storage = null
    t.libraryId = 'lib-only'
    await controller.adoptCurrentBookInLibrary()
    expect(t.editorStatus).toBe('Could not adopt book.')
    expect(t.emit).toHaveBeenCalledTimes(1)

    t.editorStatus = null
    t.storage = createMemoryLibraryStorage()
    await t.storage.updateLibrary({})
    const bound = await controller.bindLibrary(
      'lib-status',
      createFakeBrowserDirectory({ name: 'Status' }),
      t.storage,
      'browse',
    )
    expect(bound.ok).toBe(true)
    expect(t.status).toEqual({
      kind: 'open',
      libraryId: 'lib-status',
      bookId: null,
    })
    expect(t.editorStatus).toBeNull()
  })

  it('permission-required on a recent library writes access-required, then emits', async () => {
    t.recallResults.set('lib-perm', failure('permission-required'))
    const emitted: unknown[] = []
    t.emit.mockImplementation(() => {
      emitted.push({
        pendingRegrant: t.pendingRegrant,
        accessPhase: t.accessPhase,
        status: t.status.kind,
      })
    })
    const result = await controller.selectRecentLibrary('lib-perm')
    expect(result).toEqual({ ok: false, code: 'permission-required' })
    // Home error cleared; access-required written in one emit; then the status.
    expect(emitted).toEqual([
      { pendingRegrant: null, accessPhase: 'idle', status: 'idle' },
      {
        pendingRegrant: { libraryId: 'lib-perm', bookId: null },
        accessPhase: 'permission-required',
        status: 'idle',
      },
      {
        pendingRegrant: { libraryId: 'lib-perm', bookId: null },
        accessPhase: 'permission-required',
        status: 'error',
      },
    ])
    expect(t.editorStatus).toBe(
      'Folder access is required. Use Grant access and allow write permission.',
    )
  })
})
