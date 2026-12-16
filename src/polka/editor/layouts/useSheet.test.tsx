import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { effectiveGrid, type Book, type Frame } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import {
  addSavedTemplate,
  getSavedTemplates,
  resetSavedTemplatesForTests,
} from '../../../editor/savedTemplates'
import { clearToasts, editorToasts } from '../state/toasts'
import { LEFT_KEY } from './useLayoutsBar'
import {
  closeSheet,
  resetSheetForTests,
  toggleSheet,
  useSheet,
  useSheetOpen,
} from './useSheet'

const PAGE_TEN = [
  'full-bleed',
  'one-per-page',
  'panorama',
  'framed-single',
  'offset-pair',
  'two-portraits',
  'hero-two',
  'three-across',
  'landscape-two-portraits',
  'hero-grid',
]

const photo = (id: string, assetId: string, x: number): Frame =>
  makeFrame({ id, assetId, rect: { x, y: 20, width: 100, height: 80 } })

/** Page 1 with no frame, a pair with two photos and a caption, the last page with one photo. */
function bookOf(pair: { templateId?: string } = {}, pageColor?: string): Book {
  return makeBook({
    settings: {
      trim: { widthMm: 280, heightMm: 210 },
      ...(pageColor !== undefined && { pageColor }),
    },
    assets: {
      a: { widthPx: 300, heightPx: 200 },
      b: { widthPx: 300, heightPx: 200 },
      c: { widthPx: 300, heightPx: 200 },
    },
    gallery: ['a', 'b', 'c'],
    spreads: [
      makeSpread({ id: 's0', templateId: 'one-per-page', frames: [] }),
      makeSpread({
        id: 's1',
        ...pair,
        frames: [
          photo('f1', 'a', 20),
          photo('f2', 'b', 300),
          makeFrame({
            id: 't',
            kind: 'text',
            rect: { x: 0, y: 0, width: 50, height: 10 },
          }),
        ],
      }),
      makeSpread({
        id: 's2',
        templateId: 'one-per-page',
        frames: [photo('f3', 'c', 20)],
      }),
    ],
  })
}

