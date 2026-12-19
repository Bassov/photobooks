import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyTemplate,
  effectiveGrid,
  isTemplateId,
  spreadLayoutSlots,
  type Book,
  type Frame,
} from '../../../core'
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
import { LayoutsSheet } from '../../kitBook'
import { clearToasts, editorToasts } from '../state/toasts'
import { open as openSpread, pickFrame, resetView } from '../state/view'
import { LEFT_KEY } from './useLayoutsBar'
import {
  FLASH_MS,
  closeSheet,
  resetSheetForTests,
  toggleSheet,
  useSheet,
  useSheetOpen,
  useSheetSaid,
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

/** The kit's `LAYOUTS` order (board 04) of the ten the engine offers: a spread's sheet keeps it (Q-54). */
const SPREAD_TEN = [
  'full-bleed',
  'one-per-page',
  'hero-two',
  'hero-grid',
  'panorama',
  'three-across',
  'framed-single',
  'offset-pair',
  'two-portraits',
  'landscape-two-portraits',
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

const loadAsIs = (book: Book) => {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** Every spread with a layout has its frames on it (not an own arrangement). */
const load = (book: Book) => {
  loadAsIs(
    book.spreads.reduce(
      (next, s) =>
        s.frames.length > 0 &&
        s.templateId !== undefined &&
        isTemplateId(s.templateId)
          ? applyTemplate(next, s.id, s.templateId)
          : next,
      book,
    ),
  )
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
  resetView()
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

  it('a pair: the engine’s merged list in the kit’s catalogue order (Q-54); a merged layout presses its stand-in', () => {
    // an upright book: there Two portraits is One per page within its margins
    const upright = bookOf({ templateId: 'two-portraits' })
    load({
      ...upright,
      settings: { ...upright.settings, trim: { widthMm: 148, heightMm: 210 } },
    })
    const sheet = sheetOf('s1')
    expect(sheet().page).toBe(false)
    expect(ids(sheet().tiles)).toEqual(
      SPREAD_TEN.filter((id) => id !== 'two-portraits'),
    )
    expect(sheet().counts.all).toBe(sheet().tiles.length)
    expect(sheet().pressed).toBe('one-per-page')
  })

  it('a spread’s chip keeps the kit’s catalogue order of its subset (Q-54)', () => {
    const sheet = sheetOf('s1')
    act(() => {
      sheet().setChip('2')
    })
    const shown = ids(sheet().tiles)
    expect(shown).toEqual(SPREAD_TEN.filter((id) => shown.includes(id)))
    expect(shown).toEqual(['one-per-page', 'offset-pair', 'two-portraits'])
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
    loadAsIs({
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
    load(bookOf({ templateId: 'one-per-page' }))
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
    expect(spreadOf('s1')?.templateId).toBe('one-per-page')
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
    // a page on its layout: Save keeps the template (P16b) and ties nothing
    expect(getBookStoreSnapshot().book).toBe(before)
    expect(getSavedTemplates().map((t) => [t.name, t.pages])).toEqual([
      ['Template 1', 1],
    ])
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

const need = <T,>(v: T | undefined): T => {
  if (v === undefined) throw new Error('missing')
  return v
}

/** A fixture: the first photo frame of spread `spreadId` `dx` mm off its layout, the spread still on it. */
function shifted(spreadId: string, dx: number) {
  const { book } = getBookStoreSnapshot()
  loadAsIs({
    ...book,
    spreads: book.spreads.map((s) => {
      const [first, ...rest] = s.frames
      return s.id !== spreadId || first === undefined
        ? s
        : {
            ...s,
            frames: [
              { ...first, rect: { ...first.rect, x: first.rect.x + dx } },
              ...rest,
            ],
          }
    }),
  })
}

describe('useSheet: Custom and Save as template (P16b)', () => {
  it('a pair off its layout: the own line, no tile pressed', () => {
    load(bookOf({ templateId: 'one-per-page' }))
    shifted('s1', 0.6)
    const sheet = sheetOf('s1')
    expect(sheet().custom?.id).toBe('custom')
    expect(sheet().custom?.name).toBe('Custom, 2 frames')
    expect(sheet().custom?.frames).toHaveLength(2)
    expect(sheet().pressed).toBeNull()
    expect(sheet().saveOff).toBe(false)
  })

  it('a page 0.6 mm off: the own line in the page’s fractions; 0.5 mm is still the layout', () => {
    shifted('s2', 0.6)
    const sheet = sheetOf('s2')
    const frame = need(sheet().custom?.frames[0])
    const laid = need(sheet().tiles.find((t) => t.id === 'one-per-page'))
    // the page is 280 mm wide: 0.6 mm is 0.6 / 280 of the picture
    expect(frame.x - need(laid.frames[0]).x).toBeCloseTo(0.6 / 280, 9)
    expect(frame.w).toBeCloseTo(need(laid.frames[0]).w, 9)
    cleanup()
    shifted('s2', -0.1)
    expect(sheetOf('s2')().custom).toBeNull()
    expect(sheetOf('s2')().pressed).toBe('one-per-page')
  })

  it('Save on Custom: `Template 1` on My templates, its name open, the spread tied in one step', () => {
    load(bookOf({ templateId: 'one-per-page' }))
    shifted('s1', 0.6)
    const frames = spreadOf('s1')?.frames
    const sheet = sheetOf('s1')
    act(() => {
      sheet().save()
    })
    const [template] = getSavedTemplates()
    expect([template?.name, template?.pages]).toEqual(['Template 1', 2])
    expect(spreadOf('s1')?.templateId).toBe(template?.id)
    expect(getHistorySnapshot().undoLabel).toBe('Save as template')
    // nothing on the paper moves
    const now = need(spreadOf('s1')).frames
    expect(now.map((f) => [f.id, f.assetId])).toEqual(
      need(frames).map((f) => [f.id, f.assetId]),
    )
    now.forEach((f, i) => {
      expect(f.rect.x).toBeCloseTo(need(frames?.[i]).rect.x, 9)
    })
    expect(sheet().tab).toBe('mine')
    expect(sheet().naming).toBe(template?.id)
    expect(sheet().custom).toBeNull()
    expect(sheet().pressed).toBe(template?.id)
    act(() => {
      undoBook()
    })
    expect(spreadOf('s1')?.templateId).toBe('one-per-page')
    expect(sheet().custom?.name).toBe('Custom, 2 frames')
    expect(getSavedTemplates()).toHaveLength(1)
  })

  it('the same Save again adds nothing and flashes that tile', () => {
    const animate = vi.fn()
    const scroll = vi.fn()
    Object.assign(HTMLElement.prototype, {
      animate,
      scrollIntoView: scroll,
    })
    load(bookOf({ templateId: 'one-per-page' }))
    shifted('s1', 0.6)
    function Host() {
      const sheet = useSheet('s1')
      return sheet === null ? null : (
        <>
          <LayoutsSheet sheet={sheet} />
          <button type="button" onClick={sheet.save}>
            Save it
          </button>
        </>
      )
    }
    render(<Host />)
    fireEvent.click(screen.getByRole('button', { name: 'Save it' }))
    act(() => {
      undoBook()
    })
    expect(animate).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Save it' }))
    expect(getSavedTemplates().map((t) => t.name)).toEqual(['Template 1'])
    // not tied: the spread is still its own arrangement
    expect(spreadOf('s1')?.templateId).toBe('one-per-page')
    expect(animate).toHaveBeenCalledTimes(1)
    const [frames, timing] = animate.mock.calls[0] ?? []
    expect(timing).toMatchObject({ duration: FLASH_MS })
    expect(frames).toContainEqual(
      expect.objectContaining({ transform: 'translateY(-2px)', offset: 0.15 }),
    )
    expect(animate.mock.contexts[0]).toBe(
      screen.getByRole('radio', { name: 'Template 1' }),
    )
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
  })

  it('reduced motion: the flash keeps the tile in place', () => {
    const animate = vi.fn()
    Object.assign(HTMLElement.prototype, {
      animate,
      scrollIntoView: vi.fn(),
    })
    const media = vi
      .spyOn(window, 'matchMedia')
      .mockReturnValue({ matches: true } as MediaQueryList)
    addSavedTemplate(
      'Kept',
      spreadLayoutSlots(getBookStoreSnapshot().book, 's2'),
      1,
    )
    function Host() {
      const sheet = useSheet('s2')
      return sheet === null ? null : (
        <>
          <LayoutsSheet sheet={sheet} />
          <button type="button" onClick={sheet.save}>
            Save it
          </button>
        </>
      )
    }
    render(<Host />)
    fireEvent.click(screen.getByRole('button', { name: 'Save it' }))
    const [frames] = animate.mock.calls[0] ?? []
    expect(JSON.stringify(frames)).not.toContain('transform')
    expect(JSON.stringify(frames)).toContain('boxShadow')
    media.mockRestore()
  })

  it('Save shows the chip that holds the template; no photo frame saves nothing', () => {
    const sheet = sheetOf('s2')
    act(() => {
      sheet().setChip('2')
    })
    act(() => {
      sheet().save()
    })
    expect(sheet().chip).toBe('any')
    act(() => {
      sheet().setChip('2')
    })
    cleanup()
    load(bookOf({ templateId: 'one-per-page' }))
    const pair = sheetOf('s1')
    act(() => {
      pair().save()
    })
    expect(pair().chip).toBe('2')
    expect(getSavedTemplates().map((t) => [t.name, t.pages])).toEqual([
      ['Template 1', 1],
      ['Template 1', 2],
    ])
    const before = getSavedTemplates()
    const empty = sheetOf('s0')
    act(() => {
      empty().save()
    })
    expect(getSavedTemplates()).toBe(before)
  })
})

describe('useSheet: the status line and Delete’s Undo (M351, M352)', () => {
  it('Save again on the same arrangement says it on the status line until a new template or the sheet’s close', () => {
    load(bookOf({ templateId: 'one-per-page' }))
    shifted('s1', 0.6)
    toggleSheet()
    const sheet = sheetOf('s1')
    const said = renderHook(() => useSheetSaid())
    act(() => {
      sheet().save()
    })
    expect(said.result.current).toBeNull()
    act(() => {
      sheet().save()
    })
    expect(said.result.current).toEqual({
      text: 'Already in My templates as “Template 1”',
      id: 1,
    })
    // a third press brings the line in afresh
    act(() => {
      sheet().save()
    })
    expect(said.result.current?.id).toBe(2)
    act(() => {
      shifted('s1', 20)
    })
    act(() => {
      sheet().save()
    })
    expect(getSavedTemplates().map((t) => t.name)).toEqual([
      'Template 1',
      'Template 2',
    ])
    expect(said.result.current).toBeNull()
    act(() => {
      sheet().save()
    })
    expect(said.result.current?.text).toBe(
      'Already in My templates as “Template 2”',
    )
    act(() => {
      closeSheet()
    })
    expect(said.result.current).toBeNull()
    act(() => {
      toggleSheet()
      sheet().save()
    })
    expect(said.result.current).not.toBeNull()
    act(() => {
      toggleSheet()
    })
    expect(said.result.current).toBeNull()
  })

  it('M354: a turn of the spread drops the sentence at once and the way back brings none; tab and chip stay', () => {
    load(bookOf({ templateId: 'one-per-page' }))
    shifted('s1', 0.6)
    openSpread('s1')
    toggleSheet()
    const sheet = sheetOf('s1')
    const said = renderHook(() => useSheetSaid())
    act(() => {
      sheet().save()
      sheet().save()
    })
    expect(said.result.current?.text).toBe(
      'Already in My templates as “Template 1”',
    )
    // a frame picked on the same spread is no turn
    act(() => {
      pickFrame('f1')
    })
    expect(said.result.current).not.toBeNull()
    act(() => {
      openSpread('s2')
    })
    expect(said.result.current).toBeNull()
    expect(sheet().tab).toBe('mine')
    act(() => {
      openSpread('s1')
    })
    expect(said.result.current).toBeNull()
    // said again on s1: it stands there and goes on the next turn
    act(() => {
      sheet().save()
    })
    expect(said.result.current?.id).toBe(1)
    act(() => {
      openSpread('s0')
    })
    expect(said.result.current).toBeNull()
  })

  it('M354: with no sentence standing a turn leaves the sheet’s store alone', () => {
    openSpread('s1')
    toggleSheet()
    const sheet = sheetOf('s1')
    let renders = 0
    renderHook(() => {
      renders++
      return useSheetOpen()
    })
    act(() => {
      sheet().setTab('mine')
    })
    const before = renders
    act(() => {
      openSpread('s2')
      openSpread('s1')
    })
    expect(renders).toBe(before)
    expect(sheet().tab).toBe('mine')
  })

  it('Delete: the toast “<name>” deleted with Undo, which puts the template back at its index', () => {
    const slot = (x: number) => [{ x, y: 10, w: 30, h: 30 }]
    const [a, b, c] = [
      addSavedTemplate('Trip', slot(10), 2),
      addSavedTemplate('Beach', slot(30), 2),
      addSavedTemplate('Snow', slot(50), 2),
    ]
    const sheet = sheetOf('s1')
    act(() => {
      sheet().setTab('mine')
    })
    act(() => {
      sheet().remove(need(b).id)
    })
    expect(sheet().tiles.map((t) => t.name)).toEqual(['Trip', 'Snow'])
    const toast = need(editorToasts.visible[0])
    expect(toast.text).toBe('“Beach” deleted')
    expect(toast.action?.label).toBe('Undo')
    act(() => {
      need(need(toast.action).onAction)()
    })
    expect(getSavedTemplates()).toEqual([a, b, c])
    expect(sheet().tiles.map((t) => t.name)).toEqual(['Trip', 'Beach', 'Snow'])
    expect(sheet().counts.mine).toBe(3)
    // an id that is gone already: nothing goes, no toast
    clearToasts()
    act(() => {
      sheet().remove('user-gone')
    })
    expect(getSavedTemplates()).toHaveLength(3)
    expect(editorToasts.visible).toEqual([])
  })
})
