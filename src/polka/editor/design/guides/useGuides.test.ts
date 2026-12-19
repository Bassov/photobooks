import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import type { Book } from '../../../../core'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import {
  getEditorStatus,
  getEditorStatusLine,
  setEditorStatus,
} from '../../../../editor/editorStatus'
import {
  getGuidesVisible,
  setGuidesVisible,
} from '../../../../editor/guidesView'
import { spreadFrame } from './guideList'
import {
  dropGuide,
  grabGuide,
  GUIDE_NOTE_MS,
  guideSentence,
  offsetAt,
  overRuler,
  removeOp,
  type GuidePress,
} from './useGuides'

/** A screen box as `getBoundingClientRect` gives it. */
const box = (x: number, y: number, w: number, h: number) =>
  ({
    x,
    y,
    left: x,
    top: y,
    width: w,
    height: h,
    right: x + w,
    bottom: y + h,
  }) as DOMRect

/** The pair's box on the screen: 560 × 210 px at 100, 50, a pixel a millimetre. */
const PAIR = box(100, 50, 560, 210)

const placed = (el: HTMLElement, r: DOMRect) => {
  el.getBoundingClientRect = () => r
  return el
}

/** The kit's table: the view 1000 × 600, the top ruler and the left one 22 px wide, in the Design table. */
function table(): { design: HTMLElement; table: HTMLElement } {
  const design = document.createElement('div')
  design.className = 'pk-design-table'
  const t = document.createElement('div')
  t.className = 'pk-table'
  const view = placed(document.createElement('div'), box(0, 0, 1000, 600))
  view.className = 'pk-table-view'
  const h = placed(document.createElement('div'), box(22, 0, 978, 22))
  h.dataset.ruler = 'h'
  const v = placed(document.createElement('div'), box(0, 22, 22, 578))
  v.dataset.ruler = 'v'
  t.append(view, h, v)
  design.append(t)
  document.body.append(design)
  return { design, table: t }
}

const guides = () =>
  getBookStoreSnapshot().book.spreads.find((s) => s.id === 's1')?.guides ?? []

function start(over: Partial<Book> = {}) {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({
          id: 's1',
          guides: [
            { id: 'g1', orientation: 'horizontal', offsetMm: 60 },
            { id: 'lk', orientation: 'vertical', offsetMm: 30, locked: true },
          ],
        }),
        makeSpread({ id: 's2' }),
      ],
      ...over,
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

let dom: ReturnType<typeof table>

beforeEach(() => {
  start()
  setEditorStatus('')
  setGuidesVisible(true)
  dom = table()
})

afterEach(() => {
  dropGuide()
  document.body.innerHTML = ''
  vi.useRealTimers()
})

const press = (what: GuidePress['what'], x: number, y: number): GuidePress => ({
  what,
  x,
  y,
  spreadId: 's1',
  box: PAIR,
  table: dom.table,
})

const pointer = (type: string, x: number, y: number) => {
  window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y }))
}

function need<T>(value: T | null): T {
  if (value === null) throw new Error('missing')
  return value
}

const undoWord = () => getHistorySnapshot().undoLabel

