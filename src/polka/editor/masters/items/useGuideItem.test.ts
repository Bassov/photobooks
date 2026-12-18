import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book, BookOp } from '../../../../core'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import {
  getEditorStatus,
  setEditorStatus,
} from '../../../../editor/editorStatus'
import { dropGuide } from '../../design/guides/useGuides'
import { clearToasts, editorToasts } from '../../state/toasts'
import { masterBook, run } from './testing/itemsBook'
import { unsay, useSaid } from './useItemMenu'
import {
  actOnGuide,
  closeGuideMenu,
  forcedPress,
  hideGuide,
  masterGuide,
  menuPress,
  overrideGuide,
  useGuideMenu,
  type MasterGuide,
} from './useGuideItem'

/** Master A with a lying guide 14 mm down (`m1`) and an upright one 30 mm in (`m2`). */
const guided = (...ops: BookOp[]): Book =>
  run(
    masterBook(),
    {
      type: 'addGuide',
      spreadId: 'parent-1',
      orientation: 'horizontal',
      offsetMm: 14,
      id: 'm1',
    },
    {
      type: 'addGuide',
      spreadId: 'parent-1',
      orientation: 'vertical',
      offsetMm: 30,
      id: 'm2',
    },
    ...ops,
  )

function seed(book: Book = guided()): void {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function need<T>(value: T | null | undefined): T {
  if (value === undefined || value === null) throw new Error('missing')
  return value
}

const book = () => getBookStoreSnapshot().book
const overrides = () =>
  book().spreads.find((s) => s.id === 's2')?.parentOverrides
const M1: MasterGuide = {
  spreadId: 's2',
  guideId: 'm1',
  letter: 'A',
  pages: '2–3',
}
const OWN_SAID = {
  lead: 'This guide is the spread’s own now. ',
  bold: 'Master A',
  tail: ' no longer changes it',
}

/** The kit's table with a guide's strip in the over-layer; the over-layer is 400 × 150 px at 0, 0 (1 px a mm). */
function strip(guide: string, table: Record<string, string> = {}) {
  const outer = document.createElement('div')
  outer.className = 'pk-table'
  const design = document.createElement('div')
  design.className = 'pk-design-table'
  for (const [k, v] of Object.entries(table)) design.setAttribute(k, v)
  const over = document.createElement('div')
  over.className = 'pk-design-over'
  over.getBoundingClientRect = () =>
    DOMRect.fromRect({ width: 400, height: 150 })
  const line = document.createElement('div')
  line.dataset.guide = guide
  over.append(line)
  design.append(over)
  outer.append(design)
  document.body.append(outer)
  return line
}

const right = (target: Element) => {
  const e = new MouseEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    clientX: 12,
    clientY: 34,
  })
  Object.defineProperty(e, 'target', { value: target })
  return e
}

const press = (
  target: Element,
  init: PointerEventInit = { ctrlKey: true, shiftKey: true },
) => {
  const e = new PointerEvent('pointerdown', {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX: 50,
    clientY: 14,
    ...init,
  })
  Object.defineProperty(e, 'target', { value: target })
  return e
}

beforeEach(() => {
  seed()
})

afterEach(() => {
  dropGuide()
  closeGuideMenu()
  clearToasts()
  setEditorStatus('')
  act(() => {
    unsay()
  })
  document.body.replaceChildren()
})

