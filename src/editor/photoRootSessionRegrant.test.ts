import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFsaAssetSource,
  createMemoryAssetDirectory,
  resetScanWorker,
  type AssetSource,
} from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import type { Book } from '../core'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { getAssetSource, resetAssetSources } from '../photo/assetSources'
import { createImportFileError } from '../photo/assetPool'
import { createFakeBrowserDirectory } from '../project/fsa/browserDirectory.test-helpers'
import type { SessionIdb, SessionIdbGetResult } from '../project/session/idb'
import * as sourceRootHandles from '../project/session/browserSourceRootHandles'
import * as entryIndex from '../project/session/sourceRootEntryIndex'
import {
  clearRegisteredAssetSources,
  registerAssetSource,
} from './assetSourceRegistry'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import * as bookStore from './bookStore'
import {
  appendImportErrors,
  getImportErrors,
  resetImportErrorsStoreForTests,
} from './importErrorsStore'
import { resetPendingHashesForTests } from './pendingHashes'
import {
  awaitFolderRescanForTests,
  bindPhotoFolder,
  cancelFolderRescan,
  getFolderRescanProgress,
  getPhotoRootSessionSnapshot,
  persistBoundPhotoFolder,
  planRescanPriority,
  regrantPhotoFolder,
  regrantSamePhotoFolder,
  rememberRelinkFolder,
  resetFolderRescanForTests,
  resetPhotoRootSessionForTests,
  restorePhotoFolderForActiveBook,
  setFolderRescanProgressForTests,
  setPhotoAccessPhaseForTests,
  startFolderRescan,
  subscribePhotoRootSession,
  withheldPhotoRootId,
} from './photoRootSession'

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

function createMemoryIdb(): SessionIdb {
  const map = new Map<string, unknown>()
  return {
    get(key): Promise<SessionIdbGetResult> {
      if (!map.has(key)) {
        return Promise.resolve({ present: false })
      }
      return Promise.resolve({ present: true, value: map.get(key) })
    },
    set(key, value) {
      map.set(key, value)
      return Promise.resolve()
    },
    del(key) {
      map.delete(key)
      return Promise.resolve()
    },
    keys() {
      return Promise.resolve([...map.keys()])
    },
    runReadwrite(mutations) {
      for (const mutation of mutations) {
        if (mutation.op === 'set') {
          map.set(mutation.key, mutation.value)
        } else {
          map.delete(mutation.key)
        }
      }
      return Promise.resolve()
    },
  }
}