describe('a guide pulled out of a ruler', () => {
  it('is added at once, follows the pointer as one `Add guide` step, the hand and the sentence while held', () => {
    grabGuide(press({ ruler: 'h' }, 300, 60))
    expect(guides().at(-1)).toMatchObject({
      orientation: 'horizontal',
      offsetMm: 10,
    })
    expect(dom.design.dataset.guideHand).toBe('h')
    expect(getEditorStatus()).toBe('Horizontal guide at 10 mm')
    setGuidesVisible(false)
    pointer('pointermove', 300, 110)
    expect(getGuidesVisible()).toBe(true)
    expect(guides().at(-1)?.offsetMm).toBe(60)
    pointer('pointerup', 300, 150)
    expect(guides()).toHaveLength(3)
    expect(guides().at(-1)?.offsetMm).toBe(60)
    expect(undoWord()).toBe('Add guide')
    expect(dom.design.dataset.guideHand).toBeUndefined()
    expect(getEditorStatus()).toBe('')
    // the sentence leaves with the kit's fade (M345)
    expect(getEditorStatusLine()).toMatchObject({
      text: 'Horizontal guide at 60 mm',
      out: true,
    })
    undoBook()
    expect(guides()).toHaveLength(2)
  })

  it('let go over its own ruler or far off the spread was never there: no step', () => {
    grabGuide(press({ ruler: 'h' }, 300, 60))
    pointer('pointermove', 300, 110)
    pointer('pointerup', 300, 10)
    expect(guides()).toHaveLength(2)
    expect(undoWord()).toBeNull()
    grabGuide(press({ ruler: 'v' }, 10, 100))
    expect(dom.design.dataset.guideHand).toBe('v')
    pointer('pointermove', 400, 100)
    expect(guides().at(-1)).toMatchObject({
      orientation: 'vertical',
      offsetMm: 300,
    })
    expect(getEditorStatus()).toBe('Vertical guide at 20 mm on the right page')
    // 30 mm left of the spread: past the 20 mm it may stand out
    pointer('pointerup', 70, 100)
    expect(guides()).toHaveLength(2)
    expect(undoWord()).toBeNull()
  })

  it('let go outside the table is gone too', () => {
    grabGuide(press({ ruler: 'h' }, 300, 10))
    pointer('pointerup', 1200, 100)
    expect(guides()).toHaveLength(2)
  })
})

describe('a placed guide', () => {
  it('moves by the way the pointer went after 3 px, one `Move guide` step', () => {
    grabGuide(press({ guide: 'g1' }, 300, 112))
    expect(getEditorStatus()).toBe('')
    pointer('pointermove', 300, 114)
    expect(guides()[0]?.offsetMm).toBe(60)
    expect(dom.design.dataset.guideHand).toBeUndefined()
    pointer('pointermove', 300, 152)
    expect(dom.design.dataset.guideHand).toBe('h')
    expect(guides()[0]?.offsetMm).toBe(100)
    expect(getEditorStatus()).toBe('Horizontal guide at 100 mm')
    pointer('pointermove', 300, 162)
    pointer('pointerup', 300, 162)
    expect(guides()[0]?.offsetMm).toBe(110)
    expect(undoWord()).toBe('Move guide')
    undoBook()
    expect(guides()[0]?.offsetMm).toBe(60)
    expect(undoWord()).toBeNull()
  })

  it('a press let go without a drag writes nothing and leaves the status line alone', () => {
    setEditorStatus('Copied frame')
    grabGuide(press({ guide: 'g1' }, 300, 110))
    pointer('pointerup', 300, 111)
    expect(undoWord()).toBeNull()
    expect(getEditorStatus()).toBe('Copied frame')
  })

  it('let go on its ruler is deleted as `Delete guide`; undone it stands where it stood', () => {
    grabGuide(press({ guide: 'g1' }, 300, 110))
    pointer('pointermove', 300, 30)
    pointer('pointerup', 300, 10)
    expect(guides().map((g) => g.id)).toEqual(['lk'])
    expect(undoWord()).toBe('Delete guide')
    undoBook()
    expect(guides()[0]).toMatchObject({ id: 'g1', offsetMm: 60 })
    expect(undoWord()).toBeNull()
  })

  it.each([
    [
      'Esc',
      () =>
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
    ],
    [
      'a lost pointer',
      () => {
        pointer('pointercancel', 0, 0)
      },
    ],
    ["the window's blur", () => window.dispatchEvent(new Event('blur'))],
  ])('%s gives it back: no step', (_, giveBack) => {
    grabGuide(press({ guide: 'g1' }, 300, 110))
    pointer('pointermove', 300, 150)
    giveBack()
    expect(guides()[0]?.offsetMm).toBe(60)
    expect(undoWord()).toBeNull()
    expect(dom.design.dataset.guideHand).toBeUndefined()
    pointer('pointermove', 300, 200)
    expect(guides()[0]?.offsetMm).toBe(60)
  })

  it('moves at 3 px exactly; with no Design table it moves without the hand', () => {
    grabGuide({ ...press({ guide: 'g1' }, 300, 110), table: null })
    pointer('pointermove', 300, 113)
    expect(guides()[0]?.offsetMm).toBe(63)
    pointer('pointerup', 300, 113)
    expect(undoWord()).toBe('Move guide')
  })

  it('Esc is its own: the keys below never see it', () => {
    const below = vi.fn()
    document.body.addEventListener('keydown', below)
    grabGuide(press({ guide: 'g1' }, 300, 110))
    pointer('pointermove', 300, 150)
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    expect(below).not.toHaveBeenCalled()
    expect(guides()[0]?.offsetMm).toBe(60)
    // given back, the sentence fades as on a let go (the kit's `leave(0)`)
    expect(getEditorStatusLine()).toMatchObject({
      text: 'Horizontal guide at 100 mm',
      out: true,
    })
    document.body.removeEventListener('keydown', below)
  })

  it('a new grab lets the held guide go first', () => {
    grabGuide(press({ guide: 'g1' }, 300, 110))
    pointer('pointermove', 300, 150)
    grabGuide(press({ ruler: 'v' }, 10, 100))
    pointer('pointermove', 400, 200)
    pointer('pointerup', 400, 200)
    expect(guides()[0]?.offsetMm).toBe(100)
    expect(guides().at(-1)).toMatchObject({
      orientation: 'vertical',
      offsetMm: 300,
    })
    expect(new Set(guides().map((g) => g.id)).size).toBe(3)
  })

  it('an upright guide stays out to the spread width, past its height', () => {
    grabGuide(press({ ruler: 'v' }, 10, 100))
    pointer('pointermove', 500, 100)
    pointer('pointerup', 500, 100)
    expect(guides().at(-1)?.offsetMm).toBe(400)
  })

  it('another key while held does nothing', () => {
    grabGuide(press({ guide: 'g1' }, 300, 110))
    pointer('pointermove', 300, 150)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(guides()[0]?.offsetMm).toBe(100)
  })

  it('a new press lets the held guide go (as Esc)', () => {
    grabGuide(press({ guide: 'g1' }, 300, 110))
    pointer('pointermove', 300, 150)
    dropGuide()
    pointer('pointermove', 300, 200)
    pointer('pointerup', 300, 200)
    expect(guides()[0]?.offsetMm).toBe(100)
  })
})

