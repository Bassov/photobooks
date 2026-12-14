import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetScanWorker } from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import { createFakeBrowserDirectory } from '../project/fsa/browserDirectory.test-helpers'
import type { SessionIdb, SessionIdbGetResult } from '../project/session/idb'
import * as sourceRootHandles from '../project/session/browserSourceRootHandles'
import { getAssetSource, resetAssetSources } from '../photo/assetSources'
import {
  clearRegisteredAssetSources,
  getRegisteredAssetSource,
} from './assetSourceRegistry'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import {
  allowAccessPhotoFolderLabel,
  bindPhotoFolder,
  clearBoundPhotoFolderForReplace,
  getFolderRescanProgress,
  getPhotoRootSessionSnapshot,
  persistBoundPhotoFolder,
  photoFolderActionLabel,
  registerBoundPhotoFolderSource,
  regrantPhotoFolder,
  rescanPhotoFolderNow,
  resetPhotoRootSessionForTests,
  restorePhotoFolderForActiveBook,
  setFolderRescanProgressForTests,
  setPhotoAccessPhaseForTests,
} from './photoRootSession'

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
})
