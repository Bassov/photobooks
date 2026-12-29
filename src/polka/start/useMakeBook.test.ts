import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MakeBookResult } from '../../editor/session/bookFromFolder'

const session = await vi.hoisted(async () =>
  (await import('./sessionDouble.test-helpers')).createSessionDouble(),
)
vi.mock('../../editor/projectSession', () => session)

const engine = vi.hoisted(() => ({
  makeBookFromFolder:
    vi.fn<(directory: FileSystemDirectoryHandle) => Promise<unknown>>(),
}))
vi.mock('../../editor/session/bookFromFolder', () => engine)

const picker = vi.hoisted(() => ({
  pickFolderWithDirectoryPicker:
    vi.fn<() => Promise<{ directory: FileSystemDirectoryHandle } | null>>(),
}))
vi.mock('../../photo/pickPhotos', () => picker)

const { useMakeBook, MAKE_FAILED, LOOKING_AFTER_MS } =
  await import('./useMakeBook')
const { ToastQueue } = await import('../kit')
const { NOT_A_FOLDER } = await import('../kitStart')

const TRIP = { kind: 'directory', name: 'Trip' } as FileSystemDirectoryHandle
/** The making tells the hook when its book opened (the looking line goes). */
const OPENED_HOOK = { onBookOpened: expect.any(Function) as () => void }

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function hook() {
  const toasts = new ToastQueue()
  const add = vi.spyOn(toasts, 'add')
  const { result } = renderHook(() => useMakeBook(toasts))
  return { result, add }
}

/** A promise and the hand that settles it. */
function later<T>() {
  let settle!: (value: T) => void
  const promise = new Promise<T>((resolve) => {
    settle = resolve
  })
  return { promise, settle }
}

/** A drop's data with one file item whose handle `handle` gives. */
function dropOf(handle: (() => Promise<FileSystemHandle | null>) | null) {
  const item =
    handle === null
      ? { kind: 'file' }
      : { kind: 'file', getAsFileSystemHandle: handle }
  return { items: [{ kind: 'string' }, item] } as unknown as DataTransfer
}

describe('useMakeBook looking', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('names the folder only once it gave no photo for a while, and drops it when the book opens', async () => {
    vi.useFakeTimers()
    const made = later<MakeBookResult>()
    picker.pickFolderWithDirectoryPicker.mockResolvedValue({ directory: TRIP })
    engine.makeBookFromFolder.mockReturnValue(made.promise)
    const { result } = hook()

    await act(async () => {
      result.current.choose()
      await vi.advanceTimersByTimeAsync(LOOKING_AFTER_MS - 1)
    })
    expect(result.current.looking).toBeNull()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(result.current.looking).toBe('Trip')

    const [, hooks] = engine.makeBookFromFolder.mock.calls[0] as unknown as [
      unknown,
      { onBookOpened: () => void },
    ]
    act(() => {
      hooks.onBookOpened()
    })
    expect(result.current.looking).toBeNull()
    await act(async () => {
      made.settle({ ok: true, book: {} as never })
      await made.promise
    })
  })

  it('a folder that ends without a photo before the line drops the line’s timer', async () => {
    vi.useFakeTimers()
    picker.pickFolderWithDirectoryPicker.mockResolvedValue({ directory: TRIP })
    engine.makeBookFromFolder.mockResolvedValue({
      ok: false,
      reason: 'no-photos',
      folder: 'Trip',
      files: null,
    })
    const { result } = hook()

    await act(async () => {
      result.current.choose()
      await vi.advanceTimersByTimeAsync(LOOKING_AFTER_MS * 2)
    })
    expect(result.current.looking).toBeNull()
    expect(result.current.noPhotos).toEqual({ folder: 'Trip', files: null })
  })
})