const load = (book: Book) => {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const spreadOf = (id: string) =>
  getBookStoreSnapshot().book.spreads.find((s) => s.id === id)

/** The hook's sheet, which must be there. */
function sheetOf(spreadId: string) {
  const hook = renderHook(() => useSheet(spreadId))
  const now = () => {
    const sheet = hook.result.current
    if (sheet === null) throw new Error(`no sheet for ${spreadId}`)
    return sheet
  }
  return now
}

const ids = (tiles: readonly { id: string }[]) => tiles.map((t) => t.id)

beforeEach(() => {
  load(bookOf())
})

afterEach(() => {
  cleanup()
  resetSheetForTests()
  resetSavedTemplatesForTests()
  clearToasts()
  resetBookStore()
})

describe('useSheet: the tiles', () => {
  it('a single page: the ten layouts by photo count, in the page’s shape, the page’s layout pressed', () => {
    const sheet = sheetOf('s2')
    expect(sheet().page).toBe(true)
    expect(ids(sheet().tiles)).toEqual(PAGE_TEN)
    expect(sheet().counts).toEqual({ all: 10, mine: 0 })
    expect(sheet().tiles[8]?.name).toBe('Landscape + two portraits')
    // fractions of the page: a full bleed fills it
    expect(sheet().tiles[0]?.frames).toEqual([{ x: 0, y: 0, w: 1, h: 1 }])
    expect(sheet().pressed).toBe('one-per-page')
    expect(sheet().saveOff).toBe(false)
    expect(sheet().custom).toBeNull()
  })

  it('a pair: the engine’s merged list, by photo count upward; a merged layout presses its stand-in', () => {
    // an upright book: there Two portraits is One per page within its margins
    const upright = bookOf({ templateId: 'two-portraits' })
    load({
      ...upright,
      settings: { ...upright.settings, trim: { widthMm: 148, heightMm: 210 } },
    })
    const sheet = sheetOf('s1')
    expect(sheet().page).toBe(false)
    const counts = sheet().tiles.map((t) => t.frames.length)
    expect(counts).toEqual([...counts].sort((a, b) => a - b))
    expect(ids(sheet().tiles)).not.toContain('two-portraits')
    expect(sheet().tiles[0]?.id).toBe('full-bleed')
    expect(sheet().counts.all).toBe(sheet().tiles.length)
    expect(sheet().pressed).toBe('one-per-page')
  })

  it('the chips narrow the tiles by photos, `4+` four or more; the counts stay', () => {
    const sheet = sheetOf('s2')
    expect(sheet().photos).toBeNull()
    act(() => {
      sheet().setChip('2')
    })
    expect(sheet().chip).toBe('2')
    expect(sheet().photos).toBe(2)
    expect(ids(sheet().tiles)).toEqual(['offset-pair', 'two-portraits'])
    act(() => {
      sheet().setChip('4+')
    })
    expect(sheet().photos).toBe(4)
    expect(ids(sheet().tiles)).toEqual(['hero-grid'])
    expect(sheet().counts).toEqual({ all: 10, mine: 0 })
    act(() => {
      sheet().setChip('1')
    })
    expect(sheet().tiles).toHaveLength(4)
    // a layout the chip hides is not pressed
    act(() => {
      sheet().setChip('3')
    })
    expect(sheet().pressed).toBeNull()
  })

  it('no photo frame: nothing pressed, Save off (a page and a pair)', () => {
    const page = sheetOf('s0')
    expect(page().pressed).toBeNull()
    expect(page().saveOff).toBe(true)
    load({
      ...bookOf({ templateId: 'one-per-page' }),
    })
    const book = getBookStoreSnapshot().book
    load({
      ...book,
      spreads: book.spreads.map((s) =>
        s.id === 's1'
          ? { ...s, frames: s.frames.filter((f) => f.kind === 'text') }
          : s,
      ),
    })
    const pair = sheetOf('s1')
    expect(pair().pressed).toBeNull()
    expect(pair().saveOff).toBe(true)
  })

  it('an empty image frame is a photo frame: Save on', () => {
    const book = getBookStoreSnapshot().book
    load({
      ...book,
      spreads: book.spreads.map((s) =>
        s.id === 's0' ? { ...s, frames: [makeFrame({ id: 'e' })] } : s,
      ),
    })
    expect(sheetOf('s0')().saveOff).toBe(false)
  })

  it('a contact sheet presses no tile', () => {
    load(bookOf({ templateId: 'contact-3x2' }))
    expect(sheetOf('s1')().pressed).toBeNull()
  })

  it('a spread that is gone has no sheet', () => {
    const { result } = renderHook(() => useSheet('gone'))
    expect(result.current).toBeNull()
  })
})

describe('useSheet: My templates', () => {
  it('counts and lists the templates of the shape: `pages: 1` on a page, 2 on a pair', () => {
    addSavedTemplate('Pair one', [{ x: 10, y: 10, w: 30, h: 30 }], 2)
    addSavedTemplate('Pair two', [{ x: 50, y: 10, w: 30, h: 30 }], 2)
    const page = sheetOf('s2')
    expect(page().counts.mine).toBe(0)
    act(() => {
      page().setTab('mine')
    })
    expect(page().tab).toBe('mine')
    expect(page().tiles).toEqual([])
    expect(page().noTemplates).toBe(true)
    act(() => {
      addSavedTemplate('Last page', [{ x: 10, y: 10, w: 80, h: 80 }], 1)
    })
    expect(page().counts.mine).toBe(1)
    expect(page().tiles.map((t) => t.name)).toEqual(['Last page'])
    expect(page().noTemplates).toBe(false)
    // the tab is the sheet's: the pair reads its own two
    const pair = sheetOf('s1')
    expect(pair().tab).toBe('mine')
    expect(pair().tiles.map((t) => t.name)).toEqual(['Pair one', 'Pair two'])
  })

  it('a template taken is pressed on its tab; its menu’s rows rename, duplicate and delete it', () => {
    const mine = addSavedTemplate(
      'Last page',
      [{ x: 10, y: 10, w: 80, h: 80 }],
      1,
    )
    const sheet = sheetOf('s2')
    act(() => {
      sheet().setTab('mine')
    })
    act(() => {
      sheet().keep(mine.id)
    })
    expect(spreadOf('s2')?.templateId).toBe(mine.id)
    expect(sheet().pressed).toBe(mine.id)
    expect(sheet().menuAt).toBeNull()
    act(() => {
      sheet().startNaming(mine.id)
    })
    expect(sheet().naming).toBe(mine.id)
    act(() => {
      sheet().rename(mine.id, 'Closing photo')
    })
    expect(sheet().naming).toBeNull()
    expect(getSavedTemplates()[0]?.name).toBe('Closing photo')
    act(() => {
      sheet().startNaming(mine.id)
    })
    act(() => {
      sheet().rename(mine.id, null)
    })
    expect(sheet().naming).toBeNull()
    expect(getSavedTemplates()[0]?.name).toBe('Closing photo')
    act(() => {
      sheet().duplicate(mine.id)
    })
    expect(sheet().tiles.map((t) => t.name)).toEqual([
      'Closing photo',
      'Closing photo copy',
    ])
    act(() => {
      sheet().remove(mine.id)
    })
    expect(sheet().tiles.map((t) => t.name)).toEqual(['Closing photo copy'])
  })
})

describe('useSheet: the acts', () => {
  it('a tile takes its layout in one named step; photos left without a frame go to the tray', () => {
    const sheet = sheetOf('s1')
    act(() => {
      sheet().keep('full-bleed')
    })
    expect(spreadOf('s1')?.templateId).toBe('full-bleed')
    expect(getHistorySnapshot().undoLabel).toBe('Apply layout')
    expect(sheet().pressed).toBe('full-bleed')
    expect(editorToasts.visible.map((t) => [t.key, t.text])).toEqual([
      [LEFT_KEY, '1 photo left in the tray'],
    ])
    // the caption stays
    expect(spreadOf('s1')?.frames.some((f) => f.id === 't')).toBe(true)
    act(() => {
      undoBook()
    })
    expect(spreadOf('s1')?.templateId).toBeUndefined()
  })

  it('the contact sheet: the engine’s grid of the steppers on that page, one step, nothing pressed', () => {
    const sheet = sheetOf('s2')
    expect([sheet().cols, sheet().rows]).toEqual([3, 2])
    act(() => {
      sheet().applyContact()
    })
    expect(spreadOf('s2')?.templateId).toBe('contact-3x2')
    expect(spreadOf('s2')?.frames).toHaveLength(6)
    expect(spreadOf('s2')?.frames[0]?.assetId).toBe('c')
    expect(sheet().pressed).toBeNull()
    act(() => {
      undoBook()
    })
    expect(spreadOf('s2')?.templateId).toBe('one-per-page')
  })

  it('the steppers stay within the engine’s 5 × 4 and at one at least', () => {
    const sheet = sheetOf('s2')
    act(() => {
      sheet().setCols(6)
      sheet().setRows(5)
    })
    expect([sheet().cols, sheet().rows]).toEqual([5, 4])
    act(() => {
      sheet().setCols(0)
      sheet().setRows(0)
    })
    expect([sheet().cols, sheet().rows]).toEqual([1, 1])
    act(() => {
      sheet().setCols(4)
      sheet().setRows(3)
    })
    act(() => {
      sheet().applyContact()
    })
    expect(spreadOf('s2')?.templateId).toBe('contact-4x3')
  })

  it('Spacing: Margin moves every edge (the bound edge keeps its extra), Gap both gutters; each undoes', () => {
    dispatchBookOp({
      type: 'setSpreadGrid',
      spreadId: 's2',
      patch: {
        top: 18,
        bottom: 18,
        outside: 18,
        inside: 21,
        columnGutterMm: 5,
        rowGutterMm: 5,
      },
    })
    const sheet = sheetOf('s2')
    expect([sheet().margin, sheet().gap]).toEqual([18, 5])
    act(() => {
      sheet().setMargin(10)
    })
    const grid = () => {
      const book = getBookStoreSnapshot().book
      return effectiveGrid(book, spreadOf('s2')).values
    }
    expect(grid()).toMatchObject({
      top: 10,
      bottom: 10,
      outside: 10,
      inside: 13,
    })
    expect(sheet().margin).toBe(10)
    expect(getHistorySnapshot().undoLabel).toBe('Change grid')
    act(() => {
      sheet().setGap(8)
    })
    expect(grid()).toMatchObject({ columnGutterMm: 8, rowGutterMm: 8 })
    expect(sheet().gap).toBe(8)
    act(() => {
      undoBook()
    })
    expect(grid().columnGutterMm).toBe(5)
  })

  it('Margin to nothing: the bound edge never goes below zero', () => {
    dispatchBookOp({
      type: 'setSpreadGrid',
      spreadId: 's2',
      patch: { top: 10, bottom: 10, outside: 10, inside: 4 },
    })
    const sheet = sheetOf('s2')
    act(() => {
      sheet().setMargin(2)
    })
    const values = effectiveGrid(
      getBookStoreSnapshot().book,
      spreadOf('s2'),
    ).values
    expect(values).toMatchObject({ outside: 2, inside: 0 })
  })

  it('Background: the spread’s colour, else the book’s, else white; a swatch sets the spread’s and undoes', () => {
    expect(sheetOf('s2')().background).toBe('#ffffff')
    cleanup()
    load(bookOf({}, '#F2ECDF'))
    const sheet = sheetOf('s2')
    expect(sheet().background).toBe('#f2ecdf')
    act(() => {
      sheet().setBackground('#3a3a38')
    })
    expect(spreadOf('s2')?.backgroundColor).toBe('#3a3a38')
    expect(sheet().background).toBe('#3a3a38')
    expect(getHistorySnapshot().undoLabel).toBe('Spread background')
    act(() => {
      undoBook()
    })
    expect(sheet().background).toBe('#f2ecdf')
  })

  it('Save, the pointer and the menu’s end change nothing yet (P16b)', () => {
    const sheet = sheetOf('s2')
    const before = getBookStoreSnapshot().book
    act(() => {
      sheet().save()
      sheet().hover('full-bleed', true)
      sheet().menuDone()
    })
    expect(getBookStoreSnapshot().book).toBe(before)
    expect(getSavedTemplates()).toEqual([])
  })
})

describe('the sheet’s store', () => {
  it('opens and closes; tab, chip and grid outlive a spread', () => {
    const open = renderHook(() => useSheetOpen())
    expect(open.result.current).toBe(false)
    act(() => {
      toggleSheet()
    })
    expect(open.result.current).toBe(true)
    act(() => {
      toggleSheet()
    })
    expect(open.result.current).toBe(false)
    act(() => {
      toggleSheet()
      closeSheet()
    })
    expect(open.result.current).toBe(false)
    const first = sheetOf('s2')
    act(() => {
      first().setChip('2')
      first().setCols(4)
    })
    expect(first().close).toBe(closeSheet)
    const next = sheetOf('s1')
    expect([next().chip, next().cols, next().rows]).toEqual(['2', 4, 2])
  })
})
