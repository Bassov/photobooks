import { afterEach, describe, expect, it, vi } from 'vitest'

import { retainAssetSource, resetAssetSources } from '../../photo/assetSources'
import { getBookStoreSnapshot, resetBookStore } from '../bookStore'
import {
  resetPhotoRootSessionForTests,
  setPhotoAccessPhaseForTests,
} from '../photoRootSession'
import * as projectSession from '../projectSession'
import {
  installRelinkAutoDetect,
  RETAIN_DETECT_WAIT_MS,
  relinkDetectKey,
  resetRelinkAutoDetect,
  syncRelinkAutoDetect,
} from './autoDetect'
import * as detect from './detect'
import {
  getRelinkStatus,
  isRelinkDialogOpen,
  resetRelinkStore,
} from './statusStore'

describe('autoDetect', () => {
  afterEach(() => {
    resetRelinkAutoDetect()
    resetRelinkStore()
    resetAssetSources()
    resetBookStore()
    vi.restoreAllMocks()
  })

  it('relinkDetectKey joins book id, gallery, import, and sourced count', () => {
    expect(relinkDetectKey(null, 'a\0b', false, 0)).toBe(':a\0b:0:0')
    expect(relinkDetectKey('book-1', 'x', true, 2)).toBe('book-1:x:1:2')
    expect(relinkDetectKey('book-1', 'x', false, 0, 'root-1')).toBe(
      'book-1:x:0:0:withheld:root-1',
    )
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
    vi.useFakeTimers()
    const off = installRelinkAutoDetect()
    try {
      expect(getRelinkStatus('a1')).toBe('missing')
      // `Allow access`: the rescan's verify retains the File after the last publish
      retainAssetSource('a1', new File([new Uint8Array([1])], 'a1.jpg'))
      await vi.advanceTimersByTimeAsync(RETAIN_DETECT_WAIT_MS)
      expect(getRelinkStatus('a1')).toBeUndefined()
    } finally {
      off()
    }
    // uninstalled: a retain no longer detects
    const spy = vi.spyOn(detect, 'detectMissingAssets')
    retainAssetSource('a1', new File([new Uint8Array([2])], 'a1.jpg'))
    await vi.advanceTimersByTimeAsync(RETAIN_DETECT_WAIT_MS)
    expect(spy).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('files that attach one by one within the wait clear their marks in one detect', async () => {
    const ids = ['a1', 'a2', 'a3']
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ids,
        assets: Object.fromEntries(
          ids.map((id) => [
            id,
            { sourceRootId: 'root', relativePath: `${id}.jpg` },
          ]),
        ),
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
    vi.useFakeTimers()
    const off = installRelinkAutoDetect()
    try {
      const spy = vi.spyOn(detect, 'detectMissingAssets')
      for (const id of ids) {
        retainAssetSource(id, new File([new Uint8Array([1])], `${id}.jpg`))
        // each attach in its own task, as a check's verify lands them
        await vi.advanceTimersByTimeAsync(1)
      }
      expect(spy).not.toHaveBeenCalled()
      expect(getRelinkStatus('a1')).toBe('missing')
      await vi.advanceTimersByTimeAsync(RETAIN_DETECT_WAIT_MS)
      expect(spy).toHaveBeenCalledTimes(1)
      expect(ids.map(getRelinkStatus)).toEqual([
        undefined,
        undefined,
        undefined,
      ])
    } finally {
      off()
      vi.useRealTimers()
    }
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
