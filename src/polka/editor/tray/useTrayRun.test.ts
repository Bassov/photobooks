import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetBookStore } from '../../../editor/bookStore'
import {
  appendImportErrors,
  getImportErrors,
  resetImportErrorsStoreForTests,
} from '../../../editor/importErrorsStore'
import {
  resetImportProgressForTests,
  setImportProgress,
} from '../../../editor/importProgressStore'
import {
  createImportFileError,
  type ImportFileError,
} from '../../../photo/assetPool'
import {
  beginMaking,
  clearMaking,
  reportMakingRead,
} from '../../../editor/session/makingStore'
import { setShow } from '../making/makingModel'
import { CALM_MS, resetCalmForTests } from '../state/useCalm'
import {
  resetFolderRescanForTests,
  setFolderRescanProgressForTests,
} from '../../../editor/photoRootSession'
import {
  droppedErrors,
  leftOutOf,
  trayCheckOf,
  trayRunOf,
  useTrayRun,
} from './useTrayRun'
import { leftOutHelp, readCount, type TrayPhoto } from '../../kitFrame'

const error = (name: string, reason: ImportFileError['reason']) =>
  createImportFileError({ name, message: 'x', reason })

afterEach(() => {
  resetImportErrorsStoreForTests()
  resetImportProgressForTests()
  resetFolderRescanForTests()
})

describe('trayRunOf', () => {
  it('reads a running import as Reading photos', () => {
    expect(
      trayRunOf({ total: 12, completed: 5, errors: [], running: true }),
    ).toEqual({ kind: 'read', done: 5, all: 12, step: 0 })
    expect(
      trayRunOf({ total: 3, completed: 9, errors: [], running: true }),
    ).toEqual({ kind: 'read', done: 3, all: 3, step: 0 })
  })

  it('has no run at rest or with nothing to read', () => {
    expect(trayRunOf(null)).toBeNull()
    expect(
      trayRunOf({ total: 12, completed: 12, errors: [], running: false }),
    ).toBeNull()
    expect(
      trayRunOf({ total: 0, completed: 0, errors: [], running: true }),
    ).toBeNull()
  })
})

describe('trayCheckOf', () => {
  it('reads a running folder check as Checking photos, either phase', () => {
    expect(
      trayCheckOf({ total: 8, completed: 2, running: true, phase: 'priority' }),
    ).toEqual({ kind: 'check', done: 2, all: 8, step: 0 })
    expect(
      trayCheckOf({ total: 3, completed: 9, running: true, phase: 'lazy' }),
    ).toEqual({ kind: 'check', done: 3, all: 3, step: 0 })
  })

  it('reads a check that reads on a cut-short read as that read: Reading photos', () => {
    expect(
      trayCheckOf({
        total: 8,
        completed: 2,
        running: true,
        phase: 'priority',
        read: true,
      }),
    ).toEqual({ kind: 'read', done: 2, all: 8, step: 0 })
  })

  it('has no run at rest or with nothing to check', () => {
    expect(trayCheckOf(null)).toBeNull()
    expect(
      trayCheckOf({ total: 8, completed: 8, running: false, phase: 'lazy' }),
    ).toBeNull()
    expect(
      trayCheckOf({ total: 0, completed: 0, running: true, phase: 'priority' }),
    ).toBeNull()
  })
})

describe('leftOutOf', () => {
  it('puts the three reasons in the kit words', () => {
    expect(
      leftOutOf([
        error('scan.tiff', 'unsupported-type'),
        error('phone.heic', 'heic'),
        error('broken.jpg', 'decode-failed'),
      ]),
      // strict: a file with no tile names none (no `photo` key)
    ).toStrictEqual([
      { file: 'scan.tiff', reason: 'format' },
      { file: 'phone.heic', reason: 'heic' },
      { file: 'broken.jpg', reason: 'unread' },
    ])
  })

  it('names the tile a file keeps', () => {
    expect(
      leftOutOf([
        createImportFileError({
          name: 'phone.heic',
          message: 'x',
          reason: 'heic',
          assetId: 'h',
        }),
      ]),
    ).toEqual([{ file: 'phone.heic', reason: 'heic', photo: 'h' }])
  })
})

