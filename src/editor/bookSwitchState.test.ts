import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryDerivedCache, setDerivedCacheForTests } from '../assets'
import { THUMB_PRESET_ID, tierPresetId } from '../assets/derivedCache/presets'
import { resetAssetPool } from '../photo/assetPool'
import {
  getAssetSource,
  resetAssetSources,
  retainAssetSource,
} from '../photo/assetSources'
import { mockWorkerSuccess } from '../photo/photo.test-helpers'
import {
  getTierUrl,
  putCachedTierForHash,
  requestTier,
  resetTierCache,
} from '../photo/tierCache'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
} from '../project'
import { clearRegisteredAssetSources } from './assetSourceRegistry'
import { readSource } from './export/startExportSite'
import {
  getThumbUrl,
  hasThumbData,
  putCachedThumbForHash,
  resetThumbCache,
  setThumbUrl,
} from './thumbCache'
import {
  getDisplayedPreview,
  queueTierSwap,
  resetTierDisplay,
  setSpreadTiers,
} from './tierDisplay'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import {
  commitZoom,
  getCommittedCamera,
  getLiveZoom,
  resetCameraStore,
} from './cameraStore'
import {
  getFilmstripAnchor,
  getFilmstripCurrentRow,
  noteFilmstripRowFocus,
  resetFilmstripGridFocus,
  setFilmstripAnchor,
} from './filmstripGridFocus'
import {
  getSelectedAssetId,
  getSelectedAssetIds,
  resetGallerySelection,
  setSelectedAssetIds,
} from './gallerySelection'
import {
  appendImportErrors,
  getImportErrors,
  isImportErrorsPanelOpen,
  openImportErrorsPanel,
  resetImportErrorsStoreForTests,
} from './importErrorsStore'
import {
  configureProjectSession,
  createBookInLibrary,
  createLibrary,
  leaveEditorForLibrary,
  openBookFromLibrary,
  resetProjectSessionForTests,
} from './projectSession'
import {
  getFoundRelinkIds,
  getRelinkStatuses,
  isRelinkDialogOpen,
  markRelinkFound,
  patchRelinkStatus,
  resetRelinkStore,
  setRelinkDialogOpen,
} from './relink/statusStore'
import {
  getTextEdit,
  resetTextEditForTests,
  startTextEdit,
} from './textEditStore'

const SHARED_ASSET = 'asset-1-IMG_0001.jpg'

/** Library with books A and B; A is open. */
async function openBookA(): Promise<{ bookA: string; bookB: string }> {
  const storage = createMemoryLibraryStorage()
  configureProjectSession({
    session: createMemorySessionState(),
    createStorage: () => storage,
    pickDirectory: () =>
      Promise.resolve({
        id: 'library',
      } as unknown as FileSystemDirectoryHandle),
  })
  await createLibrary()
  const bookB = await createBookInLibrary('B')
  assert(bookB.ok, 'expected book B')
  await leaveEditorForLibrary()
  const bookA = await createBookInLibrary('A')
  assert(bookA.ok, 'expected book A')
  return { bookA: bookA.value.id, bookB: bookB.value.id }
}

/** Book A's editor state in every per-book store. */
function setStateOfA(): void {
  const spreadId = getBookStoreSnapshot().book.spreads[0]?.id ?? 'spread-1'
  setSelectedAssetIds([SHARED_ASSET])
  startTextEdit({ spreadId, frameId: 'text-a' })
  appendImportErrors([
    {
      id: 'err-a',
      name: 'a.heic',
      message: 'Could not decode',
      reason: 'decode-failed',
    },
  ])
  openImportErrorsPanel()
  patchRelinkStatus(SHARED_ASSET, 'missing')
  markRelinkFound([SHARED_ASSET])
  setRelinkDialogOpen(true)
  setFilmstripAnchor(SHARED_ASSET)
  noteFilmstripRowFocus(SHARED_ASSET, true)
}

function stateSeen() {
  return {
    selectedAsset: getSelectedAssetId(),
    selectedAssets: getSelectedAssetIds(),
    textEdit: getTextEdit(),
    importErrors: getImportErrors().map((error) => error.id),
    importErrorsPanelOpen: isImportErrorsPanelOpen(),
    relinkStatuses: [...getRelinkStatuses().keys()],
    relinkFound: [...getFoundRelinkIds()],
    relinkDialogOpen: isRelinkDialogOpen(),
    filmstripAnchor: getFilmstripAnchor(),
    filmstripRow: getFilmstripCurrentRow(),
  }
}

