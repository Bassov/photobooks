import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

interface Library {
  /** The open library's id, `null` with none open. */
  libraryId: string | null
}

const lib = vi.hoisted((): Library => ({ libraryId: 'lib-1' }))

const io = vi.hoisted(() => ({
  stored: new Map<string, FileSystemDirectoryHandle>(),
  picked: null as FileSystemDirectoryHandle | null,
  others: [] as string[],
  load: vi.fn<(key: string) => Promise<FileSystemDirectoryHandle | null>>(),
  pick: vi.fn<() => Promise<FileSystemDirectoryHandle | null>>(),
  save: vi.fn<(key: string, h: FileSystemDirectoryHandle) => Promise<void>>(),
  start: vi.fn<(folder: FileSystemDirectoryHandle) => void>(),
  titles: vi.fn<(storage: unknown, bookId: string) => Promise<string[]>>(),
}))

vi.mock('../../editor/export/exportSiteFolder', () => ({
  SESSION_FOLDER_KEY: 'session',
  loadExportFolder: io.load,
  pickExportFolder: io.pick,
  saveExportFolder: io.save,
}))
vi.mock('../../editor/export/exportSiteRun', () => ({
  otherPublishedTitles: io.titles,
}))
vi.mock('../../editor/export/startExportSite', () => ({
  startExportSite: io.start,
}))
vi.mock('../../editor/projectSession', () => ({
  getProjectSessionSnapshot: () => ({ libraryId: lib.libraryId }),
  getOpenLibrary: () =>
    lib.libraryId === null
      ? null
      : { storage: 'storage', libraryId: lib.libraryId },
}))

const { forgetSiteFolderForTests, useSiteFolder } =
  await import('./useSiteFolder')
const { finishRuns } = await import('../../editor/finish/finishRuns')
const { exportSiteStore } = await import('../../editor/export/exportSiteStore')

const folder = (name: string) =>
  ({ name, kind: 'directory' }) as FileSystemDirectoryHandle

function wire() {
  io.load.mockImplementation((key) =>
    Promise.resolve(io.stored.get(key) ?? null),
  )
  io.pick.mockImplementation(() => Promise.resolve(io.picked))
  io.save.mockImplementation((key, h) => {
    io.stored.set(key, h)
    return Promise.resolve()
  })
  io.titles.mockImplementation(() => Promise.resolve(io.others))
}

afterEach(() => {
  forgetSiteFolderForTests()
  lib.libraryId = 'lib-1'
  io.stored.clear()
  io.picked = null
  io.others = []
  vi.clearAllMocks()
})

