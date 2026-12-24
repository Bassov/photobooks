import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../editor/bookStore'
import {
  getEditorStatus,
  setEditorStatus,
} from '../../../../editor/editorStatus'
import { clearToasts, editorToasts } from '../../state/toasts'
import { getView, resetView } from '../../state/view'
import { frameTestApi, installFrameTestApi } from './frameTestApi'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      spreads: [makeSpread({ id: 's1' }), makeSpread({ id: 's2' })],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  resetView()
  resetBookStore()
  clearToasts()
  setEditorStatus('')
})

describe('frameTestApi', () => {
  it('is the window’s seam once installed, and gone once taken off', () => {
    delete window.__polkaFrame
    const uninstall = installFrameTestApi()
    expect(window.__polkaFrame).toBe(frameTestApi)
    uninstall()
    expect(window.__polkaFrame).toBeUndefined()
  })

  it('taking it off leaves a seam that is not its own', () => {
    const uninstall = installFrameTestApi()
    const other = { ...frameTestApi }
    window.__polkaFrame = other
    uninstall()
    expect(window.__polkaFrame).toBe(other)
    delete window.__polkaFrame
  })

  it('opens the book’s spread by index, the first by default', () => {
    frameTestApi.open(1)
    expect(getView()).toMatchObject({ view: 'spread', spreadId: 's2' })
    frameTestApi.open()
    expect(getView().spreadId).toBe('s1')
    expect(() => {
      frameTestApi.open(5)
    }).toThrow('no spread 5')
  })

  it('says a status sentence and a toast', () => {
    frameTestApi.status('Copied frame')
    expect(getEditorStatus()).toBe('Copied frame')
    frameTestApi.toast('k', 'Kept')
    expect(editorToasts.visible.map((t) => [t.key, t.text])).toEqual([
      ['k', 'Kept'],
    ])
  })
})