const NOTHING_OF_A = {
  selectedAsset: null,
  selectedAssets: [],
  textEdit: null,
  importErrors: [],
  importErrorsPanelOpen: false,
  relinkStatuses: [],
  relinkFound: [],
  relinkDialogOpen: false,
  filmstripAnchor: null,
  filmstripRow: null,
}

function resetAll(): void {
  resetBookStore()
  resetProjectSessionForTests()
  clearRegisteredAssetSources()
  resetGallerySelection()
  resetTextEditForTests()
  resetCameraStore()
  resetImportErrorsStoreForTests()
  resetRelinkStore()
  resetFilmstripGridFocus()
}

describe('per-book editor state across a book switch', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    resetAll()
  })

  afterEach(() => {
    resetAll()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("book B opened right after book A sees none of A's editor state", async () => {
    const { bookB } = await openBookA()
    setStateOfA()
    expect(stateSeen()).not.toEqual(NOTHING_OF_A)

    const opened = await openBookFromLibrary(bookB)
    assert(opened.ok, 'expected book B open')

    expect(getBookStoreSnapshot().book.id).toBe(bookB)
    expect(stateSeen()).toEqual(NOTHING_OF_A)
  })

  it("closing book A to the library drops A's editor state", async () => {
    await openBookA()
    setStateOfA()

    await leaveEditorForLibrary()

    expect(stateSeen()).toEqual(NOTHING_OF_A)
  })

  it('a selection made in book B after the switch stays', async () => {
    const { bookB } = await openBookA()
    const opened = await openBookFromLibrary(bookB)
    assert(opened.ok, 'expected book B open')

    setSelectedAssetIds([SHARED_ASSET])
    await Promise.resolve()

    expect(getSelectedAssetIds()).toEqual([SHARED_ASSET])
  })

  it('a switch leaves the camera to the canvas, which fits it on mount', async () => {
    const { bookB } = await openBookA()
    commitZoom(2.5, 400, 300)

    const opened = await openBookFromLibrary(bookB)
    assert(opened.ok, 'expected book B open')

    expect({
      zoom: getCommittedCamera().zoom,
      left: getCommittedCamera().scrollLeft,
      live: getLiveZoom(),
    }).toEqual({ zoom: 2.5, left: 400, live: 2.5 })
  })
})

/** Digest B's stored cache entries go under (a SHA-256 hex like `cacheKeyFromRecord`'s). */
const B_KEY = 'b'.repeat(64)

const frames: FrameRequestCallback[] = []

/** Microtasks and animation frames until the caches' publishes are done. */
async function settle(): Promise<void> {
  for (let step = 0; step < 12; step += 1) {
    await Promise.resolve()
    for (const callback of frames.splice(0)) {
      callback(0)
    }
  }
}

function resetCaches(): void {
  resetThumbCache()
  resetTierCache()
  resetTierDisplay()
  resetAssetSources()
  resetAssetPool()
  setDerivedCacheForTests(undefined)
  frames.length = 0
}

