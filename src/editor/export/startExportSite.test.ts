import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../../core/testing/fixtures'
import { getDerivative, requestDerivatives } from '../../derivatives/pool'
import { getAssetSource } from '../../photo/assetSources'
import { createSiteExportWorker } from '../../site/export/createSiteExportWorker'
import type { SiteExportMessage } from '../../site/export/site-export.worker'
import { getRegisteredAssetSource } from '../assetSourceRegistry'
import { resetBookStore } from '../bookStore'
import { requestFolderWrite } from './exportSiteFolder'
import { runExportSite, type ExportSiteRunDeps } from './exportSiteRun'
import { exportSiteStore } from './exportSiteStore'
import { startExportSite } from './startExportSite'

vi.mock('./exportSiteRun', () => ({
  runExportSite: vi.fn(() => Promise.resolve()),
}))
vi.mock(import('../../photo/assetSources'), async (importOriginal) => ({
  ...(await importOriginal()),
  getAssetSource: vi.fn(),
}))
vi.mock('../assetSourceRegistry', () => ({ getRegisteredAssetSource: vi.fn() }))
vi.mock('../../site/export/createSiteExportWorker', () => ({
  createSiteExportWorker: vi.fn(),
}))

const folder = { kind: 'directory', name: 'Site' } as FileSystemDirectoryHandle
const book = makeBook({
  id: 'b1',
  title: 'Lake',
  assets: { a: { sourceRootId: 'root', relativePath: 'a.jpg' } },
})

/** Start an export and return what it hands to `runExportSite`. */
function start(): ExportSiteRunDeps {
  startExportSite(folder)
  const deps = vi.mocked(runExportSite).mock.calls.at(-1)?.[0]
  if (deps === undefined) {
    throw new Error('runExportSite was not called')
  }
  return deps
}

class FakeWorker {
  onmessage: ((event: MessageEvent<SiteExportMessage>) => void) | null = null
  onerror: (() => void) | null = null
  postMessage = vi.fn()
  terminate = vi.fn()

  send(data: SiteExportMessage): void {
    this.onmessage?.({ data } as MessageEvent<SiteExportMessage>)
  }
}

function runWith(worker: FakeWorker) {
  vi.mocked(createSiteExportWorker).mockReturnValue(worker as unknown as Worker)
  const onMessage = vi.fn()
  const transfer = [new ArrayBuffer(4)]
  const request = { folder, input: {} } as unknown as Parameters<
    ExportSiteRunDeps['runWorker']
  >[0]
  start().runWorker(request, transfer, onMessage)
  return { onMessage, request, transfer }
}

beforeEach(() => {
  vi.mocked(runExportSite).mockClear()
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  resetBookStore()
})

