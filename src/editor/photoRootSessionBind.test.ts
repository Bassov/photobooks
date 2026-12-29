import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetScanWorker } from '../assets'
import { stubScanWorker } from '../assets/scanWorkerMock.test-helpers'
import { createFakeBrowserDirectory } from '../project/fsa/browserDirectory.test-helpers'
import type { SessionIdb, SessionIdbGetResult } from '../project/session/idb'
import * as sourceRootHandles from '../project/session/browserSourceRootHandles'
import {
  getAssetSource,
  resetAssetSources,
  retainAssetSource,
} from '../photo/assetSources'
import {
  clearRegisteredAssetSources,
  getRegisteredAssetSource,
} from './assetSourceRegistry'
import * as bookStore from './bookStore'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import { isCoverSelected, setCoverSelected } from './coverSelection'
import * as projectSession from './projectSession'
import {
  allowAccessPhotoFolderLabel,
  awaitFolderRescanForTests,
  bindPhotoFolder,
  cancelFolderRescan,
  clearBoundPhotoFolderForReplace,
  endUnfinishedRead,
  getActiveSpreadId,
  getPhotoRootSessionSnapshot,
  persistBoundPhotoFolder,
  regrantPhotoFolder,
  rememberRelinkFolder,
  resetActiveSpreadIdForTests,
  resetFolderRescanForTests,
  resetPhotoRootSessionForTests,
  restorePhotoFolderForActiveBook,
  setActiveSpreadId,
  setPhotoAccessPhaseForTests,
  subscribePhotoRootSession,
  withheldPhotoRootId,
  withheldRelinkRootsForTests,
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

/** The open book: its gallery as listed (an id may have no record). */
function openBookWithGallery(
  gallery: string[],
  assets: Record<string, object>,
): void {
  resetBookStore({
    book: { ...getBookStoreSnapshot().book, id: 'book-a', gallery, assets },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** `name` holding `files`; each file's size and date as the book keeps them. */
async function folder(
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
  return { directory, meta: (file: string) => need(meta[file]) }
}

/** Nothing in memory: the session, its sources and files forgotten (a reload). */
function forgetSession(): void {
  clearRegisteredAssetSources()
  resetAssetSources()
  resetPhotoRootSessionForTests()
}

const ask = (handle: FileSystemDirectoryHandle) =>
  handle
    .requestPermission?.({ mode: 'read' })
    .then((state) =>
      state === 'granted' ? ('granted' as const) : ('denied' as const),
    ) ?? Promise.resolve('unavailable' as const)

describe('active spread', () => {
  afterEach(() => {
    resetActiveSpreadIdForTests()
    setCoverSelected(false)
  })

  it('the same spread again keeps the cover selected; another one deselects it', () => {
    setActiveSpreadId('s1')
    setCoverSelected(true)
    setActiveSpreadId('s1')
    expect(isCoverSelected()).toBe(true)
    expect(getActiveSpreadId()).toBe('s1')
    setActiveSpreadId('s2')
    expect(isCoverSelected()).toBe(false)
    expect(getActiveSpreadId()).toBe('s2')
  })
})

describe('photoRootSession bind, clear and restore', () => {
  beforeEach(async () => {
    stubScanWorker()
    // the fake folder dates a file when it is read: one clock keeps a file's date
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)
    const options = {
      sourceRootIdb: createMemoryIdb(),
      bookPhotoRootIdb: createMemoryIdb(),
    }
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
    openBook('book-a')
    forgetSession()
    await Promise.resolve()
  })

  afterEach(async () => {
    cancelFolderRescan()
    await awaitFolderRescanForTests()
    resetFolderRescanForTests()
    resetScanWorker()
    vi.restoreAllMocks()
    forgetSession()
    resetBookStore()
  })

  /** The book opens `book-b` (same photo id `a`) when `spy` is next called. */
  function openBDuringNext(
    spy: 'getBookPhotoRoot' | 'recallSourceRootHandle',
  ): void {
    const reopen = (): void => {
      openBook('book-b', {
        a: { sourceRootId: 'relink-1', relativePath: 'a.jpg' },
      })
    }
    if (spy === 'getBookPhotoRoot') {
      const mocked = vi.mocked(sourceRootHandles.getBookPhotoRoot)
      const impl = need(mocked.getMockImplementation())
      mocked.mockImplementationOnce((...args) => {
        reopen()
        return impl(...args)
      })
      return
    }
    const mocked = vi.mocked(sourceRootHandles.recallSourceRootHandle)
    const impl = need(mocked.getMockImplementation())
    mocked.mockImplementationOnce((...args) => {
      reopen()
      return impl(...args)
    })
  }

  describe('snapshot', () => {
    it('a folder bound only by id, or only by label, is a photo folder', async () => {
      const directory = createFakeBrowserDirectory({ name: 'Id' })
      await bindPhotoFolder({ directory, persist: false })
      setPhotoAccessPhaseForTests('idle', null)
      expect(getPhotoRootSessionSnapshot().hasPhotoFolder).toBe(true)

      resetPhotoRootSessionForTests()
      setPhotoAccessPhaseForTests('idle', 'Label')
      expect(getPhotoRootSessionSnapshot().hasPhotoFolder).toBe(true)
    })

    it('an idle test phase binds no root', () => {
      setPhotoAccessPhaseForTests('idle', null)
      expect(getPhotoRootSessionSnapshot().hasPhotoFolder).toBe(false)
      expect(withheldPhotoRootId()).toBeNull()
    })

    it('Allow access names the folder, or says folder for an empty label', () => {
      expect(allowAccessPhotoFolderLabel('')).toBe('Allow access to folder')
    })
  })

  describe('bindPhotoFolder', () => {
    it('without replace keeps the photos of the folder bound before', async () => {
      const first = createFakeBrowserDirectory({ name: 'First' })
      const { sourceRootId } = await bindPhotoFolder({ directory: first })
      openBook('book-a', { old: { sourceRootId, relativePath: 'old.jpg' } })

      await bindPhotoFolder({
        directory: createFakeBrowserDirectory({ name: 'Second' }),
      })

      expect(getBookStoreSnapshot().book.gallery).toStrictEqual(['old'])
      expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('Second')
    })

    it('registerSource:false persists and shows the folder, registering no source', async () => {
      const directory = createFakeBrowserDirectory({ name: 'Seeding' })
      const result = await bindPhotoFolder({
        directory,
        registerSource: false,
      })

      expect(Object.keys(result)).toStrictEqual(['sourceRootId'])
      expect(result.sourceRootId).toMatch(/^root-/)
      expect(getRegisteredAssetSource(result.sourceRootId)).toBeUndefined()
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        hasPhotoFolder: true,
        photoFolderLabel: 'Seeding',
        photoAccessPhase: 'idle',
      })
      const binding = await sourceRootHandles.getBookPhotoRoot('book-a')
      expect(binding.ok && binding.value.sourceRootId).toBe(result.sourceRootId)
    })

    it('a binding without a read in progress carries no reading key', async () => {
      const directory = createFakeBrowserDirectory({ name: 'Plain' })
      await persistBoundPhotoFolder('root-plain', directory)
      const binding = await sourceRootHandles.getBookPhotoRoot('book-a')
      expect(binding.ok && Object.keys(binding.value).sort()).toStrictEqual([
        'label',
        'sourceRootId',
      ])
    })
  })

  describe('endUnfinishedRead', () => {
    it('with no root named, drops the reading mark of whatever root the book has', async () => {
      await sourceRootHandles.setBookPhotoRoot('book-a', {
        sourceRootId: 'root-r',
        label: 'Reading',
        reading: 'folder',
      })
      await endUnfinishedRead('book-a')
      const binding = await sourceRootHandles.getBookPhotoRoot('book-a')
      expect(binding).toStrictEqual({
        ok: true,
        value: { sourceRootId: 'root-r', label: 'Reading' },
      })
    })

    it('a binding without a label keeps none', async () => {
      await sourceRootHandles.setBookPhotoRoot('book-a', {
        sourceRootId: 'root-r',
        reading: 'folder',
      })
      await endUnfinishedRead('book-a', 'root-r')
      const binding = await sourceRootHandles.getBookPhotoRoot('book-a')
      expect(binding.ok && Object.keys(binding.value)).toStrictEqual([
        'sourceRootId',
      ])
    })
  })

  describe('clearBoundPhotoFolderForReplace', () => {
    it('drops the bound folder from the snapshot before any storage wait', async () => {
      await bindPhotoFolder({
        directory: createFakeBrowserDirectory({ name: 'Bound' }),
      })
      const clearing = clearBoundPhotoFolderForReplace()
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        hasPhotoFolder: false,
        photoFolderLabel: null,
      })
      await clearing
    })

    it('with nothing bound in memory says nothing until storage answers', async () => {
      const listener = vi.fn()
      const unsubscribe = subscribePhotoRootSession(listener)
      const clearing = clearBoundPhotoFolderForReplace()
      expect(listener).not.toHaveBeenCalled()
      await clearing
      unsubscribe()
    })

    it('with no binding anywhere, clears no stored handle', async () => {
      const clearHandle = vi.mocked(sourceRootHandles.clearSourceRootHandle)
      clearHandle.mockClear()
      await clearBoundPhotoFolderForReplace()
      expect(clearHandle).not.toHaveBeenCalled()
    })

    it('a label left without a root goes once storage answers', async () => {
      setPhotoAccessPhaseForTests('idle', 'Stale')
      await clearBoundPhotoFolderForReplace()
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        hasPhotoFolder: false,
        photoFolderLabel: null,
      })
    })

    it('a folder bound while storage clears keeps its label and ask', async () => {
      await bindPhotoFolder({
        directory: createFakeBrowserDirectory({ name: 'Old' }),
      })
      const clearing = clearBoundPhotoFolderForReplace()
      setPhotoAccessPhaseForTests('permission-required', 'New')
      await clearing
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        photoAccessPhase: 'permission-required',
        photoFolderLabel: 'New',
      })
    })

    it('another book opened meanwhile keeps its label', async () => {
      setPhotoAccessPhaseForTests('idle', 'Label')
      openBDuringNext('getBookPhotoRoot')
      await clearBoundPhotoFolderForReplace()
      expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('Label')
    })

    it('the stored folder’s photos stay when another folder is bound in memory', async () => {
      const stored = createFakeBrowserDirectory({ name: 'Stored' })
      const { sourceRootId: storedRoot } = await bindPhotoFolder({
        directory: stored,
      })
      const { sourceRootId: memoryRoot } = await bindPhotoFolder({
        directory: createFakeBrowserDirectory({ name: 'Memory' }),
        persist: false,
      })
      openBook('book-a', {
        s: { sourceRootId: storedRoot, relativePath: 's.jpg' },
        m: { sourceRootId: memoryRoot, relativePath: 'm.jpg' },
      })

      await clearBoundPhotoFolderForReplace()

      expect(getBookStoreSnapshot().book.gallery).toStrictEqual(['s'])
    })

    it('a gallery id without a record does not stop the clear', async () => {
      const { sourceRootId } = await bindPhotoFolder({
        directory: createFakeBrowserDirectory({ name: 'Ghosts' }),
      })
      openBookWithGallery(['ghost', 'p'], {
        p: { sourceRootId, relativePath: 'p.jpg' },
      })
      await clearBoundPhotoFolderForReplace()
      expect(getBookStoreSnapshot().book.gallery).toStrictEqual(['ghost'])
    })
  })

  describe('restorePhotoFolderForActiveBook', () => {
    it('no binding and no photos: the snapshot drops a stale label', async () => {
      setPhotoAccessPhaseForTests('idle', 'Old')
      await restorePhotoFolderForActiveBook()
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        hasPhotoFolder: false,
        photoFolderLabel: null,
      })
    })

    it('no binding: the first photo with a real root names the folder', async () => {
      const recall = vi.mocked(sourceRootHandles.recallSourceRootHandle)
      openBookWithGallery(['ghost', 'none', 'empty', 'relinked', 'p'], {
        none: { relativePath: 'n.jpg' },
        empty: { sourceRootId: '', relativePath: 'e.jpg' },
        relinked: { sourceRootId: 'relink-9', relativePath: 'r.jpg' },
        p: { sourceRootId: 'root-x', relativePath: 'p.jpg' },
      })

      await restorePhotoFolderForActiveBook()

      expect(recall).toHaveBeenCalledWith('root-x')
      // the handle is gone: nothing asks, the folder is still the book's
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        hasPhotoFolder: true,
        photoAccessPhase: 'idle',
        photoFolderLabel: null,
      })
      expect(withheldPhotoRootId()).toBeNull()
    })

    it('a binding whose handle is gone: the saved label shows, nothing asks', async () => {
      await sourceRootHandles.setBookPhotoRoot('book-a', {
        sourceRootId: 'root-gone',
        label: 'Saved',
      })
      await restorePhotoFolderForActiveBook()
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        hasPhotoFolder: true,
        photoAccessPhase: 'idle',
        photoFolderLabel: 'Saved',
      })
    })

    it('a granted folder shows the saved label, not the handle name', async () => {
      const { directory } = await folder('Trip', [])
      await persistBoundPhotoFolder('root-t', directory)
      await sourceRootHandles.setBookPhotoRoot('book-a', {
        sourceRootId: 'root-t',
        label: 'Saved',
      })
      forgetSession()

      await restorePhotoFolderForActiveBook()

      expect(getPhotoRootSessionSnapshot().photoFolderLabel).toBe('Saved')
      expect(getRegisteredAssetSource('root-t')).toBeDefined()
    })

    it('a withheld folder shows the saved label, else the handle name', async () => {
      const { directory } = await folder('Trip', [], 'prompt')
      await persistBoundPhotoFolder('root-t', directory)
      await sourceRootHandles.setBookPhotoRoot('book-a', {
        sourceRootId: 'root-t',
        label: 'Saved',
      })
      forgetSession()
      await restorePhotoFolderForActiveBook()
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        photoAccessPhase: 'permission-required',
        photoFolderLabel: 'Saved',
      })

      await sourceRootHandles.setBookPhotoRoot('book-a', {
        sourceRootId: 'root-t',
      })
      forgetSession()
      await restorePhotoFolderForActiveBook()
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        photoAccessPhase: 'permission-required',
        photoFolderLabel: 'Trip',
      })
    })

    it('a withheld folder whose handle cannot be peeked still asks, unnamed', async () => {
      const { directory } = await folder('Trip', [], 'prompt')
      await persistBoundPhotoFolder('root-t', directory)
      await sourceRootHandles.setBookPhotoRoot('book-a', {
        sourceRootId: 'root-t',
      })
      forgetSession()
      vi.mocked(sourceRootHandles.peekSourceRootHandle).mockResolvedValueOnce({
        ok: false,
        code: 'not-found',
      })
      await restorePhotoFolderForActiveBook()
      expect(getPhotoRootSessionSnapshot()).toMatchObject({
        photoAccessPhase: 'permission-required',
        photoFolderLabel: null,
      })
    })

    it('a granted folder lists its new files into the tray', async () => {
      const { directory } = await folder('Trip', ['new.jpg'])
      await persistBoundPhotoFolder('root-t', directory)
      forgetSession()

      await restorePhotoFolderForActiveBook()
      await awaitFolderRescanForTests()

      const { book } = getBookStoreSnapshot()
      expect(book.gallery.map((id) => book.assets[id]?.relativePath)).toContain(
        'new.jpg',
      )
    })
  })

  describe('the other books of the library', () => {
    function summary(id: string) {
      return { id, title: id }
    }

    it('verifies the other books’ photos of this folder, skipping the open book and unreadable ones', async () => {
      // files the open book's tray never lists: only the other books' refs read them
      const { directory, meta } = await folder('Trip', [
        'o.txt',
        'q.txt',
        'r.txt',
      ])
      await persistBoundPhotoFolder('root-t', directory)
      forgetSession()
      const list = vi
        .spyOn(projectSession, 'listLibraryBooks')
        .mockResolvedValue({
          ok: true,
          value: [summary('book-a'), summary('book-3'), summary('book-2')],
        })
      const base = getBookStoreSnapshot().book
      const bookWith = (id: string, assets: Record<string, object>) => ({
        ok: true as const,
        value: { ...base, id, assets },
      })
      const load = vi
        .spyOn(projectSession, 'loadLibraryBook')
        .mockImplementation((id) =>
          Promise.resolve(
            id === 'book-2'
              ? bookWith('book-2', {
                  o1: {
                    sourceRootId: 'root-t',
                    relativePath: 'o.txt',
                    ...meta('o.txt'),
                    contentHash: 'a'.repeat(64),
                  },
                  other: { sourceRootId: 'root-z', relativePath: 'q.txt' },
                  nopath: { sourceRootId: 'root-t' },
                  empty: { sourceRootId: 'root-t', relativePath: '' },
                })
              : id === 'book-a'
                ? bookWith('book-a', {
                    stale: { sourceRootId: 'root-t', relativePath: 'r.txt' },
                  })
                : { ok: false as const, code: 'not-found' as const },
          ),
        )
      const patch = vi.spyOn(bookStore, 'patchAssetRecord')

      await restorePhotoFolderForActiveBook()
      await awaitFolderRescanForTests()

      expect(list).toHaveBeenCalledTimes(1)
      expect(load).not.toHaveBeenCalledWith('book-a')
      expect(load).toHaveBeenCalledWith('book-3')
      expect(getAssetSource('o1')?.name).toBe('o.txt')
      expect(getAssetSource('stale')).toBeUndefined()
      expect(getAssetSource('other')).toBeUndefined()
      expect(getAssetSource('nopath')).toBeUndefined()
      expect(getAssetSource('empty')).toBeUndefined()
      // its size and date match the scan: the identity stands
      const ofO1 = patch.mock.calls.filter(([id]) => id === 'o1')
      expect(ofO1).toHaveLength(1)
      expect(Object.keys(need(ofO1[0])[1])).not.toContain('contentHash')
    })

    it('a scan cancelled before the books load reads none of them', async () => {
      const { directory } = await folder('Trip', ['o.jpg'])
      await persistBoundPhotoFolder('root-t', directory)
      forgetSession()
      vi.spyOn(projectSession, 'listLibraryBooks').mockImplementation(() => {
        cancelFolderRescan()
        return Promise.resolve({ ok: true, value: [summary('book-2')] })
      })
      const load = vi.spyOn(projectSession, 'loadLibraryBook')

      await restorePhotoFolderForActiveBook()
      await awaitFolderRescanForTests()

      expect(load).not.toHaveBeenCalled()
    })
  })

  describe('relink folders', () => {
    it('a new opening forgets the relink folders withheld at the last one', async () => {
      const away = await folder('Away', ['a.jpg'], 'prompt')
      await rememberRelinkFolder('relink-1', away.directory)
      openBook('book-a', {
        a: {
          sourceRootId: 'relink-1',
          relativePath: 'a.jpg',
          ...away.meta('a.jpg'),
        },
      })
      await restorePhotoFolderForActiveBook()
      expect(withheldRelinkRootsForTests()).toStrictEqual(['relink-1'])

      openBook('book-a')
      await restorePhotoFolderForActiveBook()
      expect(withheldRelinkRootsForTests()).toStrictEqual([])
    })

    it('the session reset forgets withheld relink folders', async () => {
      const away = await folder('Away', ['a.jpg'], 'prompt')
      await rememberRelinkFolder('relink-1', away.directory)
      openBook('book-a', {
        a: { sourceRootId: 'relink-1', relativePath: 'a.jpg' },
      })
      await restorePhotoFolderForActiveBook()
      expect(withheldRelinkRootsForTests()).toStrictEqual(['relink-1'])
      resetPhotoRootSessionForTests()
      expect(withheldRelinkRootsForTests()).toStrictEqual([])
    })

    it('a relink folder whose photos all have their files is not asked for', async () => {
      const away = await folder('Away', ['a.jpg'], 'prompt')
      await rememberRelinkFolder('relink-1', away.directory)
      openBook('book-a', {
        a: { sourceRootId: 'relink-1', relativePath: 'a.jpg' },
      })
      retainAssetSource('a', new File(['x'], 'a.jpg'))
      await restorePhotoFolderForActiveBook()
      expect(withheldRelinkRootsForTests()).toStrictEqual([])
    })

    it('reads only its own photos, each with a path, size and date that match', async () => {
      const away = await folder('Away', ['a.jpg', 'b.jpg'])
      await rememberRelinkFolder('relink-1', away.directory)
      openBookWithGallery(
        ['ghost', 'mine', 'theirs', 'nopath', 'empty', 'redated'],
        {
          mine: {
            sourceRootId: 'relink-1',
            relativePath: 'a.jpg',
            ...away.meta('a.jpg'),
          },
          // same path, size and date, but of the photo folder
          theirs: {
            sourceRootId: 'root-x',
            relativePath: 'a.jpg',
            ...away.meta('a.jpg'),
          },
          nopath: { sourceRootId: 'relink-1', ...away.meta('a.jpg') },
          empty: {
            sourceRootId: 'relink-1',
            relativePath: '',
            ...away.meta('a.jpg'),
          },
          redated: {
            sourceRootId: 'relink-1',
            relativePath: 'b.jpg',
            byteSize: away.meta('b.jpg').byteSize,
            mtimeMs: away.meta('b.jpg').mtimeMs + 1,
          },
        },
      )

      await restorePhotoFolderForActiveBook()

      expect(getAssetSource('mine')?.name).toBe('a.jpg')
      expect(getAssetSource('theirs')).toBeUndefined()
      expect(getAssetSource('nopath')).toBeUndefined()
      expect(getAssetSource('empty')).toBeUndefined()
      expect(getAssetSource('redated')).toBeUndefined()
    })

    it('a book opened while a relink file is read gets none of it', async () => {
      const away = await folder('Away', ['a.jpg'])
      await rememberRelinkFolder('relink-1', away.directory)
      openBook('book-a', {
        a: {
          sourceRootId: 'relink-1',
          relativePath: 'a.jpg',
          ...away.meta('a.jpg'),
        },
      })
      const getFileHandle = away.directory.getFileHandle.bind(away.directory)
      away.directory.getFileHandle = (name, options) => {
        openBook('book-b', {
          a: {
            sourceRootId: 'relink-1',
            relativePath: 'a.jpg',
            ...away.meta('a.jpg'),
          },
        })
        return getFileHandle(name, options)
      }

      await restorePhotoFolderForActiveBook()

      expect(getBookStoreSnapshot().book.id).toBe('book-b')
      expect(getAssetSource('a')).toBeUndefined()
    })

    it('a book opened while a relink handle is recalled registers no relink source', async () => {
      const away = await folder('Away', ['a.jpg'])
      await rememberRelinkFolder('relink-1', away.directory)
      openBook('book-a', {
        a: { sourceRootId: 'relink-1', relativePath: 'a.jpg' },
      })
      // the photo folder's restore recalls nothing (no binding, no root): the first recall is the relink one
      openBDuringNext('recallSourceRootHandle')

      await restorePhotoFolderForActiveBook()

      expect(getRegisteredAssetSource('relink-1')).toBeUndefined()
      expect(withheldRelinkRootsForTests()).toStrictEqual([])
    })

    it('Allow access with no withheld relink folder reads no stray one', async () => {
      const { directory } = await folder('Trip', [], 'prompt')
      await persistBoundPhotoFolder('root-t', directory)
      forgetSession()
      await restorePhotoFolderForActiveBook()
      directory.enqueueRequestResults('granted')

      await expect(regrantPhotoFolder(ask)).resolves.toBe('granted')

      expect(getRegisteredAssetSource('S')).toBeUndefined()
      expect(getRegisteredAssetSource('root-t')).toBeDefined()
    })
  })
})

// last: a module registry reset gives later dynamic imports fresh modules
describe('photoRootSession module start', () => {
  it('starts idle with no folder and no refusal', async () => {
    vi.resetModules()
    const fresh = await import('./photoRootSession')
    expect(fresh.getPhotoRootSessionSnapshot()).toStrictEqual({
      photoAccessPhase: 'idle',
      photoAccessRefused: false,
      photoFolderLabel: null,
      hasPhotoFolder: false,
      photoFolderChecking: false,
    })
  })
})
