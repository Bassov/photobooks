import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeSpread } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'
import {
  back,
  focusOf,
  getLeftAt,
  getView,
  open,
  openCover,
  openEndpaper,
  pickFrame,
  resetView,
  subscribeView,
} from './view'

afterEach(() => {
  resetView()
})

const BOOK = { view: 'book', spreadId: null, endpaper: null, pickedFrame: null }

describe('view', () => {
  it('starts on the whole book', () => {
    expect(getView()).toEqual(BOOK)
  })

  it('opens a spread, picks a frame, and goes back to the book', () => {
    open('s2')
    expect(getView()).toEqual({ ...BOOK, view: 'spread', spreadId: 's2' })
    pickFrame('f1')
    expect(getView().pickedFrame).toBe('f1')
    pickFrame(null)
    expect(getView().pickedFrame).toBeNull()
    back()
    expect(getView()).toEqual(BOOK)
  })

  it('opens the cover and an endpaper', () => {
    openCover()
    expect(getView()).toEqual({ ...BOOK, view: 'cover' })
    openEndpaper('back')
    expect(getView()).toEqual({ ...BOOK, view: 'endpaper', endpaper: 'back' })
    back()
    expect(getView().view).toBe('book')
  })

  it('tells its listeners of changes only', () => {
    const fn = vi.fn()
    const stop = subscribeView(fn)
    back()
    pickFrame('f1')
    resetView()
    expect(fn).not.toHaveBeenCalled()
    open('s1')
    pickFrame('f1')
    pickFrame('f1')
    expect(fn).toHaveBeenCalledTimes(2)
    stop()
    back()
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('reset goes back to the whole book from any view, telling listeners once', () => {
    const fn = vi.fn()
    const stop = subscribeView(fn)
    openEndpaper('front')
    fn.mockClear()
    resetView()
    expect(getView()).toEqual(BOOK)
    expect(fn).toHaveBeenCalledOnce()
    stop()
  })

  it('back keeps the cell last looked at for the next whole book; reset forgets it', () => {
    expect(getLeftAt()).toBeNull()
    open('s1')
    open('s3')
    back()
    expect(getLeftAt()).toEqual({ kind: 'spread', spreadId: 's3', index: 0 })
    openCover()
    back()
    expect(getLeftAt()).toEqual({ kind: 'cover' })
    openEndpaper('back')
    back()
    expect(getLeftAt()).toEqual({ kind: 'endpaper', side: 'back' })
    // back on the whole book itself changes nothing
    back()
    expect(getLeftAt()).toEqual({ kind: 'endpaper', side: 'back' })
    resetView()
    expect(getLeftAt()).toBeNull()
  })

  it('back from a spread: where it stands now; gone (Undo), where it stood as it was opened', () => {
    const seed = (ids: string[]) => {
      resetBookStore({
        book: makeBook({ spreads: ids.map((id) => makeSpread({ id })) }),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    }
    seed(['a', 'b', 'c'])
    open('c')
    // moved to the front while open
    seed(['c', 'a', 'b'])
    back()
    expect(getLeftAt()).toEqual({ kind: 'spread', spreadId: 'c', index: 0 })
    open('b')
    seed(['c', 'a'])
    back()
    expect(getLeftAt()).toEqual({ kind: 'spread', spreadId: 'b', index: 2 })
    resetBookStore()
  })

  it('focusOf: the spread by id, else the one in its place; the cover and endpapers by name', () => {
    const ids = ['a', 'b', 'c']
    expect(focusOf(null, ids)).toBeUndefined()
    expect(focusOf({ kind: 'cover' }, ids)).toBe('cover')
    expect(focusOf({ kind: 'endpaper', side: 'front' }, ids)).toBe('front')
    expect(focusOf({ kind: 'spread', spreadId: 'c', index: 0 }, ids)).toBe(2)
    expect(focusOf({ kind: 'spread', spreadId: 'a', index: 2 }, ids)).toBe(0)
    expect(focusOf({ kind: 'spread', spreadId: 'x', index: 1 }, ids)).toBe(1)
    expect(focusOf({ kind: 'spread', spreadId: 'x', index: 3 }, ids)).toBe(2)
    expect(
      focusOf({ kind: 'spread', spreadId: 'x', index: 0 }, []),
    ).toBeUndefined()
  })

  it('a new spread drops the picked frame', () => {
    open('s1')
    pickFrame('f1')
    open('s2')
    expect(getView().pickedFrame).toBeNull()
  })
})
