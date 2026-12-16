import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const dispatchBookOp = vi.fn()
vi.mock('../../../editor/bookStore', () => ({ dispatchBookOp }))

const {
  COVER_TARGET,
  cancelReplace,
  choose,
  getReplace,
  replaceIn,
  subscribeReplace,
  useReplace,
} = await import('./replace')

afterEach(() => {
  cancelReplace()
  vi.clearAllMocks()
})

describe('replace', () => {
  it('the chosen photo replaces the frame’s photo, and the mode ends', () => {
    replaceIn({ spreadId: 's', frameId: 'f' })
    expect(getReplace()).toEqual({ on: { spreadId: 's', frameId: 'f' } })
    choose('a9')
    expect(dispatchBookOp).toHaveBeenCalledExactlyOnceWith({
      type: 'replace',
      spreadId: 's',
      frameId: 'f',
      assetId: 'a9',
    })
    expect(getReplace()).toEqual({ on: null })
  })

  it('on the cover the chosen photo is the cover’s photo, and the mode ends', () => {
    replaceIn(COVER_TARGET)
    expect(getReplace()).toEqual({ on: { cover: true } })
    choose('a9')
    expect(dispatchBookOp).toHaveBeenCalledExactlyOnceWith({
      type: 'setCoverPhoto',
      assetId: 'a9',
    })
    expect(getReplace()).toEqual({ on: null })
  })

  it('a component reads the mode as it changes', () => {
    const { result, unmount } = renderHook(() => useReplace())
    expect(result.current.on).toBeNull()
    act(() => {
      replaceIn({ spreadId: 's', frameId: 'f' })
    })
    expect(result.current.on).toEqual({ spreadId: 's', frameId: 'f' })
    unmount()
  })

  it('with the mode off a choice does nothing', () => {
    choose('a9')
    expect(dispatchBookOp).not.toHaveBeenCalled()
  })

  it('cancel ends the mode without an op, telling listeners once', () => {
    const fn = vi.fn()
    const stop = subscribeReplace(fn)
    cancelReplace()
    expect(fn).not.toHaveBeenCalled()
    replaceIn({ spreadId: 's', frameId: 'f' })
    cancelReplace()
    expect(getReplace().on).toBeNull()
    expect(fn).toHaveBeenCalledTimes(2)
    expect(dispatchBookOp).not.toHaveBeenCalled()
    stop()
    replaceIn({ spreadId: 's', frameId: 'f' })
    expect(fn).toHaveBeenCalledTimes(2)
  })
})