describe('planRescanPriority', () => {
  const root = 'root-p'
  const asset = (relativePath: string, sourceRootId = root) => ({
    sourceRootId,
    relativePath,
  })

  function book(overrides: Partial<Book>): Book {
    return makeBook(overrides)
  }

  const paths = (refs: { relativePath: string }[]) =>
    refs.map((ref) => ref.relativePath)

  it('puts the visible spread first, then the gallery, then other spreads, then other books', () => {
    const openBook = book({
      spreads: [
        makeSpread({ id: 's0', frames: [makeFrame({ assetId: 'p0' })] }),
        makeSpread({
          id: 's1',
          frames: [makeFrame({ assetId: 'p1' }), makeFrame({})],
        }),
      ],
      gallery: ['g', 'p1'],
      assets: { p0: asset('p0.jpg'), p1: asset('p1.jpg'), g: asset('g.jpg') },
    })
    const refs = planRescanPriority({
      openBook,
      sourceRootId: root,
      visibleSpreadId: 's1',
      otherBookAssets: [
        { assetId: 'o', relativePath: 'o.jpg' },
        { assetId: 'dup', relativePath: 'g.jpg' },
        { assetId: 'empty', relativePath: '' },
      ],
    })
    expect(paths(refs)).toEqual(['p1.jpg', 'g.jpg', 'p0.jpg', 'o.jpg'])
    expect(refs.map((ref) => ref.assetId)).toEqual(['p1', 'g', 'p0', 'o'])
  })

  it('takes the first spread when the visible one is unknown or not given', () => {
    const openBook = book({
      spreads: [
        makeSpread({ id: 's0', frames: [makeFrame({ assetId: 'p0' })] }),
        makeSpread({ id: 's1', frames: [makeFrame({ assetId: 'p1' })] }),
      ],
      gallery: ['p1', 'p0'],
      assets: { p0: asset('p0.jpg'), p1: asset('p1.jpg') },
    })
    for (const visibleSpreadId of [null, 'gone']) {
      const refs = planRescanPriority({
        openBook,
        sourceRootId: root,
        visibleSpreadId,
        otherBookAssets: [],
      })
      expect(paths(refs)).toEqual(['p0.jpg', 'p1.jpg'])
    }
  })

  it('a book with no spreads lists its gallery', () => {
    const openBook = book({
      spreads: [],
      gallery: ['g'],
      assets: { g: asset('g.jpg') },
    })
    for (const visibleSpreadId of [null, 'gone']) {
      expect(
        paths(
          planRescanPriority({
            openBook,
            sourceRootId: root,
            visibleSpreadId,
            otherBookAssets: [],
          }),
        ),
      ).toEqual(['g.jpg'])
    }
  })

  it('leaves out photos of another folder or without a path, and copies only the identity it has', () => {
    const openBook = book({
      spreads: [],
      gallery: ['other', 'nopath', 'unnamed', 'bare', 'full'],
      assets: {
        other: asset('other.jpg', 'root-q'),
        nopath: { sourceRootId: root, relativePath: '' },
        unnamed: { sourceRootId: root },
        bare: asset('bare.jpg'),
        full: {
          ...asset('full.jpg'),
          byteSize: 3,
          mtimeMs: 5,
          contentHash: 'a'.repeat(64),
        },
      },
    })
    const refs = planRescanPriority({
      openBook,
      sourceRootId: root,
      visibleSpreadId: null,
      otherBookAssets: [],
    })
    expect(refs).toStrictEqual([
      { assetId: 'bare', relativePath: 'bare.jpg' },
      {
        assetId: 'full',
        relativePath: 'full.jpg',
        byteSize: 3,
        mtimeMs: 5,
        contentHash: 'a'.repeat(64),
      },
    ])
  })
})

describe('folder re-scan progress state', () => {
  it('a fresh session reads on no unfinished read', async () => {
    vi.resetModules()
    const fresh = await import('./photoRootSession')
    fresh.setFolderRescanProgressForTests({
      total: 2,
      completed: 0,
      running: true,
      phase: 'priority',
    })
    expect(fresh.getFolderRescanProgress()).toStrictEqual({
      total: 2,
      completed: 0,
      running: true,
      phase: 'priority',
    })
    fresh.resetFolderRescanForTests()
    expect(fresh.getFolderRescanProgress()).toBeNull()
  })

  it('reset for tests clears the progress', () => {
    setFolderRescanProgressForTests({
      total: 1,
      completed: 1,
      running: false,
      phase: 'lazy',
    })
    resetFolderRescanForTests()
    expect(getFolderRescanProgress()).toBeNull()
  })
})