describe("the list's count: the photos that were read", () => {
  const photo = (id: string): TrayPhoto => ({
    id,
    file: `${id}.jpg`,
    ratio: 1.5,
    placed: false,
    lowRes: false,
    taken: 0,
    alt: id,
    src: '',
  })
  const good = Array.from({ length: 16 }, (_, i) => photo(`g${String(i)}`))
  const failed = (
    name: string,
    reason: ImportFileError['reason'],
    assetId?: string,
  ) =>
    createImportFileError({
      name,
      message: 'x',
      reason,
      ...(assetId === undefined ? {} : { assetId }),
    })
  const help = (
    photos: readonly TrayPhoto[],
    errors: readonly ImportFileError[],
  ) => {
    const files = leftOutOf(errors)
    return leftOutHelp(files, readCount(photos, files))
  }

  it('the first making: a corrupt file placed while the making runs keeps its tile, not its count', () => {
    // 16 good photos, two TIFFs, a corrupt WebP (`polka-import-errors.spec.ts:93`)
    const errors = [
      failed('a.tiff', 'unsupported-type'),
      failed('b.tiff', 'unsupported-type'),
      failed('bad.webp', 'decode-failed', 'w'),
    ]
    expect(help([...good, photo('w')], errors)).toBe(
      'The other 16 are in the tray.',
    )
  })

  it('a change of folder: a HEIC placeholder tile is not a photo read', () => {
    const errors = [
      failed('scan.tiff', 'unsupported-type'),
      failed('phone.heic', 'heic', 'h'),
      failed('broken.jpg', 'decode-failed', 'b'),
    ]
    // the broken JPEG, unplaced, lost its tile; the HEIC keeps its placeholder
    expect(help([...good.slice(0, 9), photo('h')], errors)).toBe(
      'The other 9 are in the tray. Saved as JPEG, the HEIC photos come in with Check for new photos.',
    )
  })

  it('access given back and a check for new photos: a placed known failure keeps its tile, not its count', () => {
    // the folder check lists a failure the manifest remembers, with the photo it still is in the book
    const errors = [failed('broken.jpg', 'decode-failed', 'p')]
    expect(help([...good.slice(0, 4), photo('p')], errors)).toBe(
      'The other 4 are in the tray.',
    )
    // a file with no tile is simply not in the strip
    expect(help(good.slice(0, 4), [failed('x.psd', 'unsupported-type')])).toBe(
      'The other 4 are in the tray.',
    )
  })
})

describe('droppedErrors', () => {
  it('names the errors the list no longer holds, one per kept name', () => {
    const errors = [
      error('a.jpg', 'decode-failed'),
      error('a.jpg', 'decode-failed'),
      error('b.tiff', 'unsupported-type'),
    ]
    expect(
      droppedErrors(errors, [{ file: 'a.jpg', reason: 'unread' }]).map(
        (e) => e.id,
      ),
    ).toEqual([errors[1]?.id, errors[2]?.id])
  })
})

describe('useTrayRun', () => {
  it('follows the stores and takes files off', () => {
    const { result } = renderHook(() => useTrayRun())
    expect(result.current.run).toBeNull()
    expect(result.current.leftOut).toEqual([])
    act(() => {
      setImportProgress({ total: 4, completed: 1, errors: [], running: true })
      appendImportErrors([
        error('scan.tiff', 'unsupported-type'),
        error('broken.jpg', 'decode-failed'),
      ])
    })
    expect(result.current.run).toEqual({
      kind: 'read',
      done: 1,
      all: 4,
      step: 0,
    })
    expect(result.current.leftOut).toHaveLength(2)
    act(() => {
      result.current.onLeftOut([{ file: 'broken.jpg', reason: 'unread' }])
    })
    expect(getImportErrors().map((e) => e.name)).toEqual(['broken.jpg'])
    act(() => {
      result.current.onLeftOut([])
    })
    expect(getImportErrors()).toEqual([])
    expect(result.current.leftOut).toEqual([])
  })

  it("with no import running, reads the making's reading row (the sample, M313)", () => {
    const { result } = renderHook(() => useTrayRun())
    act(() => {
      beginMaking(91)
      reportMakingRead(23, 91)
      setShow({
        phase: 'read',
        since: 0,
        still: 0,
        total: 91,
        reduced: false,
        flyT: 0,
        flyAt: 0,
        flight: null,
        photos: null,
      })
    })
    expect(result.current.run).toEqual({
      kind: 'read',
      done: 23,
      all: 91,
      step: 0,
    })
    // a folder's import counts its own
    act(() => {
      setImportProgress({ total: 4, completed: 1, errors: [], running: true })
    })
    expect(result.current.run).toMatchObject({ done: 1, all: 4 })
    act(() => {
      setShow(null)
      clearMaking()
    })
  })

  it('with nothing read, follows the folder check; a read comes first', () => {
    vi.useFakeTimers()
    resetCalmForTests()
    const { result } = renderHook(() => useTrayRun())
    act(() => {
      setFolderRescanProgressForTests({
        total: 8,
        completed: 2,
        running: true,
        phase: 'priority',
      })
    })
    expect(result.current.run).toEqual({
      kind: 'check',
      done: 2,
      all: 8,
      step: 0,
    })
    act(() => {
      setImportProgress({ total: 4, completed: 1, errors: [], running: true })
    })
    expect(result.current.run).toMatchObject({ kind: 'read', all: 4 })
    act(() => {
      setImportProgress(null)
      setFolderRescanProgressForTests(null)
    })
    expect(result.current.run).toBeNull()
    vi.useRealTimers()
  })
})