describe('what is kept by photo id across a book switch', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frames.push(cb)
      return frames.length
    })
    let made = 0
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      made += 1
      return `blob:made-${String(made)}`
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    mockWorkerSuccess({
      ok: true,
      name: 'IMG_0001.jpg',
      mimeType: 'image/jpeg',
      byteLength: 1,
      width: 2,
      height: 2,
      correctedWidth: 2,
      correctedHeight: 2,
      orientation: 1,
      previewBuffer: new Uint8Array([7]).buffer,
      previewMimeType: 'image/jpeg',
    })
    resetAll()
    resetCaches()
  })

  afterEach(() => {
    resetAll()
    resetCaches()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("book B, holding A's photo id, finds no file, thumb or decoded picture of A; A finds its own again", async () => {
    const cache = createMemoryDerivedCache()
    setDerivedCacheForTests(cache)
    const { bookA, bookB } = await openBookA()
    const fileA = new File([new Uint8Array([1])], 'IMG_0001.jpg', {
      type: 'image/jpeg',
    })
    retainAssetSource(SHARED_ASSET, fileA)
    setThumbUrl(SHARED_ASSET, new Uint8Array([1]).buffer, 'image/jpeg')
    requestTier(SHARED_ASSET, 320)
    await settle()
    const thumbA = getThumbUrl(SHARED_ASSET)
    const tierA = getTierUrl(SHARED_ASSET, 320)
    expect(getAssetSource(SHARED_ASSET)).toBe(fileA)
    expect(thumbA).toBeDefined()
    expect(tierA).toBeDefined()

    const opened = await openBookFromLibrary(bookB)
    assert(opened.ok, 'expected book B open')
    await settle()

    expect(getBookStoreSnapshot().book.id).toBe(bookB)
    expect(getAssetSource(SHARED_ASSET)).toBeUndefined()
    expect(getThumbUrl(SHARED_ASSET)).toBeUndefined()
    expect(hasThumbData(SHARED_ASSET)).toBe(false)
    expect(getTierUrl(SHARED_ASSET, 320)).toBeUndefined()
    // Print / Export / Publish of B, its folder not readable: the photo is missing, never A's file.
    await expect(
      readSource(SHARED_ASSET, {
        sourceRootId: 'root-b',
        relativePath: 'IMG_0001.jpg',
      }),
    ).rejects.toThrow('Photo source unavailable')
    // The stored cache never takes A's picture under B's key.
    await putCachedThumbForHash(SHARED_ASSET, B_KEY)
    await putCachedTierForHash(SHARED_ASSET, B_KEY)
    expect((await cache.get(B_KEY, THUMB_PRESET_ID)).ok).toBe(false)
    expect((await cache.get(B_KEY, tierPresetId(320))).ok).toBe(false)

    // Back to A: its own file, thumb and picture are still at hand.
    const back = await openBookFromLibrary(bookA)
    assert(back.ok, 'expected book A open')
    expect(getAssetSource(SHARED_ASSET)).toBe(fileA)
    expect(getThumbUrl(SHARED_ASSET)).toBe(thumbA)
    expect(getTierUrl(SHARED_ASSET, 320)).toBe(tierA)
  })

  it("what B reads under the shared id stays B's; A keeps its own", async () => {
    const { bookA, bookB } = await openBookA()
    setThumbUrl(SHARED_ASSET, new Uint8Array([1]).buffer, 'image/jpeg')
    const thumbA = getThumbUrl(SHARED_ASSET)

    assert((await openBookFromLibrary(bookB)).ok, 'expected book B open')
    const fileB = new File([new Uint8Array([2])], 'IMG_0001.jpg')
    retainAssetSource(SHARED_ASSET, fileB)
    setThumbUrl(SHARED_ASSET, new Uint8Array([2]).buffer, 'image/jpeg')
    const thumbB = getThumbUrl(SHARED_ASSET)
    expect(thumbB).toBeDefined()
    expect(thumbB).not.toBe(thumbA)
    expect(getAssetSource(SHARED_ASSET)).toBe(fileB)

    assert((await openBookFromLibrary(bookA)).ok, 'expected book A open')
    expect(getThumbUrl(SHARED_ASSET)).toBe(thumbA)
    expect(getAssetSource(SHARED_ASSET)).toBeUndefined()
  })

  it("drops the sharp picture shown for A, and a swap of A's decoded across the switch", async () => {
    const decoded: (() => void)[] = []
    vi.spyOn(HTMLImageElement.prototype, 'decode').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          decoded.push(resolve)
        }),
    )
    const { bookB } = await openBookA()
    setSpreadTiers('s1', new Map([[SHARED_ASSET, 320]]))
    queueTierSwap(SHARED_ASSET, 320, 'blob:a-shown')
    await settle()
    decoded.shift()?.()
    await settle()
    expect(getDisplayedPreview(SHARED_ASSET)).toBe('blob:a-shown')

    queueTierSwap(SHARED_ASSET, 320, 'blob:a-late')
    await settle()
    assert((await openBookFromLibrary(bookB)).ok, 'expected book B open')
    decoded.shift()?.()
    await settle()

    expect(getDisplayedPreview(SHARED_ASSET)).toBeUndefined()
  })
})
