import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  back,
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

  it('a new spread drops the picked frame', () => {
    open('s1')
    pickFrame('f1')
    open('s2')
    expect(getView().pickedFrame).toBeNull()
  })
})