/** A few turns: a read that would have ended has. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

describe('useSiteFolder', () => {
  it('opens with the folder remembered for the library, and the other published books', async () => {
    wire()
    io.stored.set('lib-1', folder('Sites'))
    io.others = ['Ruby', 'Fog']
    const { result } = renderHook(() => useSiteFolder('b1'))
    await waitFor(() => {
      expect(result.current.folder?.name).toBe('Sites')
    })
    await waitFor(() => {
      expect(result.current.others).toEqual(['Ruby', 'Fog'])
    })
    expect(io.load).toHaveBeenCalledWith('lib-1')
    expect(io.titles).toHaveBeenCalledWith('storage', 'b1')
  })

  it('no library: the session’s key and no storage', async () => {
    wire()
    lib.libraryId = null
    const { result } = renderHook(() => useSiteFolder('b1'))
    await settle()
    expect(result.current.folder).toBeNull()
    expect(io.load).toHaveBeenCalledWith('session')
    expect(io.titles).toHaveBeenCalledWith(null, 'b1')
  })

  it('a picker closed changes nothing', async () => {
    wire()
    const { result } = renderHook(() => useSiteFolder('b1'))
    await settle()
    act(() => {
      result.current.choose()
    })
    await settle()
    expect(result.current.folder).toBeNull()
    expect(io.save).not.toHaveBeenCalled()
    expect(io.start).not.toHaveBeenCalled()
  })

  it('a folder chosen is remembered and kept for the next opening; the run does not start', async () => {
    wire()
    io.picked = folder('Sites')
    const first = renderHook(() => useSiteFolder('b1'))
    await settle()
    act(() => {
      first.result.current.choose()
    })
    await settle()
    expect(first.result.current.folder?.name).toBe('Sites')
    expect(io.save).toHaveBeenCalledWith('lib-1', io.picked)
    expect(io.start).not.toHaveBeenCalled()
    first.unmount()
    io.load.mockImplementation(() => new Promise(() => undefined))
    const again = renderHook(() => useSiteFolder('b1'))
    expect(again.result.current.folder?.name).toBe('Sites')
  })

  it('a folder chosen answers the end on the card; a picker closed answers nothing (M293)', async () => {
    wire()
    const { result } = renderHook(() => useSiteFolder('b1'))
    await settle()
    expect(result.current.answered).toBeNull()
    act(() => {
      exportSiteStore.dispatch({ type: 'start' })
      exportSiteStore.dispatch({
        type: 'failed',
        code: 'not-our-export',
        folder: 'Other',
      })
    })
    const failed = finishRuns.getSnapshot().site
    expect(failed.at).toBe('fail')
    act(() => {
      result.current.choose()
    })
    await settle()
    expect(result.current.answered).toBeNull()
    io.picked = folder('Sites')
    act(() => {
      result.current.choose()
    })
    await settle()
    expect(result.current.answered).toBe(failed)
    expect(result.current.folder?.name).toBe('Sites')
    act(() => {
      finishRuns.sheetClosed()
    })
  })

  it('a folder read late does not replace one picked meanwhile', async () => {
    wire()
    let resolve: (h: FileSystemDirectoryHandle | null) => void = () => undefined
    io.load.mockImplementation(
      () =>
        new Promise((r) => {
          resolve = r
        }),
    )
    io.picked = folder('Picked')
    const { result } = renderHook(() => useSiteFolder('b1'))
    act(() => {
      result.current.choose()
    })
    await settle()
    resolve(folder('Old'))
    await settle()
    expect(result.current.folder?.name).toBe('Picked')
  })

  it('Save website runs on the folder; with none it picks one first', async () => {
    wire()
    const { result } = renderHook(() => useSiteFolder('b1'))
    await settle()
    act(() => {
      result.current.save()
    })
    expect(io.pick).toHaveBeenCalledTimes(1)
    expect(io.start).not.toHaveBeenCalled()
    io.picked = folder('Sites')
    act(() => {
      result.current.choose()
    })
    await settle()
    act(() => {
      result.current.save()
    })
    expect(io.start).toHaveBeenCalledWith(io.picked)
  })

  it('a folder read is kept for the next opening; a later read does not replace a kept one', async () => {
    wire()
    io.stored.set('lib-1', folder('Sites'))
    const first = renderHook(() => useSiteFolder('b1'))
    await waitFor(() => {
      expect(first.result.current.folder?.name).toBe('Sites')
    })
    first.unmount()
    io.stored.set('lib-1', folder('Other'))
    const again = renderHook(() => useSiteFolder('b1'))
    expect(again.result.current.folder?.name).toBe('Sites')
    await settle()
    again.unmount()
    const third = renderHook(() => useSiteFolder('b1'))
    expect(third.result.current.folder?.name).toBe('Sites')
  })

  it('another book or library reads again', async () => {
    wire()
    const { rerender } = renderHook(({ id }) => useSiteFolder(id), {
      initialProps: { id: 'b1' },
    })
    await settle()
    rerender({ id: 'b2' })
    await settle()
    expect(io.titles).toHaveBeenLastCalledWith('storage', 'b2')
    expect(io.load).toHaveBeenCalledTimes(2)
    // another library comes with another book
    lib.libraryId = 'lib-2'
    rerender({ id: 'b3' })
    await settle()
    expect(io.load).toHaveBeenLastCalledWith('lib-2')
  })

  it('a failing read of the others leaves none', async () => {
    wire()
    io.titles.mockImplementation(() => Promise.reject(new Error('idb')))
    const { result } = renderHook(() => useSiteFolder('b1'))
    await settle()
    expect(result.current.others).toEqual([])
  })
})