describe('useTrayRun while a read counts (tray-host-renders-per-batch)', () => {
  const read = (completed: number, total = 100) => ({
    total,
    completed,
    errors: [],
    running: true,
  })
  const check = (completed: number, total = 100) => ({
    total,
    completed,
    running: true,
    phase: 'lazy' as const,
  })
  /** The hook and the number of its renders. */
  function watch() {
    const renders = { n: 0 }
    const hook = renderHook(() => {
      renders.n += 1
      return useTrayRun()
    })
    return { ...hook, renders }
  }

  beforeEach(() => {
    vi.useFakeTimers()
    resetCalmForTests()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    resetBookStore()
  })

  it('tells the counts of one beat once, as the beat comes', () => {
    const { result, renders } = watch()
    act(() => {
      setImportProgress(read(1))
    })
    expect(result.current.run).toMatchObject({ done: 1, all: 100 })
    const before = renders.n
    for (let n = 2; n <= 9; n += 1) {
      act(() => {
        setImportProgress(read(n))
      })
    }
    expect(renders.n).toBe(before)
    act(() => {
      vi.advanceTimersByTime(CALM_MS)
    })
    expect(renders.n).toBe(before + 1)
    expect(result.current.run).toMatchObject({ done: 9, all: 100 })
    // a count after the beat waits for the next one
    act(() => {
      setImportProgress(read(10))
      vi.advanceTimersByTime(16)
    })
    expect(result.current.run).toMatchObject({ done: 9 })
    act(() => {
      vi.advanceTimersByTime(CALM_MS)
    })
    expect(result.current.run).toMatchObject({ done: 10 })
    expect(renders.n).toBe(before + 2)
  })

  it("a count waiting goes with the book's publish at the beat; a publish with none waiting draws nothing", () => {
    const { result, renders } = watch()
    act(() => {
      setFolderRescanProgressForTests(check(1))
    })
    act(() => {
      setFolderRescanProgressForTests(check(2))
    })
    expect(result.current.run).toMatchObject({ kind: 'check', done: 1 })
    const before = renders.n
    act(() => {
      resetBookStore()
    })
    // the publish ends the frame's wait; the count is drawn at the beat
    expect(result.current.run).toMatchObject({ kind: 'check', done: 1 })
    act(() => {
      vi.advanceTimersByTime(CALM_MS)
    })
    expect(result.current.run).toMatchObject({ kind: 'check', done: 2 })
    expect(renders.n).toBe(before + 1)
    expect(vi.getTimerCount()).toBe(0)
    // told: the frame's end and the next publish draw nothing more
    act(() => {
      vi.advanceTimersByTime(16)
      resetBookStore()
    })
    expect(renders.n).toBe(before + 1)
  })

  it('a total that rises as the walk finds more goes at the beat, as a count does', () => {
    const { result, renders } = watch()
    act(() => {
      setImportProgress(read(3))
    })
    const before = renders.n
    act(() => {
      setImportProgress(read(3, 120))
    })
    act(() => {
      setImportProgress(read(4, 180))
    })
    expect(result.current.run).toMatchObject({ done: 3, all: 100 })
    expect(renders.n).toBe(before)
    act(() => {
      vi.advanceTimersByTime(CALM_MS)
    })
    expect(result.current.run).toMatchObject({ done: 4, all: 180 })
    expect(renders.n).toBe(before + 1)
  })

  it('a run that starts over (its total or its count falls), another kind of run or an end is told at once', () => {
    const { result } = watch()
    act(() => {
      setFolderRescanProgressForTests(check(3))
    })
    act(() => {
      setFolderRescanProgressForTests(check(3, 60))
    })
    expect(result.current.run).toMatchObject({ kind: 'check', all: 60 })
    act(() => {
      setFolderRescanProgressForTests(check(1, 60))
      // a count reaches the hook within a frame (`perFrameTicks`); a fall is drawn then, not at the beat
      vi.advanceTimersByTime(16)
    })
    expect(result.current.run).toMatchObject({ kind: 'check', done: 1 })
    act(() => {
      setFolderRescanProgressForTests(check(3, 120))
    })
    act(() => {
      setFolderRescanProgressForTests({ ...check(4, 120), read: true })
    })
    expect(result.current.run).toMatchObject({ kind: 'read', done: 4 })
    act(() => {
      setFolderRescanProgressForTests(null)
    })
    expect(result.current.run).toBeNull()
  })

  it('leaves no frame waiting once the tray is gone', () => {
    const { result, unmount } = watch()
    act(() => {
      setImportProgress(read(1))
    })
    act(() => {
      setImportProgress(read(2))
    })
    expect(result.current.run).toMatchObject({ done: 1 })
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