describe('regrant', () => {
  const sourceRootIdb = createMemoryIdb()
  const bookPhotoRootIdb = createMemoryIdb()
  const options = { sourceRootIdb, bookPhotoRootIdb }

  beforeEach(() => {
    stubScanWorker()
    const remember = sourceRootHandles.rememberSourceRootHandle
    const recall = sourceRootHandles.recallSourceRootHandle
    const peek = sourceRootHandles.peekSourceRootHandle
    const clearHandle = sourceRootHandles.clearSourceRootHandle
    const setBinding = sourceRootHandles.setBookPhotoRoot
    const getBinding = sourceRootHandles.getBookPhotoRoot
    const clearBinding = sourceRootHandles.clearBookPhotoRoot
    vi.spyOn(sourceRootHandles, 'rememberSourceRootHandle').mockImplementation(
      (id, handle) => remember(id, handle, options),
    )
    vi.spyOn(sourceRootHandles, 'recallSourceRootHandle').mockImplementation(
      (id) => recall(id, options),
    )
    vi.spyOn(sourceRootHandles, 'peekSourceRootHandle').mockImplementation(
      (id) => peek(id, options),
    )
    vi.spyOn(sourceRootHandles, 'clearSourceRootHandle').mockImplementation(
      (id) => clearHandle(id, options),
    )
    vi.spyOn(sourceRootHandles, 'setBookPhotoRoot').mockImplementation(
      (bookId, binding) => setBinding(bookId, binding, options),
    )
    vi.spyOn(sourceRootHandles, 'getBookPhotoRoot').mockImplementation(
      (bookId) => getBinding(bookId, options),
    )
    vi.spyOn(sourceRootHandles, 'clearBookPhotoRoot').mockImplementation(
      (bookId) => clearBinding(bookId, options),
    )
  })

  afterEach(async () => {
    await awaitFolderRescanForTests()
    resetScanWorker()
    vi.restoreAllMocks()
    resetPhotoRootSessionForTests()
    clearRegisteredAssetSources()
    resetAssetSources()
  })

  function openBook(id: string, assets: Record<string, object> = {}): void {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        id,
        gallery: Object.keys(assets),
        assets,
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  }

  const openBookB = (): void => {
    openBook('book-b', {
      a: { sourceRootId: 'root-b', relativePath: 'a.jpg', byteSize: 9 },
    })
  }

  function expectBookBUntouched(): void {
    const { book } = getBookStoreSnapshot()
    expect(book.id).toBe('book-b')
    expect(book.gallery).toStrictEqual(['a'])
    expect(getAssetSource('a')).toBeUndefined()
  }

  /** The next `call` opens book B before it answers. */
  const openBDuring = {
    getBookPhotoRoot: () => {
      const spy = vi.mocked(sourceRootHandles.getBookPhotoRoot)
      const impl = need(spy.getMockImplementation())
      spy.mockImplementationOnce((...args) => {
        openBookB()
        return impl(...args)
      })
    },
    peekSourceRootHandle: () => {
      const spy = vi.mocked(sourceRootHandles.peekSourceRootHandle)
      const impl = need(spy.getMockImplementation())
      spy.mockImplementationOnce((...args) => {
        openBookB()
        return impl(...args)
      })
    },
  }

  async function bookAWithFolder(permission: PermissionState = 'granted') {
    openBook('book-a')
    const directory = createFakeBrowserDirectory({
      name: 'Trip',
      initialPermission: permission,
    })
    directory.writeFile('a.jpg', new Uint8Array([1, 2, 3]))
    const { sourceRootId } = await bindPhotoFolder({
      directory,
      persist: false,
    })
    await persistBoundPhotoFolder(sourceRootId, directory)
    resetPhotoRootSessionForTests()
    clearRegisteredAssetSources()
    resetAssetSources()
    return { directory, sourceRootId }
  }

  const grant = vi.fn(() => Promise.resolve('granted' as const))

  beforeEach(() => {
    grant.mockClear()
  })

  it('the same folder: B opened while the binding is read asks for no handle', async () => {
    const { directory } = await bookAWithFolder()
    openBook('book-a')
    openBDuring.getBookPhotoRoot()
    const peekCalls = vi.mocked(sourceRootHandles.peekSourceRootHandle).mock
      .calls.length

    await expect(regrantSamePhotoFolder(directory)).resolves.toBe(true)

    expect(
      vi.mocked(sourceRootHandles.peekSourceRootHandle).mock.calls.length,
    ).toBe(peekCalls)
    expectBookBUntouched()
  })

  it('the same folder: B opened while the handle is read remembers no handle', async () => {
    const { directory } = await bookAWithFolder()
    openBook('book-a')
    openBDuring.peekSourceRootHandle()
    const rememberCalls = vi.mocked(sourceRootHandles.rememberSourceRootHandle)
      .mock.calls.length

    await expect(regrantSamePhotoFolder(directory)).resolves.toBe(true)

    expect(
      vi.mocked(sourceRootHandles.rememberSourceRootHandle).mock.calls.length,
    ).toBe(rememberCalls)
    expectBookBUntouched()
  })

  it('Allow access: B opened while the binding is read reads no handle and asks nothing', async () => {
    await bookAWithFolder('prompt')
    openBook('book-a')
    openBDuring.getBookPhotoRoot()
    const peekCalls = vi.mocked(sourceRootHandles.peekSourceRootHandle).mock
      .calls.length

    await expect(regrantPhotoFolder(grant)).resolves.toBe('unavailable')

    expect(
      vi.mocked(sourceRootHandles.peekSourceRootHandle).mock.calls.length,
    ).toBe(peekCalls)
    expect(grant).not.toHaveBeenCalled()
    expectBookBUntouched()
  })

  it('Allow access: B opened while the handle is read asks nothing', async () => {
    await bookAWithFolder('prompt')
    openBook('book-a')
    openBDuring.peekSourceRootHandle()

    await expect(regrantPhotoFolder(grant)).resolves.toBe('unavailable')

    expect(grant).not.toHaveBeenCalled()
    expectBookBUntouched()
  })

  it('Allow access refused after B opened: B is not told it was refused', async () => {
    await bookAWithFolder('prompt')
    openBook('book-a')

    const result = await regrantPhotoFolder(() => {
      openBookB()
      return Promise.resolve('denied' as const)
    })

    expect(result).toBe('unavailable')
    expect(getPhotoRootSessionSnapshot().photoAccessRefused).toBe(false)
  })

  it('Allow access with no folder bound and no binding is missing', async () => {
    openBook('book-none')
    await sourceRootHandles.clearBookPhotoRoot('book-none')
    const peekCalls = vi.mocked(sourceRootHandles.peekSourceRootHandle).mock
      .calls.length

    await expect(regrantPhotoFolder(grant)).resolves.toBe('missing')
    expect(grant).not.toHaveBeenCalled()
    // no root to look up: no handle is read
    expect(
      vi.mocked(sourceRootHandles.peekSourceRootHandle).mock.calls.length,
    ).toBe(peekCalls)
  })

  it('the same folder picked again keeps the folder name the session shows', async () => {
    const { directory } = await bookAWithFolder()
    openBook('book-a')
    setPhotoAccessPhaseForTests('idle', 'Shown name')

    await expect(regrantSamePhotoFolder(directory)).resolves.toBe(true)
    await awaitFolderRescanForTests()

    expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('Shown name')
  })

  it('the same folder picked again imports its new photo too', async () => {
    const { directory } = await bookAWithFolder()
    directory.writeFile('new.jpg', new Uint8Array([4, 5, 6]))
    openBook('book-a')

    await expect(regrantSamePhotoFolder(directory)).resolves.toBe(true)
    await awaitFolderRescanForTests()

    const { book } = getBookStoreSnapshot()
    const fresh = need(
      book.gallery.find((id) => book.assets[id]?.relativePath === 'new.jpg'),
    )
    expect(getAssetSource(fresh)?.name).toBe('new.jpg')
  })

  it('Allow access for a folder bound in this session with no binding saved reads it', async () => {
    openBook('book-mem')
    const directory = createFakeBrowserDirectory({ name: 'Mem' })
    directory.writeFile('m.jpg', new Uint8Array([1, 2, 3]))
    const { sourceRootId } = await bindPhotoFolder({ directory })
    await sourceRootHandles.clearBookPhotoRoot('book-mem')

    await expect(regrantPhotoFolder(grant)).resolves.toBe('granted')
    expect(grant).toHaveBeenCalledTimes(1)
    await awaitFolderRescanForTests()
    const { book } = getBookStoreSnapshot()
    expect(
      book.gallery.map((id) => book.assets[id]?.sourceRootId),
    ).toStrictEqual([sourceRootId])
  })

  it('Allow access for a folder whose handle is gone ends the ask and says so', async () => {
    openBook('book-gone')
    const directory = createFakeBrowserDirectory({ name: 'Gone' })
    const { sourceRootId } = await bindPhotoFolder({ directory })
    await sourceRootHandles.clearSourceRootHandle(sourceRootId)
    setPhotoAccessPhaseForTests('permission-required', 'Gone')
    const listener = vi.fn()
    const unsubscribe = subscribePhotoRootSession(listener)

    await expect(regrantPhotoFolder(grant)).resolves.toBe('missing')

    unsubscribe()
    expect(grant).not.toHaveBeenCalled()
    expect(getPhotoRootSessionSnapshot().photoAccessPhase).toBe('idle')
    expect(listener).toHaveBeenCalled()
  })

  it('Allow access the browser cannot ask leaves the folder withheld, not refused', async () => {
    const { sourceRootId } = await bookAWithFolder('prompt')
    openBook('book-a')
    await restorePhotoFolderForActiveBook()

    await expect(
      regrantPhotoFolder(() => Promise.resolve('unavailable' as const)),
    ).resolves.toBe('unavailable')

    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      photoAccessPhase: 'permission-required',
      photoAccessRefused: false,
    })
    expect(withheldPhotoRootId()).toBe(sourceRootId)
  })

  it('Allow access: B opened while the relink folder is asked reads nothing into B', async () => {
    const { directory } = await bookAWithFolder('prompt')
    const away = createFakeBrowserDirectory({
      name: 'Away',
      initialPermission: 'prompt',
    })
    away.writeFile('r.jpg', new Uint8Array([1, 2, 3]))
    await rememberRelinkFolder('relink-away', away)
    openBook('book-a', {
      r: { sourceRootId: 'relink-away', relativePath: 'r.jpg' },
    })
    await restorePhotoFolderForActiveBook()
    directory.enqueueRequestResults('granted')
    away.enqueueRequestResults('granted')

    const result = await regrantPhotoFolder(async (handle) => {
      const state = await handle.requestPermission?.({ mode: 'read' })
      if (handle.name === 'Away') openBookB()
      return state === 'granted' ? 'granted' : 'denied'
    })

    expect(result).toBe('unavailable')
    await awaitFolderRescanForTests()
    expectBookBUntouched()
  })
})

