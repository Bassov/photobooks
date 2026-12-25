import { describe, expect, it, vi } from 'vitest'
import {
  columnCount,
  createPlaceStore,
  drawsAt,
  gapPx,
  shapeOf,
} from './paperPlace'

describe('createPlaceStore', () => {
  it('starts unmeasured: no width, no cells', () => {
    expect(createPlaceStore().get()).toEqual({ width: 0, start: 0, end: 0 })
  })

  it('tells its listeners of a new place, and of no place with the same values', () => {
    const store = createPlaceStore()
    const heard = vi.fn()
    store.subscribe(heard)
    const first = { width: 200, start: 2, end: 6 }
    store.set(first)
    expect(heard).toHaveBeenCalledTimes(1)
    expect(store.get()).toBe(first)
    store.set({ width: 200, start: 2, end: 6 })
    expect(heard).toHaveBeenCalledTimes(1)
    expect(store.get()).toBe(first)
  })

  it.each([
    ['width', { width: 210, start: 2, end: 6 }],
    ['start', { width: 200, start: 3, end: 6 }],
    ['end', { width: 200, start: 2, end: 7 }],
  ])('a change of the %s alone is a new place', (_, next) => {
    const store = createPlaceStore()
    store.set({ width: 200, start: 2, end: 6 })
    const heard = vi.fn()
    store.subscribe(heard)
    store.set(next)
    expect(heard).toHaveBeenCalledTimes(1)
    expect(store.get()).toBe(next)
  })

  it('stops telling a listener once it unsubscribes', () => {
    const store = createPlaceStore()
    const heard = vi.fn()
    const stop = store.subscribe(heard)
    stop()
    store.set({ width: 1, start: 0, end: 1 })
    expect(heard).not.toHaveBeenCalled()
  })
})

describe('drawsAt', () => {
  const place = { width: 200, start: 2, end: 4 }

  it('draws the cells of the window, not those before or after it', () => {
    expect([1, 2, 3, 4].map((at) => drawsAt(place, at))).toEqual([
      false,
      true,
      true,
      false,
    ])
  })

  it('draws nothing before a width is measured', () => {
    expect(drawsAt({ ...place, width: 0 }, 2)).toBe(false)
    expect(drawsAt({ ...place, width: 0.5 }, 2)).toBe(true)
  })
})

describe('columnCount', () => {
  it('counts the tracks, not the spaces between them', () => {
    expect(columnCount('266px 266px')).toBe(2)
    expect(columnCount('266px  266px 266px')).toBe(3)
  })

  it('is one with no tracks', () => {
    expect(columnCount('')).toBe(1)
    expect(columnCount('none')).toBe(1)
  })
})

describe('gapPx', () => {
  it('reads px, and normal as 0', () => {
    expect(gapPx('24px')).toBe(24)
    expect(gapPx('normal')).toBe(0)
  })
})

describe('shapeOf', () => {
  it("gives the kit's cell the book's trim: a spread twice a page wide, both at the page's height", () => {
    expect(shapeOf({ widthMm: 148, heightMm: 210 })).toEqual({
      '--pk-pair-aspect': '296 / 210',
      '--pk-page-aspect': '148 / 210',
    })
    expect(shapeOf({ widthMm: 280, heightMm: 210 })).toEqual({
      '--pk-pair-aspect': '560 / 210',
      '--pk-page-aspect': '280 / 210',
    })
  })
})
