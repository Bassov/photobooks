import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetScanWorker } from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import { createFakeBrowserDirectory } from '../project/fsa/browserDirectory.test-helpers'
import type { SessionIdb, SessionIdbGetResult } from '../project/session/idb'
import * as sourceRootHandles from '../project/session/browserSourceRootHandles'
import { getAssetSource, resetAssetSources } from '../photo/assetSources'
import type { AssetSource } from '../assets'
import {
  clearRegisteredAssetSources,
  getRegisteredAssetSource,
  registerAssetSource,
} from './assetSourceRegistry'
import type { Spread } from '../core'
import { makeFrame, makeSpread } from '../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from './bookStore'
import { checkForNewPhotos } from './session/bookFromFolder'
import {
  allowAccessPhotoFolderLabel,
  awaitFolderRescanForTests,
  bindPhotoFolder,
  cancelFolderRescan,
  clearBoundPhotoFolderForReplace,
  endUnfinishedRead,
  subscribeFolderRescanProgress,
  type FolderRescanProgress,
  getFolderRescanProgress,
  getPhotoRootSessionSnapshot,
  persistBoundPhotoFolder,
  photoFolderActionLabel,
  photoFolderCheckRunning,
  registerBoundPhotoFolderSource,
  regrantPhotoFolder,
  regrantSamePhotoFolder,
  rememberRelinkFolder,
  rescanPhotoFolderNow,
  resetPhotoRootSessionForTests,
  restorePhotoFolderForActiveBook,
  setFolderRescanProgressForTests,
  setPhotoAccessPhaseForTests,
  setPhotoFolderCheckingForTests,
  startFolderRescan,
  withheldPhotoRootId,
  withheldRelinkRootsForTests,
} from './photoRootSession'
import { detectMissingAssets } from './relink/detect'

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

describe('photoRootSession labels', () => {
  it('Choose vs Change and Allow access copy', () => {
    expect(photoFolderActionLabel(false)).toBe('Choose photo folder…')
    expect(photoFolderActionLabel(true)).toBe('Change photo folder…')
    expect(allowAccessPhotoFolderLabel('Vacation')).toBe(
      'Allow access to Vacation',
    )
    expect(allowAccessPhotoFolderLabel(null)).toBe('Allow access to folder')
  })
})