describe('startFolderRescan', () => {
  const sourceRootId = 'root-rescan'

  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    // session meta lands at once, not on the next frame
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    stubScanWorker()
    resetBookStore()
    clearRegisteredAssetSources()
    resetAssetSources()
    resetFolderRescanForTests()
    resetPendingHashesForTests()
    resetImportErrorsStoreForTests()
  })

  afterEach(async () => {
    await awaitFolderRescanForTests()
    resetFolderRescanForTests()
    resetScanWorker()
    clearRegisteredAssetSources()
    resetAssetSources()
    resetBookStore()
    resetPendingHashesForTests()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  function folder(files: Record<string, number>, rootId = sourceRootId) {
    const tree = createMemoryAssetDirectory()
    for (const [path, size] of Object.entries(files)) {
      tree.putFile(path, new Uint8Array(size), 5)
    }
    const fsa = createFsaAssetSource({ rootId, directory: tree.root })
    return fsa
  }

  function register(source: AssetSource, rootId = sourceRootId): void {
    registerAssetSource(rootId, source)
  }

  function openWith(
    assets: Book['assets'],
    sessionMeta = new Map<string, never>(),
    moreGallery: string[] = [],
  ): void {
    resetBookStore({
      book: makeBook({
        spreads: [],
        gallery: [...Object.keys(assets), ...moreGallery],
        assets,
      }),
      sessionMeta,
      importRunning: false,
      importExpectedCount: 0,
    })
  }

  const galleryPaths = () => {
    const { book } = getBookStoreSnapshot()
    return book.gallery.map((id) => book.assets[id]?.relativePath).sort()
  }

  it('reports a known failure once per file name, even when another error names it', async () => {
    register(folder({ 'a/x.jpg': 3, 'b/x.jpg': 3, 'ok.jpg': 3 }))
    const failed = { byteSize: 3, mtimeMs: 5, decodeFailed: true as const }
    await entryIndex.putSourceRootEntryIndex(sourceRootId, {
      version: 1,
      entries: { 'a/x.jpg': failed, 'b/x.jpg': failed },
    })
    appendImportErrors([
      createImportFileError({
        name: 'x.jpg',
        message: 'Not a photo',
        reason: 'unsupported-type',
      }),
    ])

    await startFolderRescan({ sourceRootId, runLazy: false })
    await awaitFolderRescanForTests()

    expect(
      getImportErrors()
        .filter((error) => error.reason === 'decode-failed')
        .map((error) => error.name),
    ).toEqual(['x.jpg'])
  })

  it('cancelled while the entry index is read: the folder is not walked', async () => {
    const fsa = folder({ 'a.jpg': 3 })
    const scanRoot = vi.fn((id: string) => fsa.scanRoot(id))
    register({ ...fsa, scanRoot })
    const read = entryIndex.getSourceRootEntryIndex
    vi.spyOn(entryIndex, 'getSourceRootEntryIndex').mockImplementationOnce(
      (id) => {
        cancelFolderRescan()
        return read(id)
      },
    )

    await startFolderRescan({ sourceRootId, runLazy: false })
    await awaitFolderRescanForTests()

    expect(scanRoot).not.toHaveBeenCalled()
    expect(galleryPaths()).toEqual([])
  })

  it('cancelled while the folder is walked: nothing is listed or remembered', async () => {
    const fsa = folder({ 'a.jpg': 3 })
    register({
      ...fsa,
      scanRoot: (id: string) => {
        cancelFolderRescan()
        return fsa.scanRoot(id)
      },
    })

    await startFolderRescan({ sourceRootId, runLazy: false })
    await awaitFolderRescanForTests()

    expect(galleryPaths()).toEqual([])
    const index = await entryIndex.getSourceRootEntryIndex(sourceRootId)
    expect(index.ok ? index.value : null).toBeNull()
  })

  it('a re-scan reset for tests stops: the walk lists nothing', async () => {
    const fsa = folder({ 'a.jpg': 3 })
    register({
      ...fsa,
      scanRoot: (id: string) => {
        resetFolderRescanForTests()
        return fsa.scanRoot(id)
      },
    })

    await startFolderRescan({ sourceRootId, runLazy: false })

    expect(galleryPaths()).toEqual([])
  })

  it('cancelled while the list is written: a tile of a vanished file stays', async () => {
    register(folder({ 'a.jpg': 3 }))
    await entryIndex.putSourceRootEntryIndex(sourceRootId, {
      version: 1,
      entries: {
        'a.jpg': { byteSize: 3, mtimeMs: 5 },
        'gone.jpg': { byteSize: 3, mtimeMs: 5 },
      },
    })
    openWith({
      v: { sourceRootId, relativePath: 'gone.jpg', byteSize: 3, mtimeMs: 5 },
    })
    const flush = bookStore.awaitPendingGalleryFlush
    vi.spyOn(bookStore, 'awaitPendingGalleryFlush').mockImplementationOnce(
      (yieldFn) => {
        cancelFolderRescan()
        return flush(yieldFn)
      },
    )

    await startFolderRescan({ sourceRootId, runLazy: false })
    await awaitFolderRescanForTests()

    expect(getBookStoreSnapshot().book.gallery).toContain('v')
  })

  it('lists the remembered and the walked photos without marking an import', async () => {
    const fsa = folder({ 'm.jpg': 3, 'n.jpg': 3 })
    let runningDuringWalk: boolean | undefined
    register({
      ...fsa,
      scanRoot: (id: string) => {
        runningDuringWalk = getBookStoreSnapshot().importRunning
        return fsa.scanRoot(id)
      },
    })
    await entryIndex.putSourceRootEntryIndex(sourceRootId, {
      version: 1,
      entries: { 'm.jpg': { byteSize: 3, mtimeMs: 5 } },
    })

    await startFolderRescan({ sourceRootId, runLazy: false })
    await awaitFolderRescanForTests()

    expect(galleryPaths()).toEqual(['m.jpg', 'n.jpg'])
    expect(runningDuringWalk).toBe(false)
    expect(getBookStoreSnapshot().importRunning).toBe(false)
  })

  it('resets the shape only of a photo whose file changed', async () => {
    register(folder({ 'changed.jpg': 4, 'same.jpg': 3, 'bare.jpg': 4 }))
    await entryIndex.putSourceRootEntryIndex(sourceRootId, {
      version: 1,
      entries: {
        'changed.jpg': { byteSize: 3, mtimeMs: 5 },
        'same.jpg': { byteSize: 3, mtimeMs: 5 },
        'bare.jpg': { byteSize: 3, mtimeMs: 5 },
      },
    })
    const meta = (name: string) => ({
      name,
      correctedWidth: 3,
      correctedHeight: 2,
      orientation: 1 as const,
      aspect: 1.5,
    })
    openWith(
      {
        c: {
          sourceRootId,
          relativePath: 'changed.jpg',
          byteSize: 3,
          mtimeMs: 5,
        },
        s: { sourceRootId, relativePath: 'same.jpg', byteSize: 3, mtimeMs: 5 },
        b: { sourceRootId, relativePath: 'bare.jpg', byteSize: 3, mtimeMs: 5 },
      },
      new Map([
        ['c', meta('changed.jpg')],
        ['s', meta('same.jpg')],
      ]) as Map<string, never>,
      // a tile whose record is not there (yet) is passed over
      ['ghost'],
    )

    await startFolderRescan({ sourceRootId, runLazy: false })
    await awaitFolderRescanForTests()

    const { sessionMeta } = getBookStoreSnapshot()
    expect(sessionMeta.get('c')).toMatchObject({ aspect: 1 })
    expect(sessionMeta.get('s')).toMatchObject({ aspect: 1.5 })
    // a changed photo with no shape yet gets none made up
    expect(sessionMeta.get('b')).toBeUndefined()
  })

  it('keeps the content hash of an unchanged file and drops it when size or date changed', async () => {
    register(folder({ 'same.jpg': 3, 'size.jpg': 3, 'date.jpg': 3 }))
    const hash = 'a'.repeat(64)
    openWith({
      same: {
        sourceRootId,
        relativePath: 'same.jpg',
        byteSize: 3,
        mtimeMs: 5,
        contentHash: hash,
      },
      size: {
        sourceRootId,
        relativePath: 'size.jpg',
        byteSize: 4,
        mtimeMs: 5,
        contentHash: hash,
      },
      date: {
        sourceRootId,
        relativePath: 'date.jpg',
        byteSize: 3,
        mtimeMs: 6,
        contentHash: hash,
      },
    })

    await startFolderRescan({ sourceRootId, runLazy: false })
    await awaitFolderRescanForTests()

    const { assets } = getBookStoreSnapshot().book
    expect(assets.same?.contentHash).toBe(hash)
    expect(assets.size).toMatchObject({ byteSize: 3, mtimeMs: 5 })
    expect(assets.size?.contentHash).toBeUndefined()
    expect(assets.date).toMatchObject({ byteSize: 3, mtimeMs: 5 })
    expect(assets.date?.contentHash).toBeUndefined()
  })

  it('a photo of another book in this folder gets its file', async () => {
    // a file the open book does not list (not a photo here): only the other book's ref reads it
    register(folder({ 'x.txt': 3 }))

    await startFolderRescan({
      sourceRootId,
      runLazy: false,
      otherBookAssets: [
        {
          assetId: 'other-x',
          relativePath: 'x.txt',
          byteSize: 3,
          mtimeMs: 5,
          contentHash: 'b'.repeat(64),
        },
      ],
    })
    await awaitFolderRescanForTests()

    expect(getAssetSource('other-x')?.name).toBe('x.txt')
  })

  it('a new re-scan stops the one before it: the earlier folder lists nothing', async () => {
    const first = folder({ 'first.jpg': 3 }, 'root-first')
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    register(
      {
        ...first,
        scanRoot: async (id: string) => {
          await gate
          return first.scanRoot(id)
        },
      },
      'root-first',
    )
    register(folder({ 'second.jpg': 3 }, 'root-second'), 'root-second')

    const firstRun = startFolderRescan({
      sourceRootId: 'root-first',
      runLazy: false,
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    await startFolderRescan({ sourceRootId: 'root-second', runLazy: false })
    await awaitFolderRescanForTests()
    const progress = getFolderRescanProgress()
    release()
    await firstRun
    await awaitFolderRescanForTests()

    expect(galleryPaths()).toEqual(['second.jpg'])
    expect(getFolderRescanProgress()).toStrictEqual(progress)
  })
})