describe('startExportSite', () => {
  it('runs the export of the open book into the folder with the app services', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_234)

    const deps = start()

    expect(deps.book).toBe(book)
    expect(deps.storage).toBeNull()
    expect(deps.folder).toBe(folder)
    expect(deps.now()).toBe(1_234)
    expect(deps.requestWrite).toBe(requestFolderWrite)
    expect(deps.dispatch).toBe(exportSiteStore.dispatch)
    expect(deps.derivatives.request).toBe(requestDerivatives)
    expect(deps.derivatives.get).toBe(getDerivative)
    vi.restoreAllMocks()
  })

  it('loads the built viewer from the app base', async () => {
    const fetchFile = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('', { status: 404 }))

    await expect(start().loadViewer()).rejects.toThrow('HTTP 404')

    expect(fetchFile).toHaveBeenCalledWith('/site-viewer.json')
    vi.restoreAllMocks()
  })

  it('reads a photo from the session file first', async () => {
    const file = new File(['x'], 'a.jpg')
    vi.mocked(getAssetSource).mockReturnValueOnce(file)

    const blob = await start().derivatives.readSource('a', {
      sourceRootId: 'root',
      relativePath: 'a.jpg',
    })

    expect(blob).toBe(file)
    expect(getRegisteredAssetSource).not.toHaveBeenCalled()
  })

  it('never reads the open book’s session file for another book’s photo under an equal id', async () => {
    vi.mocked(getAssetSource).mockReturnValue(new File(['x'], 'a.jpg'))
    vi.mocked(getRegisteredAssetSource).mockReturnValue(undefined)
    const { readSource } = start().derivatives

    // another book (Export / Publish read every published one): its own folder
    await expect(
      readSource('a', { sourceRootId: 'other-root', relativePath: 'a.jpg' }),
    ).rejects.toThrow('Photo source unavailable')
    await expect(
      readSource('a', { sourceRootId: 'root', relativePath: 'other/a.jpg' }),
    ).rejects.toThrow('Photo source unavailable')
    // an id the open book does not hold
    await expect(
      readSource('z', { sourceRootId: 'root', relativePath: 'a.jpg' }),
    ).rejects.toThrow('Photo source unavailable')
    vi.mocked(getAssetSource).mockReset()
    vi.mocked(getRegisteredAssetSource).mockReset()
  })

  it('reads a photo from its registered folder, else fails', async () => {
    const file = new File(['y'], 'b.jpg')
    const resolveFile = vi.fn((_root: string, path: string) =>
      Promise.resolve(
        path === 'b.jpg'
          ? { ok: true as const, value: file }
          : { ok: false as const, code: 'not-found' as const },
      ),
    )
    vi.mocked(getRegisteredAssetSource).mockReturnValue({
      resolveFile,
    } as unknown as ReturnType<typeof getRegisteredAssetSource>)
    const { readSource } = start().derivatives

    expect(
      await readSource('b', { sourceRootId: 'root', relativePath: 'b.jpg' }),
    ).toBe(file)
    expect(resolveFile).toHaveBeenCalledWith('root', 'b.jpg')
    expect(getRegisteredAssetSource).toHaveBeenCalledWith('root')
    await expect(
      readSource('c', { sourceRootId: 'root', relativePath: 'c.jpg' }),
    ).rejects.toThrow('Photo source unavailable')
    await expect(readSource('d', { sourceRootId: 'root' })).rejects.toThrow(
      'Photo source unavailable',
    )
    await expect(readSource('e', { relativePath: 'b.jpg' })).rejects.toThrow(
      'Photo source unavailable',
    )
    // a folder no longer registered holds no file either
    vi.mocked(getRegisteredAssetSource).mockReturnValueOnce(undefined)
    await expect(
      readSource('b', { sourceRootId: 'root', relativePath: 'b.jpg' }),
    ).rejects.toThrow('Photo source unavailable')
    vi.mocked(getRegisteredAssetSource).mockReset()
  })

  it('passes over a session file whose bytes are gone for the folder’s file, else fails', async () => {
    const gone = (name: string) => {
      const file = new File(['x'], name)
      vi.spyOn(file, 'slice').mockReturnValue({
        arrayBuffer: () =>
          Promise.reject(new DOMException('gone', 'NotFoundError')),
      } as unknown as Blob)
      return file
    }
    const fresh = new File(['y'], 'a.jpg')
    const resolveFile = vi.fn((_root: string, path: string) =>
      Promise.resolve({
        ok: true as const,
        value: path === 'a.jpg' ? fresh : gone(path),
      }),
    )
    vi.mocked(getRegisteredAssetSource).mockReturnValue({
      resolveFile,
    } as unknown as ReturnType<typeof getRegisteredAssetSource>)
    vi.mocked(getAssetSource).mockReturnValue(gone('a.jpg'))
    const { readSource } = start().derivatives

    expect(
      await readSource('a', { sourceRootId: 'root', relativePath: 'a.jpg' }),
    ).toBe(fresh)
    await expect(
      readSource('b', { sourceRootId: 'root', relativePath: 'b.jpg' }),
    ).rejects.toThrow('Photo source unavailable')
    vi.mocked(getAssetSource).mockReset()
    vi.mocked(getRegisteredAssetSource).mockReset()
  })

  it('posts the request with its transfers and keeps the worker for progress', () => {
    const worker = new FakeWorker()
    const { onMessage, request, transfer } = runWith(worker)

    expect(worker.postMessage).toHaveBeenCalledWith(request, transfer)
    worker.send({ phase: 'write', done: 1, total: 2 })

    expect(onMessage).toHaveBeenCalledWith({
      phase: 'write',
      done: 1,
      total: 2,
    })
    expect(worker.terminate).not.toHaveBeenCalled()
  })

  it('ends the worker on its last message', () => {
    const worker = new FakeWorker()
    const { onMessage } = runWith(worker)
    const last = { failed: { code: 'quota' } } as SiteExportMessage

    worker.send(last)

    expect(onMessage).toHaveBeenCalledWith(last)
    expect(worker.terminate).toHaveBeenCalledTimes(1)
  })

  it('reports a worker error as an unknown failure and ends the worker', () => {
    const worker = new FakeWorker()
    const { onMessage } = runWith(worker)

    worker.onerror?.()

    expect(onMessage).toHaveBeenCalledWith({ failed: { code: 'unknown' } })
    expect(worker.terminate).toHaveBeenCalledTimes(1)
  })
})