describe('a guide that does not move', () => {
  it('a locked one stays; a drag past 3 px says `Guide locked` for 2.5 s', () => {
    vi.useFakeTimers()
    grabGuide(press({ guide: 'lk' }, 130, 100))
    pointer('pointermove', 132.9, 100)
    expect(getEditorStatus()).toBe('')
    pointer('pointermove', 133, 100)
    expect(getEditorStatus()).toBe('Guide locked')
    pointer('pointermove', 160, 100)
    expect(getEditorStatus()).toBe('Guide locked')
    expect(guides()[1]?.offsetMm).toBe(30)
    expect(undoWord()).toBeNull()
    vi.advanceTimersByTime(GUIDE_NOTE_MS)
    expect(getEditorStatus()).toBe('')
  })

  it('let go before 3 px it says nothing', () => {
    grabGuide(press({ guide: 'lk' }, 130, 100))
    pointer('pointerup', 131, 100)
    pointer('pointermove', 160, 100)
    expect(getEditorStatus()).toBe('')
  })

  it('a lost pointer ends it too', () => {
    grabGuide(press({ guide: 'lk' }, 130, 100))
    pointer('pointercancel', 131, 100)
    pointer('pointermove', 160, 100)
    expect(getEditorStatus()).toBe('')
  })

  it("a master's guide stays as a locked one", () => {
    start({
      parents: [
        {
          id: 'm',
          name: 'A',
          frames: [],
          guides: [{ id: 'mg', orientation: 'horizontal', offsetMm: 14 }],
        },
      ],
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({ id: 's1', parentId: 'm' }),
        makeSpread({ id: 's2' }),
      ],
    })
    grabGuide(press({ guide: 'mg' }, 300, 64))
    pointer('pointermove', 300, 120)
    expect(getEditorStatus()).toBe('Guide locked')
    expect(getBookStoreSnapshot().book.parents?.[0]?.guides[0]?.offsetMm).toBe(
      14,
    )
  })

  it('an unknown guide or spread takes no press', () => {
    grabGuide(press({ guide: 'nope' }, 300, 64))
    pointer('pointermove', 300, 120)
    grabGuide({ ...press({ ruler: 'h' }, 300, 64), spreadId: 'nope' })
    pointer('pointerup', 300, 120)
    expect(guides()).toHaveLength(2)
    expect(getEditorStatus()).toBe('')
  })
})

