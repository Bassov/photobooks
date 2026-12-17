import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import App from './App'
import { resetScanWorker } from './assets'
import { stubScanWorker } from './assets/scanWorkerMock.test-helpers'
import { getBookStoreSnapshot, resetBookStore } from './editor/bookStore'
import * as bookStore from './editor/bookStore'
import * as importPhotos from './editor/importPhotos'
import {
  attachMemoryLibraryForTests,
  resetProjectSessionForTests,
  setSurfaceForTests,
  startSessionEditor,
} from './editor/projectSession'
import * as projectSession from './editor/projectSession'
import * as photoRootSession from './editor/photoRootSession'
import { resetThumbCache } from './editor/thumbCache'
import { createFakeBrowserDirectory } from './project/fsa/browserDirectory.test-helpers'
import { resetAssetPool } from './photo/assetPool'
import * as pickPhotos from './photo/pickPhotos'
import { mockWorkerSuccess } from './photo/photo.test-helpers'

async function enterEditor(): Promise<void> {
  await attachMemoryLibraryForTests()
  startSessionEditor()
  await waitFor(() => {
    expect(screen.getByTestId('editor-shell')).toBeTruthy()
  })
}

describe('App editor shell', () => {
  // The editor is a lazy chunk and its first mount is cold: transform and
  // mount it once here, so the first test's 1 s `waitFor` only sees a warm
  // mount (a loaded host spent it on the cold one).
  beforeAll(async () => {
    const { EditorShell } = await import('./editor/EditorShell')
    render(<EditorShell />)
    cleanup()
    resetBookStore()
    resetThumbCache()
    resetAssetPool()
  })

  beforeEach(() => {
    stubScanWorker()
    resetBookStore()
    resetProjectSessionForTests()
    resetThumbCache()
    resetAssetPool()
    Object.defineProperty(globalThis, 'isSecureContext', {
      configurable: true,
      value: true,
    })
    Object.defineProperty(globalThis, 'showDirectoryPicker', {
      configurable: true,
      value: () => {
        throw new Error('unused picker')
      },
    })
  })

  afterEach(() => {
    resetScanWorker()
    cleanup()
    resetBookStore()
    resetProjectSessionForTests()
    resetThumbCache()
    resetAssetPool()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    window.history.replaceState(null, '', '/')
  })

  it('shows welcome then editor shell with workspace and filmstrip', async () => {
    render(<App />)
    expect(screen.getByTestId('welcome-screen')).toBeTruthy()
    await enterEditor()
    expect(screen.getByTestId('editor-workspace')).toBeTruthy()
    expect(screen.getByTestId('filmstrip')).toBeTruthy()
    expect(screen.getByTestId('film-add-folder')).toBeTruthy()
    expect(screen.queryByTestId('choose-photo-folder')).toBeNull()
    expect(screen.queryByTestId('photo-card')).toBeNull()
  })

  it('shows unsupported screen when the directory picker is missing', async () => {
    Reflect.deleteProperty(globalThis, 'showDirectoryPicker')
    render(<App />)
    await waitFor(() => {
      expect(screen.getByTestId('unsupported-browser')).toBeTruthy()
    })
    expect(screen.queryByTestId('welcome-screen')).toBeNull()
    expect(screen.queryByTestId('editor-shell')).toBeNull()
  })

  it('reaches the unsupported surface through the production session API, not a test hook', async () => {
    const testHook = vi
      .spyOn(projectSession, 'setSurfaceForTests')
      .mockImplementation(() => {
        throw new Error('test hook on the production path')
      })
    Reflect.deleteProperty(globalThis, 'showDirectoryPicker')
    render(<App />)
    await waitFor(() => {
      expect(screen.getByTestId('unsupported-browser')).toBeTruthy()
    })
    expect(projectSession.getProjectSessionSnapshot().surface).toBe(
      'unsupported',
    )
    expect(projectSession.getProjectSessionSnapshot().restorePending).toBe(
      false,
    )
    expect(testHook).not.toHaveBeenCalled()
  })

  it('installs the dev test API and restores the last library on a supported browser', async () => {
    const expose = vi.spyOn(projectSession, 'exposeProjectSessionTestApi')
    const restore = vi
      .spyOn(projectSession, 'tryRestore')
      .mockResolvedValue({ ok: true, value: null })
    render(<App />)
    await waitFor(() => {
      expect(restore).toHaveBeenCalledTimes(1)
    })
    expect(expose).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('welcome-screen')).toBeTruthy()
  })

  it('does not restore on an unsupported browser', async () => {
    const restore = vi.spyOn(projectSession, 'tryRestore')
    Reflect.deleteProperty(globalThis, 'showDirectoryPicker')
    render(<App />)
    await waitFor(() => {
      expect(screen.getByTestId('unsupported-browser')).toBeTruthy()
    })
    expect(restore).not.toHaveBeenCalled()
  })

  it('opens the painter fixture in the editor for ?fixture=painter', async () => {
    window.history.replaceState(null, '', '/?fixture=painter')
    const restore = vi.spyOn(projectSession, 'tryRestore')
    const startEditor = vi.spyOn(projectSession, 'startSessionEditor')
    const loadFixture = vi
      .spyOn(bookStore, 'loadPainterFixture')
      .mockImplementation(() => undefined)
    Reflect.deleteProperty(globalThis, 'showDirectoryPicker')
    render(<App />)
    await waitFor(() => {
      expect(loadFixture).toHaveBeenCalledTimes(1)
    })
    expect(startEditor).toHaveBeenCalledTimes(1)
    expect(restore).not.toHaveBeenCalled()
    expect(screen.queryByTestId('unsupported-browser')).toBeNull()
  })

  it.each([
    ['a restored book', { ok: true, value: {} }, false],
    ['no last book', { ok: true, value: null }, true],
    ['a failed restore', { ok: false, code: 'not-found' }, true],
  ] as const)(
    '?testLibrary with %s attaches the OPFS test library only when nothing was restored',
    async (_label, restored, attaches) => {
      window.history.replaceState(null, '', '/?testLibrary')
      const restore = vi
        .spyOn(projectSession, 'tryRestore')
        .mockResolvedValue(
          restored as Awaited<ReturnType<typeof projectSession.tryRestore>>,
        )
      const attach = vi
        .spyOn(projectSession, 'attachOpfsTestLibrary')
        .mockResolvedValue({ ok: false, code: 'not-found' })
      Reflect.deleteProperty(globalThis, 'showDirectoryPicker')
      render(<App />)
      await waitFor(() => {
        expect(restore).toHaveBeenCalledTimes(1)
      })
      await Promise.resolve()
      await Promise.resolve()
      expect(attach).toHaveBeenCalledTimes(attaches ? 1 : 0)
      expect(screen.queryByTestId('unsupported-browser')).toBeNull()
    },
  )

  it('shows library screen after attaching a memory library', async () => {
    render(<App />)
    expect(screen.getByTestId('welcome-screen')).toBeTruthy()
    const attached = await attachMemoryLibraryForTests()
    expect(attached.ok).toBe(true)
    setSurfaceForTests('library')
    await waitFor(() => {
      expect(screen.getByTestId('library-screen')).toBeTruthy()
    })
  })

  it('imports a file via the photo folder picker into the gallery', async () => {
    const previewBuffer = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer
    mockWorkerSuccess({
      ok: true,
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      byteLength: 4,
      width: 30,
      height: 20,
      correctedWidth: 30,
      correctedHeight: 20,
      orientation: 1,
      previewBuffer,
      previewMimeType: 'image/jpeg',
    })
    // mockWorkerSuccess replaces Worker — reinstall scan stub after.
    stubScanWorker()
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-thumb')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)

    const directory = createFakeBrowserDirectory({ name: 'photos' })
    directory.writeFile('a.jpg', new Uint8Array([1, 2, 3]))
    vi.spyOn(pickPhotos, 'canUseDirectoryPicker').mockReturnValue(true)
    vi.spyOn(pickPhotos, 'pickFolderWithDirectoryPicker').mockResolvedValue({
      directory,
    })
    vi.spyOn(photoRootSession, 'bindPhotoFolder').mockResolvedValue({
      sourceRootId: 'root-test',
    })
    vi.spyOn(photoRootSession, 'persistBoundPhotoFolder').mockResolvedValue(
      true,
    )
    vi.spyOn(
      photoRootSession,
      'registerBoundPhotoFolderSource',
    ).mockImplementation(vi.fn())
    vi.spyOn(importPhotos, 'importPhotoFiles').mockResolvedValue({
      imported: 1,
      errors: [],
      skipped: 0,
    })

    render(<App />)
    await enterEditor()
    fireEvent.click(screen.getByTestId('film-add-folder'))

    await waitFor(() => {
      expect(importPhotos.importPhotoFiles).toHaveBeenCalledWith(
        [expect.objectContaining({ name: 'a.jpg' })],
        expect.objectContaining({ source: 'folder' }),
      )
    })
    expect(getBookStoreSnapshot()).toBeTruthy()
  })

  it('shows per-file error for TIFF without aborting', async () => {
    stubScanWorker()
    const directory = createFakeBrowserDirectory({ name: 'photos' })
    directory.writeFile('scan.tiff', new Uint8Array([1]))
    vi.spyOn(pickPhotos, 'canUseDirectoryPicker').mockReturnValue(true)
    vi.spyOn(pickPhotos, 'pickFolderWithDirectoryPicker').mockResolvedValue({
      directory,
    })
    vi.spyOn(photoRootSession, 'bindPhotoFolder').mockResolvedValue({
      sourceRootId: 'root-test',
    })
    vi.spyOn(photoRootSession, 'persistBoundPhotoFolder').mockResolvedValue(
      true,
    )
    vi.spyOn(
      photoRootSession,
      'registerBoundPhotoFolderSource',
    ).mockImplementation(vi.fn())

    render(<App />)
    await enterEditor()
    fireEvent.click(screen.getByTestId('film-add-folder'))

    await waitFor(() => {
      expect(screen.getByTestId('editor-status').textContent).toMatch(
        /Unsupported/i,
      )
    })
  })
})