describe('useMakeBook', () => {
  it('makes the book from the chosen folder, off while reading', async () => {
    const made = later<MakeBookResult>()
    picker.pickFolderWithDirectoryPicker.mockResolvedValue({ directory: TRIP })
    engine.makeBookFromFolder.mockReturnValue(made.promise)
    const { result, add } = hook()

    act(() => {
      result.current.choose()
    })
    expect(result.current.reading).toBe(true)
    await waitFor(() => {
      expect(engine.makeBookFromFolder).toHaveBeenCalledWith(TRIP, OPENED_HOOK)
    })
    // a second press while reading asks nothing
    act(() => {
      result.current.choose()
    })
    expect(picker.pickFolderWithDirectoryPicker).toHaveBeenCalledOnce()

    await act(async () => {
      made.settle({ ok: true, book: {} as never })
      await made.promise
    })
    await waitFor(() => {
      expect(result.current.reading).toBe(false)
    })
    expect(result.current.noPhotos).toBeNull()
    expect(add).not.toHaveBeenCalled()
  })

  it('a closed dialog changes nothing', async () => {
    picker.pickFolderWithDirectoryPicker.mockResolvedValue(null)
    const { result, add } = hook()

    act(() => {
      result.current.choose()
    })
    await waitFor(() => {
      expect(result.current.reading).toBe(false)
    })
    expect(engine.makeBookFromFolder).not.toHaveBeenCalled()
    expect(result.current.noPhotos).toBeNull()
    expect(add).not.toHaveBeenCalled()
  })

  it('a folder with no photo stands until Back', async () => {
    picker.pickFolderWithDirectoryPicker.mockResolvedValue({ directory: TRIP })
    engine.makeBookFromFolder.mockResolvedValue({
      ok: false,
      reason: 'no-photos',
      folder: 'Trip',
      files: { count: 5, heic: 3 },
    })
    const { result } = hook()

    act(() => {
      result.current.choose()
    })
    await waitFor(() => {
      expect(result.current.noPhotos).toEqual({
        folder: 'Trip',
        files: { count: 5, heic: 3 },
      })
    })
    expect(result.current.reading).toBe(false)

    act(() => {
      result.current.back()
    })
    expect(result.current.noPhotos).toBeNull()
  })

  it('another book opened while the folder is walked: no screen, no toast', async () => {
    picker.pickFolderWithDirectoryPicker.mockResolvedValue({ directory: TRIP })
    engine.makeBookFromFolder.mockResolvedValue({ ok: false, reason: 'left' })
    const { result, add } = hook()

    act(() => {
      result.current.choose()
    })
    await waitFor(() => {
      expect(result.current.reading).toBe(false)
    })
    expect(engine.makeBookFromFolder).toHaveBeenCalledWith(TRIP, OPENED_HOOK)
    expect(result.current.noPhotos).toBeNull()
    expect(add).not.toHaveBeenCalled()
  })

  it('a failure code is §2’s toast; asking again is Chrome’s screen', async () => {
    picker.pickFolderWithDirectoryPicker.mockResolvedValue({ directory: TRIP })
    engine.makeBookFromFolder
      .mockResolvedValueOnce({ ok: false, code: 'write-failed' })
      .mockResolvedValueOnce({ ok: false, code: 'storage-unavailable' })
      .mockResolvedValueOnce({ ok: false, code: 'permission-required' })
    const { result, add } = hook()

    for (const want of [
      MAKE_FAILED,
      session.STORAGE_UNAVAILABLE_MESSAGE,
      null,
    ]) {
      add.mockClear()
      act(() => {
        result.current.choose()
      })
      await waitFor(() => {
        expect(result.current.reading).toBe(false)
      })
      if (want === null) {
        expect(add).not.toHaveBeenCalled()
      } else {
        expect(add).toHaveBeenCalledWith({ key: 'start-error', text: want })
      }
    }
    expect(result.current.noPhotos).toBeNull()
  })

  it('a throw says the plain failure and frees the button', async () => {
    picker.pickFolderWithDirectoryPicker.mockRejectedValue(new Error('denied'))
    const { result, add } = hook()

    act(() => {
      result.current.choose()
    })
    await waitFor(() => {
      expect(result.current.reading).toBe(false)
    })
    expect(add).toHaveBeenCalledWith({ key: 'start-error', text: MAKE_FAILED })
  })

  it('a dropped folder is made from its handle', async () => {
    engine.makeBookFromFolder.mockResolvedValue({
      ok: true,
      book: {} as never,
    })
    const { result, add } = hook()

    act(() => {
      result.current.dropped(
        'Trip',
        dropOf(() => Promise.resolve(TRIP)),
      )
    })
    await waitFor(() => {
      expect(result.current.reading).toBe(false)
    })
    expect(engine.makeBookFromFolder).toHaveBeenCalledWith(TRIP, OPENED_HOOK)
    expect(picker.pickFolderWithDirectoryPicker).not.toHaveBeenCalled()
    expect(add).not.toHaveBeenCalled()
  })

  it.each([
    [
      'a file handle',
      dropOf(() => Promise.resolve({ kind: 'file' } as FileSystemHandle)),
    ],
    ['no handle', dropOf(() => Promise.resolve(null))],
    ['a handle that fails', dropOf(() => Promise.reject(new Error('gone')))],
    ['no handle reader', dropOf(null)],
    ['no item', { items: [] } as unknown as DataTransfer],
  ])('a drop of %s is not a folder', async (_name, data) => {
    const { result, add } = hook()

    act(() => {
      result.current.dropped('Trip', data)
    })
    await waitFor(() => {
      expect(result.current.reading).toBe(false)
    })
    expect(engine.makeBookFromFolder).not.toHaveBeenCalled()
    expect(add).toHaveBeenCalledWith({ text: NOT_A_FOLDER })
  })
})
