import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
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
import { droppedErrors, leftOutOf, trayRunOf, useTrayRun } from './useTrayRun'

const error = (name: string, reason: ImportFileError['reason']) =>
  createImportFileError({ name, message: 'x', reason })

afterEach(() => {
  resetImportErrorsStoreForTests()
  resetImportProgressForTests()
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

describe('leftOutOf', () => {
  it('puts the three reasons in the kit words', () => {
    expect(
      leftOutOf([
        error('scan.tiff', 'unsupported-type'),
        error('phone.heic', 'heic'),
        error('broken.jpg', 'decode-failed'),
      ]),
    ).toEqual([
      { file: 'scan.tiff', reason: 'format' },
      { file: 'phone.heic', reason: 'heic' },
      { file: 'broken.jpg', reason: 'unread' },
    ])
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
})