describe('masterGuide', () => {
  it('is a master’s guide the spread shows, with its letter and pages', () => {
    expect(masterGuide(book(), 's2', 'm1')).toEqual(M1)
    expect(masterGuide(book(), 's1', 'm1')?.pages).toBe('1')
    // an upright guide of the master's left page is not on a lone right page
    expect(masterGuide(book(), 's1', 'm2')).toBeNull()
  })

  it('is no other guide, nor one hidden, copied, on no master or no spread', () => {
    const own = guided({
      type: 'addGuide',
      spreadId: 's2',
      orientation: 'vertical',
      offsetMm: 50,
      id: 'g1',
    })
    expect(masterGuide(own, 's2', 'g1')).toBeNull()
    const hidden = guided({
      type: 'hideParentItem',
      spreadId: 's2',
      parentItemId: 'm1',
    })
    expect(masterGuide(hidden, 's2', 'm1')).toBeNull()
    expect(masterGuide(hidden, 's2', 'm2')).not.toBeNull()
    const copied = guided({
      type: 'overrideParentGuide',
      spreadId: 's2',
      parentGuideId: 'm1',
      id: 'c1',
    })
    expect(masterGuide(copied, 's2', 'm1')).toBeNull()
    expect(masterGuide(copied, 's2', 'c1')).toBeNull()
    const none = guided({
      type: 'setSpreadParent',
      spreadId: 's2',
      parentId: null,
    })
    expect(masterGuide(none, 's2', 'm1')).toBeNull()
    expect(masterGuide(book(), 'nope', 'm1')).toBeNull()
  })
})

describe('Override and Hide', () => {
  it('Override copies the guide where it stands, one step', () => {
    const id = overrideGuide(M1)
    const copy = overrides()?.guides?.[0]
    expect(copy).toMatchObject({
      id,
      overridesId: 'm1',
      orientation: 'horizontal',
      offsetMm: 14,
    })
    expect(getHistorySnapshot().undoLabel).toBe('Override parent guide')
    act(() => {
      undoBook()
    })
    expect(overrides()?.guides ?? []).toEqual([])
  })

  it('the menu’s Override says the guide is the spread’s own; of a guide the master no longer has it copies and says nothing', () => {
    const said = renderHook(() => useSaid())
    act(() => {
      actOnGuide({ guide: { ...M1, guideId: 'gone' }, x: 0, y: 0 }, 'override')
    })
    expect(overrides()).toBeUndefined()
    expect(said.result.current).toBeNull()
    setEditorStatus('Guide locked')
    act(() => {
      actOnGuide({ guide: M1, x: 0, y: 0 }, 'override')
    })
    expect(said.result.current).toMatchObject(OWN_SAID)
    // one sentence at a time: the lock's note goes
    expect(getEditorStatus()).toBe('')
  })

  it('Hide hides the guide on the spread; the toast says so and its Undo brings it back', () => {
    hideGuide(M1)
    expect(overrides()?.hiddenIds).toEqual(['m1'])
    const toast = need(editorToasts.visible[0])
    expect(toast.text).toBe('Guide hidden on pages 2–3')
    const undo = need(toast.action)
    expect(undo.label).toBe('Undo')
    act(() => {
      need(undo.onAction)()
    })
    expect(overrides()?.hiddenIds ?? []).toEqual([])
  })

  it('a menu row acts and closes the menu; a row a guide has not does nothing', () => {
    const menu = renderHook(() => useGuideMenu())
    const rightClick = right(strip('m1'))
    act(() => {
      menuPress(rightClick, 's2')
    })
    const open = need(menu.result.current)
    expect(open).toEqual({ guide: M1, x: 12, y: 34 })
    const was = book()
    act(() => {
      actOnGuide(open, 'edit')
    })
    expect(menu.result.current).toBeNull()
    expect(book()).toBe(was)
    act(() => {
      actOnGuide(open, 'hide')
    })
    expect(overrides()?.hiddenIds).toEqual(['m1'])
    act(() => {
      actOnGuide({ ...open, guide: { ...M1, guideId: 'm2' } }, 'override')
    })
    expect(overrides()?.guides?.[0]?.overridesId).toBe('m2')
  })
})

