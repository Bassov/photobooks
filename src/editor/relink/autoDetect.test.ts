import { afterEach, describe, expect, it, vi } from 'vitest'

import * as assetSources from '../../photo/assetSources'
import { retainAssetSource, resetAssetSources } from '../../photo/assetSources'
import { getBookStoreSnapshot, resetBookStore } from '../bookStore'
import {
  resetPhotoRootSessionForTests,
  setPhotoAccessPhaseForTests,
  setPhotoFolderCheckingForTests,
} from '../photoRootSession'
import * as projectSession from '../projectSession'
import {
  installRelinkAutoDetect,
  relinkDetectKey,
  resetRelinkAutoDetect,
  syncRelinkAutoDetect,
} from './autoDetect'
import * as detect from './detect'
import {
  getRelinkStatus,
  getRelinkStatuses,
  isRelinkDialogOpen,
  resetRelinkStore,
  subscribeRelink,
} from './statusStore'

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })
}

describe('autoDetect', () => {
  afterEach(() => {
    resetRelinkAutoDetect()
    resetRelinkStore()
    resetAssetSources()
    resetBookStore()
    vi.restoreAllMocks()
  })

  it('relinkDetectKey joins book id, gallery, and import', () => {
    expect(relinkDetectKey(null, 'a\0b', false)).toBe(':a\0b:0')
    expect(relinkDetectKey('book-1', 'x', true)).toBe('book-1:x:1')
    expect(relinkDetectKey('book-1', 'x', false, 'root-1')).toBe(
      'book-1:x:0:withheld:root-1',
    )
    expect(relinkDetectKey('book-1', 'x', false, null, true)).toBe(
      'book-1:x:0:checking',
    )
    expect(relinkDetectKey('book-1', 'x', false, 'root-1', true)).toBe(
      'book-1:x:0:withheld:root-1:checking',
    )
  })

  it('8,000 photos attached one by one cost the detect one photo each and the statuses one copy per publish', async () => {
    const count = 8000
    const gallery = Array.from({ length: count }, (_, i) => `p${String(i)}`)
    const assets = Object.fromEntries(
      gallery.map((id) => [
        id,
        { sourceRootId: 'root', relativePath: `${id}.jpg` },
      ]),
    )
    resetBookStore({
      book: { ...getBookStoreSnapshot().book, gallery, assets },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: false,
      accessPhase: 'idle',
    })
    const off = installRelinkAutoDetect()
    let publishes = 0
    const unsub = subscribeRelink(() => {
      publishes += 1
    })
    try {
      expect(getRelinkStatuses().size).toBe(count)
      const sourceReads = vi.spyOn(assetSources, 'getAssetSource')
      // every Map built from another's entries, counted with its size: the statuses' copies
      const RealMap = Map
      let copies = 0
      let copiedEntries = 0
      vi.stubGlobal(
        'Map',
        class<K, V> extends RealMap<K, V> {
          constructor(entries?: Iterable<readonly [K, V]> | null) {
            super(entries)
            if (entries !== undefined && entries !== null) {
              copies += 1
              copiedEntries += this.size
            }
          }
        },
      )
      const file = new File([new Uint8Array([1])], 'p.jpg')
      const frames = 8
      for (const [i, id] of gallery.entries()) {
        retainAssetSource(id, file)
        await Promise.resolve()
        // the store reads the attached photo found at once
        expect(getRelinkStatus(id)).toBeUndefined()
        // a frame now and then: the snapshot is published once per frame, not per file
        if (i % (count / frames) === count / frames - 1) {
          await nextFrame()
        }
      }
      vi.unstubAllGlobals()
      // linear: about one source read per attached file, not the gallery per file
      expect(sourceReads.mock.calls.length).toBeLessThanOrEqual(2 * count)
      // one publish per frame and at most one copy of the statuses per publish (a copy per file was 8,000 copies
      // of up to 8,000 entries)
      expect(publishes).toBe(frames)
      expect(copies).toBeLessThanOrEqual(publishes)
      expect(copiedEntries).toBeLessThanOrEqual(publishes * count)
      expect(getRelinkStatuses().size).toBe(0)
    } finally {
      vi.unstubAllGlobals()
      unsub()
      off()
    }
  })

  it('a File attaching mid-import marks nothing, and the detect after the import runs whole', async () => {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1', 'a2', 'a3'],
        assets: {
          a1: { sourceRootId: 'root', relativePath: 'a1.jpg' },
          a2: { sourceRootId: 'root', relativePath: 'a2.jpg' },
          a3: { sourceRootId: 'root', relativePath: 'a3.jpg' },
        },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: false,
      accessPhase: 'idle',
    })
    const off = installRelinkAutoDetect()
    try {
      expect([...getRelinkStatuses().keys()]).toEqual(['a1', 'a2', 'a3'])
      // an import runs: a File attaching marks nothing
      const s = getBookStoreSnapshot()
      resetBookStore({ ...s, importRunning: true })
      retainAssetSource('a1', new File([new Uint8Array([1])], 'a1.jpg'))
      await Promise.resolve()
      expect(getRelinkStatus('a1')).toBe('missing')
      // the import ends: the whole detect runs and the attached photo is found
      resetBookStore({ ...getBookStoreSnapshot(), importRunning: false })
      expect(getRelinkStatus('a1')).toBeUndefined()
      expect(getRelinkStatus('a2')).toBe('missing')
      // a photo that is not marked stays unmarked when its File attaches again
      retainAssetSource('a1', new File([new Uint8Array([2])], 'a1.jpg'))
      await Promise.resolve()
      expect(getRelinkStatus('a1')).toBeUndefined()
      // one File attaches: only its photo loses the mark
      retainAssetSource('a2', new File([new Uint8Array([1])], 'a2.jpg'))
      await Promise.resolve()
      expect(getRelinkStatus('a2')).toBeUndefined()
      expect(getRelinkStatus('a3')).toBe('missing')
      await nextFrame()
      expect([...getRelinkStatuses()]).toEqual([['a3', 'missing']])
    } finally {
      off()
    }
  })

  it('an installed detect takes the mark off when Chrome asks again for the photo folder, and puts it back after', () => {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1'],
        assets: { a1: { sourceRootId: 'root-test', relativePath: 'a1.jpg' } },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: false,
      accessPhase: 'idle',
    })
    const off = installRelinkAutoDetect()
    try {
      // the first detect runs before the folder's ask settles
      expect(getRelinkStatus('a1')).toBe('missing')
      setPhotoAccessPhaseForTests('permission-required', 'Trip')
      expect(getRelinkStatus('a1')).toBeUndefined()
      resetPhotoRootSessionForTests()
      expect(getRelinkStatus('a1')).toBe('missing')
    } finally {
      off()
      resetPhotoRootSessionForTests()
    }
    // uninstalled: a photo-folder change no longer detects
    const spy = vi.spyOn(detect, 'detectMissingAssets')
    setPhotoAccessPhaseForTests('permission-required', 'Trip')
    resetPhotoRootSessionForTests()
    expect(spy).not.toHaveBeenCalled()
  })

  it('an installed detect marks nothing while the folder check runs and marks the absent file the moment it ends', () => {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1', 'a2'],
        assets: {
          a1: { sourceRootId: 'root-test', relativePath: 'a1.jpg' },
          a2: { sourceRootId: 'root-test', relativePath: 'a2.jpg' },
        },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: false,
      accessPhase: 'idle',
    })
    const off = installRelinkAutoDetect()
    try {
      // the open's first detect ran before the check began: the check takes those marks off
      expect(getRelinkStatus('a1')).toBe('missing')
      setPhotoFolderCheckingForTests(true)
      expect(getRelinkStatuses().size).toBe(0)
      // a file the check finds attaches: still nothing marked
      retainAssetSource('a1', new File(['x'], 'a1.jpg'))
      expect(getRelinkStatuses().size).toBe(0)
      setPhotoFolderCheckingForTests(false)
      expect(getRelinkStatus('a1')).toBeUndefined()
      expect(getRelinkStatus('a2')).toBe('missing')
    } finally {
      off()
      resetPhotoRootSessionForTests()
    }
  })

  it('syncRelinkAutoDetect is a no-op on home', () => {
    const spy = vi.spyOn(detect, 'detectMissingAssets')
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'library',
      bookId: null,
      restorePending: false,
      accessPhase: 'idle',
    })
    syncRelinkAutoDetect()
    expect(spy).not.toHaveBeenCalled()
  })

  it('syncRelinkAutoDetect detects once per book+gallery key', () => {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1'],
        assets: {
          a1: {
            contentHash:
              'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          },
        },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: false,
      accessPhase: 'idle',
    })

    syncRelinkAutoDetect()
    expect(getRelinkStatus('a1')).toBe('missing')
    expect(isRelinkDialogOpen()).toBe(true)

    const spy = vi.spyOn(detect, 'detectMissingAssets')
    // the same gallery array is not joined again
    const join = vi.spyOn(getBookStoreSnapshot().book.gallery, 'join')
    syncRelinkAutoDetect()
    expect(spy).not.toHaveBeenCalled()
    expect(join).not.toHaveBeenCalled()

    // another gallery array of the same ids keeps the key; another id makes a new one
    const withGallery = (gallery: string[]) => {
      const s = getBookStoreSnapshot()
      resetBookStore({ ...s, book: { ...s.book, gallery } })
    }
    withGallery(['a1'])
    syncRelinkAutoDetect()
    expect(spy).not.toHaveBeenCalled()
    withGallery(['a1', 'b2'])
    syncRelinkAutoDetect()
    expect(spy).toHaveBeenCalledTimes(1)
    withGallery(['a1'])
    syncRelinkAutoDetect()
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('skips when restorePending or permission-required', () => {
    const spy = vi.spyOn(detect, 'detectMissingAssets')
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: true,
      accessPhase: 'idle',
    })
    syncRelinkAutoDetect()
    expect(spy).not.toHaveBeenCalled()

    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: false,
      accessPhase: 'permission-required',
    })
    syncRelinkAutoDetect()
    expect(spy).not.toHaveBeenCalled()
  })

  it('skips while importRunning and re-detects when sources attach', () => {
    const file = new File([new Uint8Array([1])], 'a.jpg', {
      type: 'image/jpeg',
    })
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1'],
        assets: {
          a1: {
            contentHash:
              'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          },
        },
      },
      sessionMeta: new Map(),
      importRunning: true,
      importExpectedCount: 1,
    })
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: false,
      accessPhase: 'idle',
    })
    const spy = vi.spyOn(detect, 'detectMissingAssets')
    syncRelinkAutoDetect()
    expect(spy).not.toHaveBeenCalled()

    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1'],
        assets: {
          a1: {
            contentHash:
              'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          },
        },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    retainAssetSource('a1', file)
    syncRelinkAutoDetect()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(getRelinkStatus('a1')).toBeUndefined()
  })

  it('an installed detect clears a missing mark when its File attaches with no store publish', async () => {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1'],
        assets: { a1: { sourceRootId: 'root', relativePath: 'a1.jpg' } },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: false,
      accessPhase: 'idle',
    })
    const off = installRelinkAutoDetect()
    try {
      expect(getRelinkStatus('a1')).toBe('missing')
      // `Allow access`: the rescan's verify retains the File after the last publish
      retainAssetSource('a1', new File([new Uint8Array([1])], 'a1.jpg'))
      await Promise.resolve()
      expect(getRelinkStatus('a1')).toBeUndefined()
    } finally {
      off()
    }
    // uninstalled: a retain no longer detects
    const spy = vi.spyOn(detect, 'detectMissingAssets')
    retainAssetSource('a1', new File([new Uint8Array([2])], 'a1.jpg'))
    await Promise.resolve()
    expect(spy).not.toHaveBeenCalled()
  })

  it('installRelinkAutoDetect is idempotent and uninstalls', () => {
    vi.spyOn(projectSession, 'getProjectSessionSnapshot').mockReturnValue({
      ...projectSession.getProjectSessionSnapshot(),
      surface: 'editor',
      bookId: 'book-1',
      restorePending: false,
      accessPhase: 'idle',
    })
    const first = installRelinkAutoDetect()
    const second = installRelinkAutoDetect()
    expect(typeof second).toBe('function')
    second()
    first()
    // After uninstall, a fresh install may detect again with a new gallery key.
    resetRelinkAutoDetect()
    const again = installRelinkAutoDetect()
    again()
  })
})
