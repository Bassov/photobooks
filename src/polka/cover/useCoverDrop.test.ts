import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book } from '../../core'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import { end, getCarry, over, start } from '../editor/state/carry'
import { dropAt, FRONT, useCoverDrop } from './useCoverDrop'

function seed(design?: 'type'): void {
  let book: Book = makeBookWithAsset('a1')
  book = applyBookOp(book, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  if (design)
    book = applyBookOp(book, { type: 'setCoverStyle', patch: { design } })
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

let set: HTMLElement
let under: Element | null
beforeEach(() => {
  seed()
  set = document.body.appendChild(document.createElement('div'))
  set.innerHTML =
    '<div class="pk-coverset-face" data-face="front"><i></i></div><div class="pk-coverset-face" data-face="back"></div>'
  under = null
  // happy-dom has no hit test: the test says what lies under the pointer
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: vi.fn(() => under),
  })
})
afterEach(() => {
  cleanup()
  end()
  set.remove()
  Reflect.deleteProperty(document, 'elementFromPoint')
  resetBookStore()
})

const front = () => set.querySelector<HTMLElement>(FRONT)
const inside = () => set.querySelector('i')
const back = () => set.querySelector('[data-face="back"]')
const pointer = (type: 'pointermove' | 'pointerup') => {
  act(() => {
    window.dispatchEvent(new PointerEvent(type, { clientX: 5, clientY: 5 }))
  })
}
const coverPhoto = () => getBookStoreSnapshot().book.cover.front.assetId

describe('dropAt', () => {
  it('is the carried tray photos over the front only', () => {
    under = inside()
    expect(dropAt(5, 5)).toBeNull()
    start({ kind: 'spread', spreadId: 's1' })
    expect(dropAt(5, 5)).toBeNull()
    start({ kind: 'photos', assetIds: ['a1'] })
    expect(dropAt(5, 5)).toEqual(['a1'])
    under = back()
    expect(dropAt(5, 5)).toBeNull()
    under = null
    expect(dropAt(5, 5)).toBeNull()
  })

  it('a front saved as Type only takes no photo', () => {
    seed('type')
    start({ kind: 'photos', assetIds: ['a1'] })
    under = inside()
    expect(dropAt(5, 5)).toBeNull()
  })
})

describe('useCoverDrop', () => {
  it('lights the front under a carried photo and puts it out off it', () => {
    renderHook(() => {
      useCoverDrop()
    })
    start({ kind: 'photos', assetIds: ['a1'] })
    under = inside()
    pointer('pointermove')
    expect(front()?.hasAttribute('data-target')).toBe(true)
    under = back()
    pointer('pointermove')
    expect(front()?.hasAttribute('data-target')).toBe(false)
    under = inside()
    pointer('pointermove')
    // the carry's other changes (the layer's `over`) keep it lit
    act(() => {
      over(null)
    })
    expect(front()?.hasAttribute('data-target')).toBe(true)
    act(() => {
      end()
    })
    expect(front()?.hasAttribute('data-target')).toBe(false)
  })

  it('a release on the front makes the first carried photo the cover’s, one step, and ends the carry', () => {
    renderHook(() => {
      useCoverDrop()
    })
    start({ kind: 'photos', assetIds: ['a1', 'a2'] })
    under = inside()
    pointer('pointermove')
    pointer('pointerup')
    expect(coverPhoto()).toBe('a1')
    expect(getCarry().what).toBeNull()
    expect(front()?.hasAttribute('data-target')).toBe(false)
    act(() => {
      undoBook()
    })
    expect(coverPhoto()).toBeUndefined()
  })

  it('a release elsewhere leaves the carry to the layer', () => {
    const { unmount } = renderHook(() => {
      useCoverDrop()
    })
    start({ kind: 'photos', assetIds: ['a1'] })
    under = back()
    pointer('pointerup')
    expect(coverPhoto()).toBeUndefined()
    expect(getCarry().what).not.toBeNull()
    // leaving the screen puts the light out and stops reading the pointer
    under = inside()
    pointer('pointermove')
    unmount()
    expect(front()?.hasAttribute('data-target')).toBe(false)
    pointer('pointerup')
    expect(coverPhoto()).toBeUndefined()
  })

  it('an empty carry is ended without an op', () => {
    renderHook(() => {
      useCoverDrop()
    })
    start({ kind: 'photos', assetIds: [] })
    under = inside()
    pointer('pointerup')
    expect(coverPhoto()).toBeUndefined()
    expect(getCarry().what).toBeNull()
  })
})