describe('menuPress', () => {
  it('takes a right click on a master’s guide: the browser’s menu does not open', () => {
    const e = right(strip('m1'))
    expect(menuPress(e, 's2')).toBe(true)
    expect(e.defaultPrevented).toBe(true)
  })

  it('leaves any other right click', () => {
    const ruler = document.createElement('div')
    ruler.dataset.ruler = 'h'
    document.body.append(ruler)
    for (const target of [
      strip('nope'),
      strip('m1', { 'data-tool': 'text' }),
      ruler,
      document.body,
    ]) {
      const e = right(target)
      expect(menuPress(e, 's2')).toBe(false)
      expect(e.defaultPrevented).toBe(false)
    }
    const hand = strip('m1')
    const view = document.createElement('div')
    view.className = 'pk-table-view'
    view.dataset.hand = ''
    hand.replaceWith(view)
    view.append(hand)
    expect(menuPress(right(hand), 's2')).toBe(false)
    const text = new Text('x')
    const e = new MouseEvent('contextmenu')
    Object.defineProperty(e, 'target', { value: text })
    expect(menuPress(e, 's2')).toBe(false)
  })
})

describe('forcedPress', () => {
  it('Ctrl Shift overrides the guide and the copy moves with the pointer as one more step', () => {
    const e = press(strip('m1'))
    expect(forcedPress(e, 's2')).toBe(true)
    expect(e.defaultPrevented).toBe(true)
    const id = overrides()?.guides?.[0]?.id
    window.dispatchEvent(
      new PointerEvent('pointermove', { clientX: 50, clientY: 34 }),
    )
    // in hand as wave 3's guide: its place on the status line
    expect(getEditorStatus()).toBe('Horizontal guide at 34 mm')
    window.dispatchEvent(
      new PointerEvent('pointerup', { clientX: 50, clientY: 34 }),
    )
    expect(overrides()?.guides).toEqual([
      expect.objectContaining({ id, overridesId: 'm1', offsetMm: 34 }),
    ])
    expect(getHistorySnapshot().undoLabel).toBe('Move guide')
    act(() => {
      undoBook()
    })
    expect(overrides()?.guides?.[0]?.offsetMm).toBe(14)
    expect(getHistorySnapshot().undoLabel).toBe('Override parent guide')
  })

  it('with another copy standing, the pressed guide’s copy is the one in hand', () => {
    seed(
      guided({
        type: 'overrideParentGuide',
        spreadId: 's2',
        parentGuideId: 'm2',
        id: 'c2',
      }),
    )
    expect(forcedPress(press(strip('m1')), 's2')).toBe(true)
    window.dispatchEvent(
      new PointerEvent('pointermove', { clientX: 50, clientY: 34 }),
    )
    window.dispatchEvent(
      new PointerEvent('pointerup', { clientX: 50, clientY: 34 }),
    )
    const copies = overrides()?.guides ?? []
    expect(copies.find((g) => g.id === 'c2')?.offsetMm).toBe(30)
    expect(copies.find((g) => g.overridesId === 'm1')?.offsetMm).toBe(34)
  })

  it('⌘ Shift is the same', () => {
    expect(
      forcedPress(press(strip('m2'), { metaKey: true, shiftKey: true }), 's2'),
    ).toBe(true)
    expect(overrides()?.guides?.[0]?.overridesId).toBe('m2')
  })

  it('leaves a press without Ctrl / ⌘ and Shift, another button, another guide or no over-layer', () => {
    const line = strip('m1')
    expect(forcedPress(press(line, {}), 's2')).toBe(false)
    expect(forcedPress(press(line, { ctrlKey: true }), 's2')).toBe(false)
    expect(forcedPress(press(line, { shiftKey: true }), 's2')).toBe(false)
    expect(
      forcedPress(
        press(line, { ctrlKey: true, shiftKey: true, button: 2 }),
        's2',
      ),
    ).toBe(false)
    expect(forcedPress(press(strip('nope')), 's2')).toBe(false)
    const loose = document.createElement('div')
    loose.dataset.guide = 'm1'
    document.body.append(loose)
    expect(forcedPress(press(loose), 's2')).toBe(false)
    expect(overrides()).toBeUndefined()
  })
})