describe('photoRootSession bind/restore', () => {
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

  afterEach(() => {
    resetScanWorker()
    vi.restoreAllMocks()
    resetPhotoRootSessionForTests()
    clearRegisteredAssetSources()
    resetAssetSources()
  })

  it('bindPhotoFolder registers an FSA root for the book', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Vacation' })
    directory.writeFile('a.jpg', new Uint8Array([1, 2, 3]))
    const { sourceRootId } = await bindPhotoFolder({ directory })
    expect(getRegisteredAssetSource(sourceRootId)).toBeDefined()
    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      hasPhotoFolder: true,
      photoFolderLabel: 'Vacation',
      photoAccessPhase: 'idle',
    })
  })

  it('bindPhotoFolder persist:false defers IDB and UI until persistBoundPhotoFolder', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Later' })
    const { sourceRootId } = await bindPhotoFolder({
      directory,
      persist: false,
      registerSource: false,
    })
    expect(getRegisteredAssetSource(sourceRootId)).toBeUndefined()
    // hasPhotoFolder stays false until persist emits (import scroll window).
    expect(getPhotoRootSessionSnapshot().hasPhotoFolder).toBe(false)
    await persistBoundPhotoFolder(sourceRootId, directory)
    registerBoundPhotoFolderSource(sourceRootId, directory)
    expect(getRegisteredAssetSource(sourceRootId)).toBeDefined()
    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      hasPhotoFolder: true,
      photoFolderLabel: 'Later',
    })
  })

  it('persistBoundPhotoFolder keeps the session binding when IDB writes fail', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Unsaved' })
    const { sourceRootId } = await bindPhotoFolder({
      directory,
      persist: false,
      registerSource: false,
    })
    const bindBook = vi.spyOn(sourceRootHandles, 'setBookPhotoRoot')
    vi.spyOn(sourceRootHandles, 'rememberSourceRootHandle').mockResolvedValue({
      ok: false,
      code: 'storage-unavailable',
    })

    await expect(
      persistBoundPhotoFolder(sourceRootId, directory),
    ).resolves.toBe(false)

    expect(bindBook).not.toHaveBeenCalled()
    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      hasPhotoFolder: true,
      photoFolderLabel: 'Unsaved',
      photoAccessPhase: 'idle',
    })
  })

  it('persistBoundPhotoFolder reports a failed book binding write', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Half' })
    const { sourceRootId } = await bindPhotoFolder({
      directory,
      persist: false,
      registerSource: false,
    })
    vi.spyOn(sourceRootHandles, 'rememberSourceRootHandle').mockResolvedValue({
      ok: true,
      value: undefined,
    })
    vi.spyOn(sourceRootHandles, 'setBookPhotoRoot').mockResolvedValue({
      ok: false,
      code: 'storage-unavailable',
    })

    await expect(
      persistBoundPhotoFolder(sourceRootId, directory),
    ).resolves.toBe(false)
    expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('Half')
  })

  function openBookWithAssets(
    assets: Record<string, { sourceRootId: string; relativePath: string }>,
  ): void {
    const book = getBookStoreSnapshot().book
    resetBookStore({
      book: { ...book, gallery: Object.keys(assets), assets },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  }

  it('rescanPhotoFolderNow is false with no folder bound', async () => {
    await expect(rescanPhotoFolderNow()).resolves.toBe(false)
  })

  it('rescanPhotoFolderNow is false while the folder asks for access', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Asks' })
    await bindPhotoFolder({ directory })
    setPhotoAccessPhaseForTests('permission-required', 'Asks')

    await expect(rescanPhotoFolderNow()).resolves.toBe(false)
  })

  it('rescanPhotoFolderNow is false when the remembered handle lost its grant', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Lost' })
    await bindPhotoFolder({ directory })
    directory.setPermission('prompt')

    await expect(rescanPhotoFolderNow()).resolves.toBe(false)
  })

  it('rescanPhotoFolderNow lists a new file of the bound folder and settles', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Trip' })
    await bindPhotoFolder({ directory })
    directory.writeFile('new.jpg', new Uint8Array([1, 2, 3]))

    await expect(rescanPhotoFolderNow()).resolves.toBe(true)

    const { book } = getBookStoreSnapshot()
    expect(book.gallery.map((id) => book.assets[id]?.relativePath)).toContain(
      'new.jpg',
    )
    expect(getFolderRescanProgress()).toBeNull()
  })

  it('Change folder drops the old folder tiles and binding and stops its re-scan', async () => {
    const first = createFakeBrowserDirectory({ name: 'First' })
    const { sourceRootId: firstRoot } = await bindPhotoFolder({
      directory: first,
    })
    openBookWithAssets({
      old: { sourceRootId: firstRoot, relativePath: 'old.jpg' },
      kept: { sourceRootId: 'root-other', relativePath: 'kept.jpg' },
    })
    setFolderRescanProgressForTests({
      total: 4,
      completed: 1,
      running: true,
      phase: 'lazy',
    })

    const second = createFakeBrowserDirectory({ name: 'Second' })
    const { sourceRootId: secondRoot } = await bindPhotoFolder({
      directory: second,
      replace: true,
    })

    expect(getFolderRescanProgress()).toBeNull()
    expect(getBookStoreSnapshot().book.gallery).toEqual(['kept'])
    const binding = await sourceRootHandles.getBookPhotoRoot(
      getBookStoreSnapshot().book.id,
    )
    expect(binding).toEqual({
      ok: true,
      value: { sourceRootId: secondRoot, label: 'Second' },
    })
    expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('Second')
  })

  it('clearing after a reload uses the remembered binding of the book', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Remembered' })
    const { sourceRootId } = await bindPhotoFolder({ directory })
    openBookWithAssets({
      old: { sourceRootId, relativePath: 'old.jpg' },
    })
    // Reload: no folder in memory, only the IDB binding.
    resetPhotoRootSessionForTests()

    await clearBoundPhotoFolderForReplace()

    expect(getBookStoreSnapshot().book.gallery).toEqual([])
    const binding = await sourceRootHandles.getBookPhotoRoot(
      getBookStoreSnapshot().book.id,
    )
    expect(binding.ok).toBe(false)
    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      hasPhotoFolder: false,
      photoFolderLabel: null,
      photoAccessPhase: 'idle',
    })
  })

  it('clearing a folder bound only in memory drops it without an IDB binding', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Unsaved' })
    const { sourceRootId } = await bindPhotoFolder({
      directory,
      persist: false,
    })
    openBookWithAssets({
      old: { sourceRootId, relativePath: 'old.jpg' },
    })
    const clearHandle = vi.spyOn(sourceRootHandles, 'clearSourceRootHandle')

    await clearBoundPhotoFolderForReplace()

    expect(clearHandle).toHaveBeenCalledWith(sourceRootId)
    expect(getBookStoreSnapshot().book.gallery).toEqual([])
    expect(getPhotoRootSessionSnapshot().hasPhotoFolder).toBe(false)
  })

  it('Change folder keeps the old folder’s photos on a page, the cover, an endpaper and a master', async () => {
    const first = createFakeBrowserDirectory({ name: 'First' })
    const { sourceRootId: root } = await bindPhotoFolder({ directory: first })
    const asset = (name: string) => ({
      sourceRootId: root,
      relativePath: `${name}.jpg`,
    })
    const ids = ['page', 'copy', 'front', 'endpaper', 'master', 'loose']
    const book = getBookStoreSnapshot().book
    resetBookStore({
      book: {
        ...book,
        gallery: ids,
        assets: Object.fromEntries(ids.map((id) => [id, asset(id)])),
        spreads: [
          makeSpread({
            frames: [makeFrame({ assetId: 'page' })],
            parentOverrides: {
              frames: [makeFrame({ id: 'c', assetId: 'copy' })],
            },
          } as Partial<Spread>),
        ],
        cover: {
          ...book.cover,
          front: { ...book.cover.front, assetId: 'front' },
        },
        endpapers: {
          ...book.endpapers,
          back: { ...book.endpapers.back, assetId: 'endpaper' },
        },
        parents: [
          {
            id: 'A',
            name: 'Master',
            frames: [
              makeFrame({ assetId: 'master' }),
              makeFrame({ id: 'empty' }),
            ],
            guides: [],
          },
        ],
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })

    await clearBoundPhotoFolderForReplace()

    const after = getBookStoreSnapshot().book
    expect(after.gallery).toEqual(ids.slice(0, -1))
    expect(after.spreads[0]?.frames[0]?.assetId).toBe('page')
    expect(after.cover.front.assetId).toBe('front')
    expect(after.endpapers.back.assetId).toBe('endpaper')
    expect(after.parents?.[0]?.frames[0]?.assetId).toBe('master')
    expect(Object.keys(after.assets).sort()).toEqual(ids.slice(0, -1).sort())
  })

  it('the re-scan keeps a photo only a master shows when its tile would leave', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Trip' })
    const { sourceRootId } = await bindPhotoFolder({ directory })
    const book = getBookStoreSnapshot().book
    resetBookStore({
      book: {
        ...book,
        gallery: ['master', 'loose'],
        assets: {
          master: { sourceRootId, relativePath: '._master.jpg' },
          loose: { sourceRootId, relativePath: '._loose.jpg' },
        },
        parents: [
          {
            id: 'A',
            name: 'Master',
            frames: [makeFrame({ assetId: 'master' })],
            guides: [],
          },
        ],
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })

    await expect(rescanPhotoFolderNow()).resolves.toBe(true)

    expect(getBookStoreSnapshot().book.gallery).toEqual(['master'])
  })

  it('the book’s own folder picked again reads again under its root', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Trip' })
    directory.writeFile('shot.jpg', new Uint8Array([9, 9, 9]))
    const { sourceRootId } = await bindPhotoFolder({ directory })
    openBookWithAssets({ placed: { sourceRootId, relativePath: 'shot.jpg' } })
    setPhotoAccessPhaseForTests('permission-required', 'Trip')
    clearRegisteredAssetSources()
    const picked = Object.assign(Object.create(directory) as object, {
      isSameEntry: (other: unknown) => Promise.resolve(other === directory),
    }) as FileSystemDirectoryHandle
    // the stored handle answers isSameEntry for the picked one (another object)
    Object.assign(directory, {
      isSameEntry: (other: unknown) => Promise.resolve(other === picked),
    })

    await expect(regrantSamePhotoFolder(picked)).resolves.toBe(true)
    await awaitFolderRescanForTests()

    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      photoAccessPhase: 'idle',
      photoFolderLabel: 'Trip',
    })
    expect(getRegisteredAssetSource(sourceRootId)).toBeDefined()
    expect(getBookStoreSnapshot().book.gallery).toContain('placed')
    const recalled = await sourceRootHandles.peekSourceRootHandle(sourceRootId)
    expect(recalled.ok && recalled.value).toBe(picked)
  })

  it('another folder, or none bound, is not the same folder', async () => {
    const other = createFakeBrowserDirectory({ name: 'Other' })
    await expect(regrantSamePhotoFolder(other)).resolves.toBe(false)

    const directory = createFakeBrowserDirectory({ name: 'Trip' })
    await bindPhotoFolder({ directory })
    await expect(regrantSamePhotoFolder(other)).resolves.toBe(false)
    const throwing = Object.assign(directory, {
      isSameEntry: () => Promise.reject(new Error('gone')),
    })
    await expect(regrantSamePhotoFolder(other)).resolves.toBe(false)
    await expect(regrantSamePhotoFolder(throwing)).resolves.toBe(true)
    await awaitFolderRescanForTests()
  })

  describe('photos removed from the tray', () => {
    function trayPaths(): (string | undefined)[] {
      const { book } = getBookStoreSnapshot()
      return book.gallery.map((id) => book.assets[id]?.relativePath).sort()
    }

    /** A bound folder of a.jpg and b.jpg, both read, then b.jpg removed from the tray. */
    async function bookWithBRemoved(): Promise<{
      directory: ReturnType<typeof createFakeBrowserDirectory>
      sourceRootId: string
    }> {
      resetBookStore()
      // the fake folder dates a file when it is read: one date for every read
      vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)
      const directory = createFakeBrowserDirectory({ name: 'Trip' })
      const { sourceRootId } = await bindPhotoFolder({ directory })
      directory.writeFile('a.jpg', new Uint8Array([1, 2]))
      directory.writeFile('b.jpg', new Uint8Array([3, 4, 5]))
      await expect(rescanPhotoFolderNow()).resolves.toBe(true)
      expect(trayPaths()).toEqual(['a.jpg', 'b.jpg'])
      const { book } = getBookStoreSnapshot()
      const bId = book.gallery.find(
        (id) => book.assets[id]?.relativePath === 'b.jpg',
      )
      dispatchBookOp({
        type: 'removeManyFromGallery',
        assetIds: bId === undefined ? [] : [bId],
      })
      expect(trayPaths()).toEqual(['a.jpg'])
      return { directory, sourceRootId }
    }

    it('Check for new photos neither brings one back nor counts it', async () => {
      await bookWithBRemoved()

      await expect(checkForNewPhotos()).resolves.toBe(0)

      expect(trayPaths()).toEqual(['a.jpg'])
    })

    it('Check for new photos still counts a file new to the folder', async () => {
      const { directory } = await bookWithBRemoved()
      directory.writeFile('c.jpg', new Uint8Array([6]))

      await expect(checkForNewPhotos()).resolves.toBe(1)

      expect(trayPaths()).toEqual(['a.jpg', 'c.jpg'])
    })

    it('opening the book again does not bring one back', async () => {
      await bookWithBRemoved()
      clearRegisteredAssetSources()
      resetPhotoRootSessionForTests()

      await restorePhotoFolderForActiveBook()
      await awaitFolderRescanForTests()

      expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('Trip')
      expect(trayPaths()).toEqual(['a.jpg'])
    })

    it('the same folder chosen again by Change photo folder… brings them back and forgets the list', async () => {
      const { directory } = await bookWithBRemoved()
      expect(getBookStoreSnapshot().book.removedPhotos).toHaveLength(1)

      await expect(regrantSamePhotoFolder(directory)).resolves.toBe(true)
      await awaitFolderRescanForTests()

      expect(trayPaths()).toEqual(['a.jpg', 'b.jpg'])
      expect(getBookStoreSnapshot().book.removedPhotos).toBeUndefined()
    })

    it('another folder chosen by Change photo folder… forgets the old folder’s list', async () => {
      await bookWithBRemoved()
      const other = createFakeBrowserDirectory({ name: 'Other' })

      await bindPhotoFolder({ directory: other, replace: true })

      expect(getBookStoreSnapshot().book.removedPhotos).toBeUndefined()
    })
  })

  it('a stored folder that cannot compare entries is not the picked one', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Trip' })
    await bindPhotoFolder({ directory })
    Object.assign(directory, {
      isSameEntry: () => Promise.reject(new Error('gone')),
    })
    const other = createFakeBrowserDirectory({ name: 'Other' })

    await expect(regrantSamePhotoFolder(other)).resolves.toBe(false)
  })

  it('no book binding and no bound root: nothing to pick again', async () => {
    await sourceRootHandles.clearBookPhotoRoot(getBookStoreSnapshot().book.id)
    const other = createFakeBrowserDirectory({ name: 'Other' })

    await expect(regrantSamePhotoFolder(other)).resolves.toBe(false)
    expect(sourceRootHandles.peekSourceRootHandle).not.toHaveBeenCalled()
  })

  it('a root whose handle is gone is not the same folder', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Trip' })
    const { sourceRootId } = await bindPhotoFolder({ directory })
    await sourceRootHandles.clearSourceRootHandle(sourceRootId)

    await expect(regrantSamePhotoFolder(directory)).resolves.toBe(false)
  })

  it('after a reload the book’s binding names the root, and a cut-short read goes on', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Trip' })
    directory.writeFile('shot.jpg', new Uint8Array([9, 9, 9]))
    const { sourceRootId } = await bindPhotoFolder({
      directory,
      persist: false,
    })
    await persistBoundPhotoFolder(sourceRootId, directory, 'folder')
    // a reload: the session forgot the root and its label
    resetPhotoRootSessionForTests()
    clearRegisteredAssetSources()

    await expect(regrantSamePhotoFolder(directory)).resolves.toBe(true)
    await awaitFolderRescanForTests()

    expect(getRegisteredAssetSource(sourceRootId)).toBeDefined()
    const binding = await sourceRootHandles.getBookPhotoRoot(
      getBookStoreSnapshot().book.id,
    )
    expect(binding.ok && binding.value.sourceRootId).toBe(sourceRootId)
  })

  it('restore with prompt then regrant rehydrates session files', async () => {
    const directory = createFakeBrowserDirectory({
      name: 'Trip',
      initialPermission: 'prompt',
    })
    directory.writeFile('shot.jpg', new Uint8Array([9, 9, 9]))
    const { sourceRootId } = await bindPhotoFolder({ directory })
    directory.setPermission('prompt')

    const book = getBookStoreSnapshot().book
    resetBookStore({
      book: {
        ...book,
        gallery: ['asset-1'],
        assets: {
          'asset-1': {
            sourceRootId,
            relativePath: 'shot.jpg',
            byteSize: 3,
            mtimeMs: 1,
          },
        },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    clearRegisteredAssetSources()
    resetPhotoRootSessionForTests()

    await restorePhotoFolderForActiveBook()
    expect(getPhotoRootSessionSnapshot().photoAccessPhase).toBe(
      'permission-required',
    )

    directory.enqueueRequestResults('granted')
    const result = await regrantPhotoFolder(async (handle) => {
      const request = handle.requestPermission?.bind(handle)
      if (typeof request !== 'function') {
        return 'unavailable'
      }
      const state = await request({ mode: 'read' })
      return state === 'granted' ? 'granted' : 'denied'
    })
    expect(result).toBe('granted')
    expect(getPhotoRootSessionSnapshot().photoAccessPhase).toBe('idle')
    expect(getAssetSource('asset-1')?.name).toBe('shot.jpg')
  })

  it('a reopen checks the folder from its first moment to the end of the re-scan, and a later check owns the end', async () => {
    const directory = createFakeBrowserDirectory({ name: 'Trip' })
    directory.writeFile('shot.jpg', new Uint8Array([9, 9, 9]))
    const { sourceRootId } = await bindPhotoFolder({ directory })
    const book = getBookStoreSnapshot().book
    resetBookStore({
      book: {
        ...book,
        gallery: ['asset-1'],
        assets: { 'asset-1': { sourceRootId, relativePath: 'shot.jpg' } },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    clearRegisteredAssetSources()
    resetPhotoRootSessionForTests()
    expect(photoFolderCheckRunning()).toBe(false)

    const restoring = restorePhotoFolderForActiveBook()
    // before any await: the open's first detect already sees the check
    expect(getPhotoRootSessionSnapshot().photoFolderChecking).toBe(true)
    await restoring
    // the restore is over, its re-scan's lazy read is not: the check goes on
    await Promise.resolve()
    await Promise.resolve()
    expect(photoFolderCheckRunning()).toBe(true)
    await awaitFolderRescanForTests()
    await vi.waitFor(() => {
      expect(photoFolderCheckRunning()).toBe(false)
    })
    expect(getPhotoRootSessionSnapshot().photoFolderChecking).toBe(false)
    expect(getAssetSource('asset-1')?.name).toBe('shot.jpg')

    // a check begun meanwhile (another book's open) is not ended by the earlier one
    clearRegisteredAssetSources()
    const earlier = restorePhotoFolderForActiveBook()
    setPhotoFolderCheckingForTests(true)
    await earlier
    await awaitFolderRescanForTests()
    await Promise.resolve()
    expect(photoFolderCheckRunning()).toBe(true)
    setPhotoFolderCheckingForTests(false)
  })

  it('a reopen that waits for its journal check is already checking while it waits, and looks only after', async () => {
    resetPhotoRootSessionForTests()
    vi.mocked(sourceRootHandles.getBookPhotoRoot).mockClear()
    let decide: () => void = () => undefined
    const journal = new Promise<void>((resolve) => {
      decide = resolve
    })
    const restoring = restorePhotoFolderForActiveBook(journal)
    // the open's editor shows before the journal decides: its detect already sees the check
    expect(photoFolderCheckRunning()).toBe(true)
    await Promise.resolve()
    await Promise.resolve()
    expect(photoFolderCheckRunning()).toBe(true)
    expect(sourceRootHandles.getBookPhotoRoot).not.toHaveBeenCalled()
    decide()
    await restoring
    expect(sourceRootHandles.getBookPhotoRoot).toHaveBeenCalledTimes(1)
    await awaitFolderRescanForTests()
    await vi.waitFor(() => {
      expect(photoFolderCheckRunning()).toBe(false)
    })
  })

  it('a reopen whose restore throws ends its check (the fault is the caller’s to report)', async () => {
    vi.mocked(sourceRootHandles.getBookPhotoRoot).mockRejectedValueOnce(
      new Error('idb gone'),
    )
    await expect(restorePhotoFolderForActiveBook()).rejects.toThrow('idb gone')
    expect(photoFolderCheckRunning()).toBe(false)
  })

  it('a reopen whose folder Chrome asks again for ends its check at once (the photos wait for Allow access)', async () => {
    const directory = createFakeBrowserDirectory({
      name: 'Trip',
      initialPermission: 'prompt',
    })
    await bindPhotoFolder({ directory })
    directory.setPermission('prompt')
    clearRegisteredAssetSources()
    resetPhotoRootSessionForTests()
    await restorePhotoFolderForActiveBook()
    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      photoAccessPhase: 'permission-required',
      photoFolderChecking: false,
    })
  })

  it('a refused regrant keeps the folder withheld, says it was refused and can ask again', async () => {
    const directory = createFakeBrowserDirectory({
      name: 'Trip',
      initialPermission: 'prompt',
    })
    directory.writeFile('shot.jpg', new Uint8Array([9, 9, 9]))
    const { sourceRootId } = await bindPhotoFolder({ directory })
    directory.setPermission('prompt')
    clearRegisteredAssetSources()
    resetPhotoRootSessionForTests()
    await restorePhotoFolderForActiveBook()
    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      photoAccessPhase: 'permission-required',
      photoAccessRefused: false,
    })

    const ask = vi.fn(async (handle: FileSystemDirectoryHandle) => {
      const state = await handle.requestPermission?.({ mode: 'read' })
      return state === 'granted' ? ('granted' as const) : ('denied' as const)
    })
    directory.enqueueRequestResults('denied')
    expect(await regrantPhotoFolder(ask)).toBe('denied')
    // refused, not missing: the ask stands and its photos are withheld
    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      photoAccessPhase: 'permission-required',
      photoAccessRefused: true,
      photoFolderLabel: 'Trip',
    })
    expect(withheldPhotoRootId()).toBe(sourceRootId)
    expect(await rescanPhotoFolderNow()).toBe(false)

    directory.enqueueRequestResults('granted')
    expect(await regrantPhotoFolder(ask)).toBe('granted')
    expect(ask).toHaveBeenCalledTimes(2)
    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      photoAccessPhase: 'idle',
      photoAccessRefused: false,
    })
    expect(withheldPhotoRootId()).toBeNull()
  })

  it('a refusal ends with the ask: a new restore asks afresh', async () => {
    const directory = createFakeBrowserDirectory({
      name: 'Trip',
      initialPermission: 'prompt',
    })
    await bindPhotoFolder({ directory })
    directory.setPermission('prompt')
    resetPhotoRootSessionForTests()
    await restorePhotoFolderForActiveBook()
    directory.enqueueRequestResults('denied')
    await regrantPhotoFolder(() => Promise.resolve('denied'))
    expect(getPhotoRootSessionSnapshot().photoAccessRefused).toBe(true)

    await restorePhotoFolderForActiveBook()
    expect(getPhotoRootSessionSnapshot()).toMatchObject({
      photoAccessPhase: 'permission-required',
      photoAccessRefused: false,
    })
  })

  describe('a folder photos were relinked from', () => {
    // an earlier test's photo folder stays bound to the book in the shared IDB double
    beforeEach(async () => {
      // the fake folder dates a file when it is read: one clock keeps a file's date
      vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)
      resetBookStore()
      await sourceRootHandles.clearBookPhotoRoot(getBookStoreSnapshot().book.id)
    })

    /** `name` holding `files`; each file's size and date as the book keeps them. */
    async function relinkFolder(
      name: string,
      files: string[],
      permission: PermissionState = 'granted',
    ) {
      const directory = createFakeBrowserDirectory({
        name,
        initialPermission: permission,
      })
      const meta: Record<string, { byteSize: number; mtimeMs: number }> = {}
      for (const file of files) {
        directory.writeFile(file, new Uint8Array([1, 2, 3]))
        const read = await (await directory.getFileHandle(file)).getFile()
        meta[file] = { byteSize: read.size, mtimeMs: read.lastModified }
      }
      return { directory, meta }
    }

    /** The book opened again: its photos as `assets`, nothing in memory. */
    async function reopenWith(assets: Record<string, object>) {
      const book = getBookStoreSnapshot().book
      resetBookStore({
        book: { ...book, gallery: Object.keys(assets), assets },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      clearRegisteredAssetSources()
      resetAssetSources()
      resetPhotoRootSessionForTests()
      await restorePhotoFolderForActiveBook()
      await checkEnded()
    }

    /** A photo is called missing only once the folder check (its re-scan's lazy read too) has ended. */
    async function checkEnded() {
      await awaitFolderRescanForTests()
      await vi.waitFor(() => {
        expect(photoFolderCheckRunning()).toBe(false)
      })
    }

    const ask = (handle: FileSystemDirectoryHandle) =>
      handle
        .requestPermission?.({ mode: 'read' })
        .then((state) =>
          state === 'granted' ? ('granted' as const) : ('denied' as const),
        ) ?? Promise.resolve('unavailable' as const)

    it('a reload finds the relinked photos there; a changed or gone file stays missing', async () => {
      const { directory, meta } = await relinkFolder('Away', ['a.jpg', 'b.jpg'])
      expect(await rememberRelinkFolder('relink-1', directory)).toBe(true)

      await reopenWith({
        a: {
          sourceRootId: 'relink-1',
          relativePath: 'a.jpg',
          ...meta['a.jpg'],
        },
        // another file of the same name: never stands in
        b: {
          sourceRootId: 'relink-1',
          relativePath: 'b.jpg',
          byteSize: 99,
          mtimeMs: meta['b.jpg']?.mtimeMs,
        },
        c: { sourceRootId: 'relink-1', relativePath: 'c.jpg', byteSize: 3 },
      })

      expect(getAssetSource('a')?.name).toBe('a.jpg')
      expect(getAssetSource('b')).toBeUndefined()
      expect(getAssetSource('c')).toBeUndefined()
      expect(getRegisteredAssetSource('relink-1')).toBeDefined()
      expect(detectMissingAssets({ openDialog: false }).missing).toBe(2)
      // a relink folder is not the photo folder: nothing is bound, nothing asks
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        photoAccessPhase: 'idle',
        hasPhotoFolder: false,
      })
    })

    it('a relink folder whose handle is gone leaves its photos missing, the other folder’s are there', async () => {
      const away = await relinkFolder('Away', ['a.jpg'])
      const gone = await relinkFolder('Gone', ['b.jpg'])
      await rememberRelinkFolder('relink-away', away.directory)
      await rememberRelinkFolder('relink-gone', gone.directory)
      await sourceRootHandles.clearSourceRootHandle('relink-gone')

      await reopenWith({
        a: {
          sourceRootId: 'relink-away',
          relativePath: 'a.jpg',
          ...away.meta['a.jpg'],
        },
        b: {
          sourceRootId: 'relink-gone',
          relativePath: 'b.jpg',
          ...gone.meta['b.jpg'],
        },
      })

      expect(getAssetSource('a')?.name).toBe('a.jpg')
      expect(detectMissingAssets({ openDialog: false }).missing).toBe(1)
      expect(withheldRelinkRootsForTests()).toEqual([])
    })

    it('only a relink folder Chrome asks again for: the tray stays as it is, its photos read missing, the handle stays', async () => {
      const trip = await relinkFolder('Trip', ['t.jpg'])
      const { sourceRootId } = await bindPhotoFolder({
        directory: trip.directory,
      })
      const away = await relinkFolder('Away', ['a.jpg'], 'prompt')
      await rememberRelinkFolder('relink-away', away.directory)
      await reopenWith({
        t: { sourceRootId, relativePath: 't.jpg', ...trip.meta['t.jpg'] },
        a: {
          sourceRootId: 'relink-away',
          relativePath: 'a.jpg',
          ...away.meta['a.jpg'],
        },
      })

      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        photoAccessPhase: 'idle',
        photoAccessRefused: false,
        photoFolderLabel: 'Trip',
      })
      expect(withheldPhotoRootId()).toBeNull()
      expect(getAssetSource('t')?.name).toBe('t.jpg')
      expect(getAssetSource('a')).toBeUndefined()
      expect(detectMissingAssets({ openDialog: false }).missing).toBe(1)
      expect(
        (await sourceRootHandles.peekSourceRootHandle('relink-away')).ok,
      ).toBe(true)

      // the next opening with access there finds them
      away.directory.setPermission('granted')
      await reopenWith({
        t: { sourceRootId, relativePath: 't.jpg', ...trip.meta['t.jpg'] },
        a: {
          sourceRootId: 'relink-away',
          relativePath: 'a.jpg',
          ...away.meta['a.jpg'],
        },
      })
      expect(getAssetSource('a')?.name).toBe('a.jpg')
      expect(detectMissingAssets({ openDialog: false }).missing).toBe(0)
    })

    it('Chrome asks again for both: one Allow access asks the photo folder, then the relink folder', async () => {
      const trip = await relinkFolder('Trip', ['t.jpg'], 'prompt')
      const { sourceRootId } = await bindPhotoFolder({
        directory: trip.directory,
      })
      trip.directory.setPermission('prompt')
      const away = await relinkFolder('Away', ['a.jpg'], 'prompt')
      await rememberRelinkFolder('relink-away', away.directory)

      await reopenWith({
        t: { sourceRootId, relativePath: 't.jpg', ...trip.meta['t.jpg'] },
        a: {
          sourceRootId: 'relink-away',
          relativePath: 'a.jpg',
          ...away.meta['a.jpg'],
        },
      })
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        photoAccessPhase: 'permission-required',
        photoFolderLabel: 'Trip',
      })
      expect(withheldPhotoRootId()).toBe(sourceRootId)
      expect(withheldRelinkRootsForTests()).toEqual(['relink-away'])
      // the photo folder's photos wait for Allow access; the relink folder's read missing until then
      expect(detectMissingAssets({ openDialog: false }).missing).toBe(1)

      trip.directory.enqueueRequestResults('granted')
      away.directory.enqueueRequestResults('granted')
      const asked = vi.fn(ask)
      expect(await regrantPhotoFolder(asked)).toBe('granted')
      expect(asked.mock.calls.map(([handle]) => handle.name)).toEqual([
        'Trip',
        'Away',
      ])
      expect(getPhotoRootSessionSnapshot().photoAccessPhase).toBe('idle')
      expect(getAssetSource('a')?.name).toBe('a.jpg')
      expect(getAssetSource('t')?.name).toBe('t.jpg')
      expect(withheldRelinkRootsForTests()).toEqual([])
      expect(detectMissingAssets({ openDialog: false }).missing).toBe(0)
    })

    it('a refused photo folder asks nothing after it; a refused relink folder reads missing and is not asked again', async () => {
      const trip = await relinkFolder('Trip', ['t.jpg'], 'prompt')
      const { sourceRootId } = await bindPhotoFolder({
        directory: trip.directory,
      })
      trip.directory.setPermission('prompt')
      const away = await relinkFolder('Away', ['a.jpg'], 'prompt')
      await rememberRelinkFolder('relink-away', away.directory)
      await reopenWith({
        t: { sourceRootId, relativePath: 't.jpg', ...trip.meta['t.jpg'] },
        a: {
          sourceRootId: 'relink-away',
          relativePath: 'a.jpg',
          ...away.meta['a.jpg'],
        },
      })

      const asked = vi.fn(ask)
      trip.directory.enqueueRequestResults('denied')
      expect(await regrantPhotoFolder(asked)).toBe('denied')
      expect(asked).toHaveBeenCalledTimes(1)

      trip.directory.enqueueRequestResults('granted')
      away.directory.enqueueRequestResults('denied')
      expect(await regrantPhotoFolder(asked)).toBe('granted')
      // the refusal is the relink folder's: the tray is the photo folder's and works
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        photoAccessPhase: 'idle',
        photoAccessRefused: false,
      })
      expect(getAssetSource('t')?.name).toBe('t.jpg')
      expect(getAssetSource('a')).toBeUndefined()
      await checkEnded()
      expect(detectMissingAssets({ openDialog: false }).missing).toBe(1)
      // asked once: not again this session, the handle stays for the next opening
      expect(withheldRelinkRootsForTests()).toEqual([])
      expect(
        (await sourceRootHandles.peekSourceRootHandle('relink-away')).ok,
      ).toBe(true)
    })

    it('a relink folder whose ask is unavailable reads missing; the photo folder is read', async () => {
      const trip = await relinkFolder('Trip', ['t.jpg'], 'prompt')
      const { sourceRootId } = await bindPhotoFolder({
        directory: trip.directory,
      })
      trip.directory.setPermission('prompt')
      const away = await relinkFolder('Away', ['a.jpg'], 'prompt')
      await rememberRelinkFolder('relink-away', away.directory)
      await reopenWith({
        t: { sourceRootId, relativePath: 't.jpg', ...trip.meta['t.jpg'] },
        a: {
          sourceRootId: 'relink-away',
          relativePath: 'a.jpg',
          ...away.meta['a.jpg'],
        },
      })

      const asked = vi.fn((handle: FileSystemDirectoryHandle) =>
        handle.name === 'Trip'
          ? Promise.resolve('granted' as const)
          : Promise.resolve('unavailable' as const),
      )
      expect(await regrantPhotoFolder(asked)).toBe('granted')
      expect(asked.mock.calls.map(([handle]) => handle.name)).toEqual([
        'Trip',
        'Away',
      ])
      expect(getPhotoRootSessionSnapshot().photoAccessPhase).toBe('idle')
      expect(getAssetSource('a')).toBeUndefined()
      await checkEnded()
      expect(detectMissingAssets({ openDialog: false }).missing).toBe(1)
      expect(
        (await sourceRootHandles.peekSourceRootHandle('relink-away')).ok,
      ).toBe(true)
    })

    it('a relink folder whose handle went while it was withheld: its photos are missing, not asked for', async () => {
      const trip = await relinkFolder('Trip', ['t.jpg'], 'prompt')
      const { sourceRootId } = await bindPhotoFolder({
        directory: trip.directory,
      })
      trip.directory.setPermission('prompt')
      const away = await relinkFolder('Away', ['a.jpg'], 'prompt')
      await rememberRelinkFolder('relink-away', away.directory)
      await reopenWith({
        t: { sourceRootId, relativePath: 't.jpg', ...trip.meta['t.jpg'] },
        a: {
          sourceRootId: 'relink-away',
          relativePath: 'a.jpg',
          ...away.meta['a.jpg'],
        },
      })
      await sourceRootHandles.clearSourceRootHandle('relink-away')
      trip.directory.enqueueRequestResults('granted')
      const asked = vi.fn(ask)
      expect(await regrantPhotoFolder(asked)).toBe('granted')
      expect(asked.mock.calls.map(([handle]) => handle.name)).toEqual(['Trip'])
      expect(getPhotoRootSessionSnapshot().photoAccessPhase).toBe('idle')
      await checkEnded()
      expect(detectMissingAssets({ openDialog: false }).missing).toBe(1)
    })

    it('Change photo folder keeps the relink folder: its photos are there after a reload', async () => {
      const trip = await relinkFolder('Trip', ['t.jpg'])
      await bindPhotoFolder({ directory: trip.directory })
      const away = await relinkFolder('Away', ['a.jpg'])
      await rememberRelinkFolder('relink-away', away.directory)
      const a = {
        sourceRootId: 'relink-away',
        relativePath: 'a.jpg',
        ...away.meta['a.jpg'],
      }
      openBookWithAssets({ a })

      const other = createFakeBrowserDirectory({ name: 'Other' })
      await bindPhotoFolder({ directory: other, replace: true })
      expect(getBookStoreSnapshot().book.gallery).toEqual(['a'])

      await reopenWith({ a })
      expect(getAssetSource('a')?.name).toBe('a.jpg')
      expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('Other')
    })

    it('a book bound to no folder never takes a relink folder for its photo folder', async () => {
      const away = await relinkFolder('Away', ['a.jpg', 'new.jpg'])
      await rememberRelinkFolder('relink-away', away.directory)
      await reopenWith({
        a: {
          sourceRootId: 'relink-away',
          relativePath: 'a.jpg',
          ...away.meta['a.jpg'],
        },
      })
      await awaitFolderRescanForTests()
      expect(getBookStoreSnapshot().book.gallery).toEqual(['a'])
      expect(getPhotoRootSessionSnapshot().hasPhotoFolder).toBe(false)
    })
  })

  describe('book A left for book B while its folder work waits', () => {
    function need<T>(value: T | undefined): T {
      if (value === undefined) throw new Error('missing')
      return value
    }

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

    /** Book B holds photo `a` from `a.jpg` too: an equal name, another file. */
    const openBookB = (rootId = 'root-b'): void => {
      openBook('book-b', {
        a: { sourceRootId: rootId, relativePath: 'a.jpg', byteSize: 9 },
      })
    }

    /** B holds nothing of A's: its one photo, no File, no folder. */
    function expectBookBUntouched(): void {
      const { book } = getBookStoreSnapshot()
      expect(book.id).toBe('book-b')
      expect(book.gallery).toStrictEqual(['a'])
      expect(book.assets.a).toMatchObject({
        relativePath: 'a.jpg',
        byteSize: 9,
      })
      expect(getAssetSource('a')).toBeUndefined()
      expect(getPhotoRootSessionSnapshot().hasPhotoFolder).toBe(false)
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
      recallSourceRootHandle: () => {
        const spy = vi.mocked(sourceRootHandles.recallSourceRootHandle)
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
      rememberSourceRootHandle: () => {
        const spy = vi.mocked(sourceRootHandles.rememberSourceRootHandle)
        const impl = need(spy.getMockImplementation())
        spy.mockImplementationOnce((...args) => {
          openBookB()
          return impl(...args)
        })
      },
    }

    /** Book A bound to `Trip` (holding `a.jpg`) after a reload: the binding remembered, nothing in memory. */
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

    describe('a file the re-scan resolves (verifyRef)', () => {
      const fileOfA = new File([new Uint8Array([1])], 'a.jpg', {
        lastModified: 5,
      })

      /** Book A's photo `a` on `root-shared`, whose walk lists it without a File: the re-scan resolves it. */
      function startReadOfA(meanwhile: () => void): Promise<void> {
        openBook('book-a', {
          a: {
            sourceRootId: 'root-shared',
            relativePath: 'a.jpg',
            byteSize: 1,
            mtimeMs: 5,
          },
        })
        const source: AssetSource = {
          scanRoot: () =>
            Promise.resolve({
              ok: true as const,
              value: [{ relativePath: 'a.jpg', byteSize: 1, mtimeMs: 5 }],
            }),
          resolveFile: () => {
            meanwhile()
            return Promise.resolve({ ok: true as const, value: fileOfA })
          },
          readForHash: () =>
            Promise.resolve({ ok: false as const, code: 'not-found' as const }),
        }
        registerAssetSource('root-shared', source)
        return startFolderRescan({ sourceRootId: 'root-shared' })
      }

      it('B opened before the file comes: B keeps nothing of it; A reopened reads its own again', async () => {
        await startReadOfA(() => {
          openBookB('root-shared')
        })
        await awaitFolderRescanForTests()

        expect(getAssetSource('a')).toBeUndefined()
        expect(getBookStoreSnapshot().book.assets.a).toStrictEqual({
          sourceRootId: 'root-shared',
          relativePath: 'a.jpg',
          byteSize: 9,
        })

        // back to A after a reload: its own folder gives its photo its file
        resetAssetSources()
        await startReadOfA(() => undefined)
        await awaitFolderRescanForTests()
        expect(getAssetSource('a')).toBe(fileOfA)
      })

      it('back to A at once: A keeps its own file, B nothing', async () => {
        await startReadOfA(() => {
          openBookB('root-shared')
          openBook('book-a', {
            a: {
              sourceRootId: 'root-shared',
              relativePath: 'a.jpg',
              byteSize: 1,
              mtimeMs: 5,
            },
          })
        })
        await awaitFolderRescanForTests()

        expect(getAssetSource('a')).toBe(fileOfA)
        openBookB('root-shared')
        expect(getAssetSource('a')).toBeUndefined()
      })
    })

    it('the folder chosen in A is bound to A, never to B (persistBoundPhotoFolder)', async () => {
      openBook('book-a')
      const directory = createFakeBrowserDirectory({ name: 'Trip' })
      openBDuring.rememberSourceRootHandle()

      await persistBoundPhotoFolder('root-a', directory)

      const ofA = await sourceRootHandles.getBookPhotoRoot('book-a')
      expect(ofA.ok && ofA.value.sourceRootId).toBe('root-a')
      expect((await sourceRootHandles.getBookPhotoRoot('book-b')).ok).toBe(
        false,
      )
      expectBookBUntouched()
    })

    it('Change folder in A takes no photo of the same folder out of B (clearBoundPhotoFolder)', async () => {
      const { sourceRootId } = await bookAWithFolder()
      openBook('book-a')
      const spy = vi.mocked(sourceRootHandles.getBookPhotoRoot)
      const impl = need(spy.getMockImplementation())
      spy.mockImplementationOnce((...args) => {
        // B shows a photo of the same folder
        openBookB(sourceRootId)
        return impl(...args)
      })

      await clearBoundPhotoFolderForReplace()

      expect(getBookStoreSnapshot().book.gallery).toStrictEqual(['a'])
      expect((await sourceRootHandles.getBookPhotoRoot('book-a')).ok).toBe(
        false,
      )
    })

    it.each(['getBookPhotoRoot', 'recallSourceRootHandle'] as const)(
      'the opening of A reads nothing into B when B opens during %s (restore)',
      async (call) => {
        await bookAWithFolder()
        openBook('book-a')
        openBDuring[call]()

        await restorePhotoFolderForActiveBook()
        await awaitFolderRescanForTests()

        expectBookBUntouched()
        expect(withheldPhotoRootId()).toBeNull()
      },
    )

    it('the opening of A shows no Allow access in B when B opens as Chrome withholds A’s folder (restore)', async () => {
      await bookAWithFolder('prompt')
      openBook('book-a')
      openBDuring.peekSourceRootHandle()

      await restorePhotoFolderForActiveBook()

      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        photoAccessPhase: 'idle',
        photoFolderLabel: null,
      })
    })

    it('Check for new photos in A reads nothing into B (rescanPhotoFolderNow)', async () => {
      openBook('book-a')
      const directory = createFakeBrowserDirectory({ name: 'Trip' })
      directory.writeFile('a.jpg', new Uint8Array([1, 2, 3]))
      await bindPhotoFolder({ directory })
      await awaitFolderRescanForTests()
      openBDuring.getBookPhotoRoot()

      await expect(rescanPhotoFolderNow()).resolves.toBe(false)
      await awaitFolderRescanForTests()

      const { book } = getBookStoreSnapshot()
      expect(book.id).toBe('book-b')
      expect(book.gallery).toStrictEqual(['a'])
      expect(getAssetSource('a')).toBeUndefined()
    })

    it('Allow access granted in A after B opened reads nothing into B (regrantPhotoFolder)', async () => {
      const { directory } = await bookAWithFolder('prompt')
      openBook('book-a')
      await restorePhotoFolderForActiveBook()
      expect(withheldPhotoRootId()).not.toBeNull()
      directory.enqueueRequestResults('granted')

      const result = await regrantPhotoFolder(async (handle) => {
        const state = await handle.requestPermission?.({ mode: 'read' })
        // B opens while Chrome's prompt is up
        openBookB()
        return state === 'granted' ? 'granted' : 'denied'
      })

      expect(result).toBe('unavailable')
      await awaitFolderRescanForTests()
      const { book } = getBookStoreSnapshot()
      expect(book.gallery).toStrictEqual(['a'])
      expect(getAssetSource('a')).toBeUndefined()
    })

    it.each([
      'getBookPhotoRoot',
      'peekSourceRootHandle',
      'rememberSourceRootHandle',
    ] as const)(
      'A’s own folder picked again reads nothing into B and asks for no import when B opens during %s (regrantSamePhotoFolder)',
      async (call) => {
        const { directory } = await bookAWithFolder()
        openBook('book-a')
        openBDuring[call]()

        await expect(regrantSamePhotoFolder(directory)).resolves.toBe(true)
        await awaitFolderRescanForTests()

        expectBookBUntouched()
      },
    )
  })

  describe('a read a reload cut short', () => {
    const binding = () =>
      sourceRootHandles.getBookPhotoRoot(getBookStoreSnapshot().book.id)

    /** The folder `Trip` with `shot.jpg`, bound and marked as an unfinished `reading`; then a reload. */
    async function cutShort(
      reading: 'making' | 'folder',
      permission: 'granted' | 'prompt' = 'granted',
    ) {
      resetBookStore() // an earlier test's Trip holds another shot.jpg (another date): another photo
      const directory = createFakeBrowserDirectory({ name: 'Trip' })
      directory.writeFile('shot.jpg', new Uint8Array([9, 9, 9]))
      const { sourceRootId } = await bindPhotoFolder({
        directory,
        persist: false,
      })
      await persistBoundPhotoFolder(sourceRootId, directory, reading)
      directory.setPermission(permission)
      clearRegisteredAssetSources()
      resetPhotoRootSessionForTests()
      return { directory, sourceRootId }
    }

    /** Every progress the re-scan puts out until it settles. */
    function seenProgress() {
      const seen: (FolderRescanProgress | null)[] = []
      const stop = subscribeFolderRescanProgress((next) => seen.push(next))
      return { seen, stop }
    }

    const grant = async (handle: FileSystemDirectoryHandle) => {
      const state = await handle.requestPermission?.({ mode: 'read' })
      return state === 'granted' ? ('granted' as const) : ('denied' as const)
    }

    it('the binding keeps the mark until the read ends; other roots and unmarked bindings stay as they are', async () => {
      const { sourceRootId } = await cutShort('making')
      expect(await binding()).toEqual({
        ok: true,
        value: { sourceRootId, label: 'Trip', reading: 'making' },
      })
      const bookId = getBookStoreSnapshot().book.id

      await endUnfinishedRead(bookId, 'root-other')
      expect((await binding()).ok && (await binding())).toMatchObject({
        value: { reading: 'making' },
      })

      await endUnfinishedRead(bookId, sourceRootId)
      expect(await binding()).toEqual({
        ok: true,
        value: { sourceRootId, label: 'Trip' },
      })
      const set = vi.spyOn(sourceRootHandles, 'setBookPhotoRoot')
      set.mockClear()
      await endUnfinishedRead(bookId)
      await endUnfinishedRead('no-such-book')
      expect(set).not.toHaveBeenCalled()
    })

    it('a reload reads on as the read: its progress says read, the photos list, the mark goes', async () => {
      await cutShort('folder')
      const { seen, stop } = seenProgress()

      await restorePhotoFolderForActiveBook()
      await awaitFolderRescanForTests()
      stop()

      const running = seen.filter((p) => p !== null)
      expect(running.length).toBeGreaterThan(0)
      expect(running.every((p) => p.read === true)).toBe(true)
      expect(getFolderRescanProgress()).toBeNull()
      const { book } = getBookStoreSnapshot()
      expect(book.gallery.map((id) => book.assets[id]?.relativePath)).toEqual([
        'shot.jpg',
      ])
      expect((await binding()).ok && (await binding())).not.toMatchObject({
        value: { reading: expect.anything() },
      })
    })

    it('a making mark of an earlier version reads on as a plain read: nothing is placed, the mark goes', async () => {
      await cutShort('making')
      const { seen, stop } = seenProgress()

      await restorePhotoFolderForActiveBook()
      await awaitFolderRescanForTests()
      stop()

      expect(seen.some((p) => p !== null)).toBe(true)
      const { book } = getBookStoreSnapshot()
      expect(book.gallery).toHaveLength(1)
      expect(
        book.spreads.flatMap((spread) =>
          spread.frames.filter((frame) => frame.assetId !== undefined),
        ),
      ).toEqual([])
      expect(await binding()).toMatchObject({
        value: { sourceRootId: expect.any(String) },
      })
      expect((await binding()).ok && (await binding())).not.toMatchObject({
        value: { reading: expect.anything() },
      })
    })

    it('a book opened as the making mark is read on: its read is over all the same, nothing lands in the other book', async () => {
      await cutShort('making')
      const before = getBookStoreSnapshot().book.id
      const stop = subscribeFolderRescanProgress((next) => {
        // the user opens another book as the read ends
        const { book } = getBookStoreSnapshot()
        if (next === null && book.id === before) {
          resetBookStore({
            book: { ...book, id: 'another-book', gallery: [], assets: {} },
            sessionMeta: new Map(),
            importRunning: false,
            importExpectedCount: 0,
          })
        }
      })

      await restorePhotoFolderForActiveBook()
      await awaitFolderRescanForTests()
      stop()

      const kept = await sourceRootHandles.getBookPhotoRoot(before)
      expect(kept).toMatchObject({
        value: { sourceRootId: expect.any(String) },
      })
      expect(kept).not.toMatchObject({ value: { reading: expect.anything() } })
      const { book } = getBookStoreSnapshot()
      expect(book.id).toBe('another-book')
      expect(book.gallery).toEqual([])
      expect(
        book.spreads.flatMap((spread) =>
          spread.frames.filter((frame) => frame.assetId !== undefined),
        ),
      ).toEqual([])
    })

    it('once access is allowed again the read goes on as the read', async () => {
      const { directory } = await cutShort('folder', 'prompt')
      await restorePhotoFolderForActiveBook()
      expect(getPhotoRootSessionSnapshot().photoAccessPhase).toBe(
        'permission-required',
      )
      const { seen, stop } = seenProgress()

      directory.enqueueRequestResults('granted')
      await expect(regrantPhotoFolder(grant)).resolves.toBe('granted')
      await awaitFolderRescanForTests()
      stop()

      expect(seen.some((p) => p?.read === true)).toBe(true)
      expect((await binding()).ok && (await binding())).not.toMatchObject({
        value: { reading: expect.anything() },
      })
    })

    it('Check for new photos during the cut-short read is that read; during an import it is a check', async () => {
      await cutShort('folder')
      await restorePhotoFolderForActiveBook()
      cancelFolderRescan()
      // the mark is still there: the read on was stopped before its end
      expect(await binding()).toMatchObject({ value: { reading: 'folder' } })

      const book = getBookStoreSnapshot()
      resetBookStore({ ...book, importRunning: true })
      const during = seenProgress()
      await expect(rescanPhotoFolderNow()).resolves.toBe(true)
      during.stop()
      expect(during.seen.some((p) => p?.read === true)).toBe(false)
      expect(await binding()).toMatchObject({ value: { reading: 'folder' } })

      resetBookStore({ ...getBookStoreSnapshot(), importRunning: false })
      const after = seenProgress()
      await expect(rescanPhotoFolderNow()).resolves.toBe(true)
      after.stop()
      expect(after.seen.some((p) => p?.read === true)).toBe(true)
      expect((await binding()).ok && (await binding())).not.toMatchObject({
        value: { reading: expect.anything() },
      })
    })
  })
})
