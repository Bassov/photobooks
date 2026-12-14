import assert from 'node:assert/strict'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMemoryLibraryStorage,
  createMemorySessionState,
} from '../project'
import { clearRegisteredAssetSources } from './assetSourceRegistry'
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
