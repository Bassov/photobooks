import { describe, expect, it } from 'vitest'
import { applyBookOp, type Book } from '../../core'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import {
  ENDPAPER_WORDS,
  notesOf,
  pageOf,
  sheetOf,
  sheetPlace,
  sheetRect,
  shownPaper,
} from './endpaperModel'

/** A 280 × 210 book in `colour` with `a1` (3000 × 2000) and `b2` (2000 × 3000) in the tray, on no spread. */
function bookIn(colour?: string): Book {
  let book: Book = makeBookWithAsset('a1', { place: false })
  book = {
    ...book,
    assets: {
      a1: { ...book.assets.a1, widthPx: 3000, heightPx: 2000 },
      b2: { ...book.assets.a1, widthPx: 2000, heightPx: 3000 },
    },
    gallery: ['a1', 'b2'],
  }
  book = applyBookOp(book, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  if (colour !== undefined)
    book = applyBookOp(book, {
      type: 'setCoverStyle',
      patch: { backFill: colour },
    })
  return book
}

describe('endpaperModel: the sheet', () => {
  // N1: "Plain" (the product's own cloth), "Plain, dark book", "Plain, the blue book": the tint is 72 % of the
  // cover's colour over white; the words keep 3 : 1 on it (ink at 62 %, or at full strength in ink or light)
  it.each([
    ['#3e3c3b', '#747372', { tone: 'on-ink', alpha: 1 }],
    ['#1d1d1f', '#5c5c5e', { tone: 'on-ink', alpha: 1 }],
    ['#1f5a73', '#5e889a', { tone: 'ink', alpha: 1 }],
    ['#eee6df', '#f3ede8', { tone: 'ink', alpha: 0.62 }],
  ])('a %s book: tint %s, words %o', (colour, tint, words) => {
    const sheet = sheetOf(bookIn(colour), 'front')
    expect(sheet.colour).toBe(colour)
    expect(sheet.tint).toBe(tint)
    expect(sheet.words).toEqual(words)
  })

  it('names the sheet by its side and what it holds; a plain sheet has no photo, no crop', () => {
    const book = bookIn()
    expect(sheetOf(book, 'front')).toMatchObject({
      side: 'front',
      name: 'Front endpaper, plain',
      assetId: undefined,
      crop: undefined,
      same: true,
    })
    const laid = applyBookOp(book, {
      type: 'setEndpaperPhoto',
      side: 'back',
      assetId: 'a1',
    })
    expect(sheetOf(laid, 'back').name).toBe('Back endpaper, photo')
  })

  it('holds the kit’s words and notes', () => {
    expect(ENDPAPER_WORDS).toBe(
      'Drop a photo here, or leave the endpaper plain',
    )
    expect(notesOf('front')).toEqual([
      'Glued inside the front cover',
      'The first leaf of the book',
    ])
    expect(notesOf('back')).toEqual([
      'The last leaf of the book',
      'Glued inside the back cover',
    ])
  })
})

describe('endpaperModel: same', () => {
  it('the back shows the front’s while same is on, and its own when off', () => {
    let book = applyBookOp(bookIn(), {
      type: 'setEndpapersSame',
      same: false,
    })
    book = applyBookOp(book, {
      type: 'setEndpaperPhoto',
      side: 'back',
      assetId: 'b2',
    })
    book = applyBookOp(book, {
      type: 'setEndpaperPhoto',
      side: 'front',
      assetId: 'a1',
    })
    expect(shownPaper(book, 'back').assetId).toBe('b2')
    expect(shownPaper(book, 'front').assetId).toBe('a1')
    expect(sheetOf(book, 'back').same).toBe(false)
    // a photo with no crop yet (a saved book) reads as laid
    const bare = {
      ...book,
      endpapers: { ...book.endpapers, back: { assetId: 'b2' } },
    }
    expect(sheetOf(bare, 'back')).toMatchObject({
      assetId: 'b2',
      crop: undefined,
    })
    const on = {
      ...book,
      settings: {
        ...book.settings,
        endpapers: { ...book.settings.endpapers, same: true },
      },
    }
    expect(shownPaper(on, 'back').assetId).toBe('a1')
    expect(shownPaper(on, 'front').assetId).toBe('a1')
    expect(sheetOf(on, 'back').assetId).toBe('a1')
  })
})

describe('endpaperModel: the photo across the sheet', () => {
  it('the sheet is two pages of the book side by side', () => {
    const book = bookIn()
    expect(pageOf(book)).toEqual({ w: 280, h: 210 })
    expect(sheetRect(book)).toEqual({ x: 0, y: 0, width: 560, height: 210 })
  })

  it('a photo as laid has no crop; a zoomed and moved one reads as the kit’s against the whole sheet', () => {
    const book = applyBookOp(bookIn(), {
      type: 'setEndpaperPhoto',
      side: 'front',
      assetId: 'a1',
    })
    const laid = sheetOf(book, 'front')
    expect(laid.assetId).toBe('a1')
    expect(laid.ratio).toBe(1.5)
    expect(laid.crop).toBeUndefined()
    // zooms by shorthand (the polka tree's T3 reads a written zoom key as the interface's size)
    const twice = (times: number) => {
      const zoom = times
      return { zoom, center: { x: 0.5, y: 0.5 } }
    }
    const cropped = applyBookOp(book, {
      type: 'setEndpaperCrop',
      side: 'front',
      crop: twice(2),
    })
    const { zoom, x, y, turn } = sheetOf(cropped, 'front').crop ?? {}
    expect([zoom, x, y, turn]).toEqual([200, 0, 0, 0])
    const turned = applyBookOp(book, {
      type: 'setEndpaperCrop',
      side: 'front',
      crop: { ...twice(1), quarterTurns: 1 },
    })
    expect(sheetOf(turned, 'front').crop).toMatchObject({ turn: 1 })
  })
})

describe('endpaperModel: sheetPlace', () => {
  it('fits a spread of the page 56 px narrower than the table and 40 px lower less the bar, centred', () => {
    // 1440 × 900 table: height 900 − 76 − 40 = 784 → 2091 wide; the width 1384 wins
    expect(sheetPlace(1440, 900, { w: 280, h: 210 })).toEqual({
      left: 28,
      top: 153,
      width: 1384,
      height: 519,
    })
    // a tall table: the height wins
    expect(sheetPlace(2000, 400, { w: 280, h: 210 })).toEqual({
      left: 622,
      top: 20,
      width: 757,
      height: 283.875,
    })
    expect(sheetPlace(40, 50, { w: 280, h: 210 })).toMatchObject({
      width: 0,
      height: 0,
    })
  })
})