describe('the words and the places', () => {
  const pair = { pages: 2, pageWidthMm: 280 } as const

  it('says where a guide stands as the kit does', () => {
    expect(guideSentence('horizontal', 42.5, pair)).toBe(
      'Horizontal guide at 42.5 mm',
    )
    expect(guideSentence('vertical', 62.6, pair)).toBe(
      'Vertical guide at 62.6 mm on the left page',
    )
    expect(guideSentence('vertical', 280, pair)).toBe(
      'Vertical guide at 0 mm on the right page',
    )
    expect(guideSentence('vertical', 12, { pages: 1, side: 'left' })).toBe(
      'Vertical guide at 12 mm on the left page',
    )
    expect(guideSentence('vertical', 12, { pages: 1, side: null })).toBe(
      'Vertical guide at 12 mm',
    )
  })

  it("reads the pointer in the spread's own millimetres: a single first page from its own left edge", () => {
    const book = getBookStoreSnapshot().book
    const first = need(spreadFrame(book, 's0'))
    const pair2 = need(spreadFrame(book, 's1'))
    const wide = box(100, 50, 1120, 420)
    // a single page's layer is the page alone (M326)
    const page = box(660, 50, 560, 420)
    expect(offsetAt('vertical', 660 + 2 * 20, 0, page, first)).toBe(20)
    expect(offsetAt('vertical', 100 + 2 * 300, 0, wide, pair2)).toBe(300)
    expect(offsetAt('horizontal', 0, 50 + 2 * 30.04, wide, pair2)).toBe(30)
  })

  it("holds a ruler's and the view's edges: the top and left in, the bottom and right out", () => {
    expect(overRuler(dom.table, 'horizontal', 22, 0)).toBe(true)
    expect(overRuler(dom.table, 'horizontal', 21.9, 5)).toBe(false)
    expect(overRuler(dom.table, 'horizontal', 300, 22)).toBe(false)
    expect(overRuler(dom.table, 'vertical', 0, 22)).toBe(true)
    expect(overRuler(dom.table, 'vertical', 22, 300)).toBe(false)
    expect(overRuler(dom.table, 'vertical', 300, 0)).toBe(false)
    expect(overRuler(dom.table, 'horizontal', 0, 300)).toBe(false)
    expect(overRuler(dom.table, 'horizontal', 1000, 300)).toBe(true)
    const bare = document.createElement('div')
    bare.append(placed(document.createElement('div'), box(0, 0, 100, 22)))
    need(bare.firstElementChild).setAttribute('data-ruler', 'h')
    expect(overRuler(bare, 'horizontal', 300, 900)).toBe(false)
    expect(overRuler(bare, 'horizontal', 50, 10)).toBe(true)
  })

  it('knows its own ruler and the table', () => {
    expect(overRuler(dom.table, 'horizontal', 300, 10)).toBe(true)
    expect(overRuler(dom.table, 'vertical', 300, 10)).toBe(false)
    expect(overRuler(dom.table, 'vertical', 10, 300)).toBe(true)
    expect(overRuler(dom.table, 'horizontal', 10, 300)).toBe(false)
    expect(overRuler(dom.table, 'horizontal', 300, 300)).toBe(false)
    expect(overRuler(dom.table, 'horizontal', 300, 600)).toBe(true)
    expect(overRuler(null, 'horizontal', 300, 10)).toBe(false)
  })

  it("takes away an own guide, and hides a master's guide behind its copy", () => {
    const own = makeSpread({ id: 's1' })
    expect(removeOp(own, 'g1')).toEqual({
      type: 'removeGuide',
      spreadId: 's1',
      guideId: 'g1',
    })
    const copied = makeSpread({
      id: 's1',
      parentOverrides: {
        guides: [
          { id: 'c', orientation: 'vertical', offsetMm: 5, overridesId: 'mg' },
        ],
      },
    })
    expect(removeOp(copied, 'g1')).toEqual({
      type: 'removeGuide',
      spreadId: 's1',
      guideId: 'g1',
    })
    expect(removeOp(copied, 'c')).toEqual({
      type: 'hideParentItem',
      spreadId: 's1',
      parentItemId: 'mg',
    })
  })
})
