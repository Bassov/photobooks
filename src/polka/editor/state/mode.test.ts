import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'
import {
  getEditorTool,
  resetEditorToolForTests,
} from '../../../editor/editorToolStore'
import { getMode, resetMode, setMode, subscribeMode, useMode } from './mode'
import { getView, open, pickFrame, resetView } from './view'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      assets: { a: {} },
      gallery: ['a'],
      spreads: [
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({
              id: 'photo',
              assetId: 'a',
              rect: { x: 0, y: 0, width: 280, height: 210 },
            }),
            makeFrame({
              id: 'photo2',
              assetId: 'a',
              rect: { x: 0, y: 0, width: 100, height: 100 },
            }),
            makeFrame({
              id: 'empty',
              rect: { x: 300, y: 0, width: 200, height: 210 },
            }),
          ],
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  resetMode()
  resetView()
  resetBookStore()
})

describe('mode', () => {
  it('starts in Arrange and tells its listeners of a switch, not of the same mode again', () => {
    expect(getMode()).toBe('arrange')
    const heard = vi.fn()
    const off = subscribeMode(heard)
    setMode('arrange')
    expect(heard).not.toHaveBeenCalled()
    setMode('design')
    expect(getMode()).toBe('design')
    expect(heard).toHaveBeenCalledTimes(1)
    off()
    setMode('arrange')
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('keeps the spread and its picked photo both ways', () => {
    open('s1')
    pickFrame('photo')
    setMode('design')
    expect(getView()).toMatchObject({
      view: 'spread',
      spreadId: 's1',
      pickedFrame: 'photo',
    })
    setMode('arrange')
    expect(getView()).toMatchObject({
      view: 'spread',
      spreadId: 's1',
      pickedFrame: 'photo',
    })
  })

  it('back to Arrange lets go of a frame that holds no photo', () => {
    open('s1')
    setMode('design')
    pickFrame('empty')
    setMode('arrange')
    expect(getView()).toMatchObject({ spreadId: 's1', pickedFrame: null })
  })

  it('back to Arrange lets go on a spread the book no longer has', () => {
    open('gone')
    pickFrame('photo')
    setMode('design')
    setMode('arrange')
    expect(getView().pickedFrame).toBeNull()
  })

  it('to Design keeps any picked frame; only back to Arrange narrows', () => {
    open('s1')
    pickFrame('empty')
    setMode('design')
    expect(getView().pickedFrame).toBe('empty')
  })

  it("Design's keys live while it is on", () => {
    const key = (k: string) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: k }))
    }
    key('f')
    expect(getEditorTool()).toBe('select')
    setMode('design')
    key('f')
    expect(getEditorTool()).toBe('frame')
    setMode('arrange')
    key('t')
    expect(getEditorTool()).toBe('frame')
    resetEditorToolForTests()
  })

  it("Design's first show in a session sets Grid, Guides, Snap on and Rulers off; a later show keeps them", async () => {
    vi.resetModules()
    const fresh = await import('./mode')
    const views = await import('../design/designView')
    views.setViews(new Set(['rulers']))
    fresh.setMode('design')
    expect(views.viewsKey()).toBe('grid guides snap')
    views.setViews(new Set(['rulers']))
    fresh.setMode('arrange')
    fresh.setMode('design')
    expect(views.viewsKey()).toBe('rulers')
    fresh.resetMode()
  })

  it('keeps the whole book the whole book', () => {
    setMode('design')
    expect(getView()).toMatchObject({ view: 'book', spreadId: null })
    setMode('arrange')
    expect(getView().view).toBe('book')
  })

  it('useMode follows the store; resetMode is Arrange', () => {
    const { result } = renderHook(() => useMode())
    expect(result.current).toBe('arrange')
    act(() => {
      setMode('design')
    })
    expect(result.current).toBe('design')
    act(() => {
      resetMode()
    })
    expect(result.current).toBe('arrange')
  })
})
