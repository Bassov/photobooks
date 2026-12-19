import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book } from '../../../../core'
import {
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import { choose, currentPicks } from '../../design/select/usePress'
import { open, resetView } from '../../state/view'
import { clearToasts, editorToasts } from '../../state/toasts'
import { spreadItems, type ItemBox } from './itemsModel'
import { masterBook, run } from './testing/itemsBook'
import {
  actOnItem,
  changedItem,
  closeItemMenu,
  itemRows,
  openItemMenu,
  overrideItem,
  sayWhence,
  unsay,
  useItemMenu,
  useSaid,
  type OpenMenu,
} from './useItemMenu'

function seed(book: Book = masterBook()): void {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  open('s2')
}

const book = () => getBookStoreSnapshot().book
const overrides = () =>
  book().spreads.find((s) => s.id === 's2')?.parentOverrides
const itemOf = (id: string): ItemBox => {
  const found = spreadItems(book(), 's2')?.items.find((i) => i.id === id)
  if (found === undefined) throw new Error(`no item ${id}`)
  return found
}
const menuOf = (id: string): OpenMenu => ({
  spreadId: 's2',
  item: itemOf(id),
  kind: itemOf(id).own ? 'changed' : 'master',
  x: 10,
  y: 20,
})
const toasts = () => editorToasts.visible.map((t) => t.text)

beforeEach(() => {
  seed()
})

afterEach(() => {
  closeItemMenu()
  unsay()
  clearToasts()
  resetFrameSelection()
  resetView()
})

describe('the item menu’s rows', () => {
  it('are the kit’s: two for a master’s item, a rule above Reset in a changed one’s', () => {
    expect(itemRows('master')).toEqual([
      { id: 'override', label: 'Override on this spread' },
      { id: 'hide', label: 'Hide on this spread' },
    ])
    expect(itemRows('changed')).toEqual([
      { id: 'edit', label: 'Edit text', keys: 'Enter' },
      { id: 'reset', label: 'Reset to master', rule: true },
      { id: 'hide', label: 'Hide on this spread' },
    ])
  })
})

describe('openItemMenu', () => {
  it('a master’s item: its menu at the point, nothing picked; a changed one is picked first', () => {
    const { result } = renderHook(() => useItemMenu())
    act(() => {
      openItemMenu('s2', itemOf('head'), 10, 20)
    })
    expect(result.current).toEqual(menuOf('head'))
    expect(currentPicks('s2')).toEqual([])
    const id = overrideItem('s2', itemOf('note'))
    choose('s2', [])
    act(() => {
      closeItemMenu()
    })
    expect(result.current).toBeNull()
    act(() => {
      openItemMenu('s2', itemOf(id ?? ''), 10, 20)
    })
    expect(result.current?.kind).toBe('changed')
    expect(currentPicks('s2')).toEqual([id])
  })
})

describe('the rows', () => {
  it('Override: the spread’s copy, picked; the status line says it is the spread’s own', () => {
    const { result } = renderHook(() => useSaid())
    act(() => {
      actOnItem(menuOf('head'), 'override')
    })
    const copy = overrides()?.frames?.[0]
    expect(copy?.overridesId).toBe('head')
    expect(currentPicks('s2')).toEqual([copy?.id])
    expect(result.current).toMatchObject({
      lead: 'This running head is the spread’s own now. ',
      bold: 'Master A',
      tail: ' no longer changes it',
    })
  })

  it('Override of what cannot be copied says nothing and picks nothing', () => {
    const { result } = renderHook(() => useSaid())
    const gone = { ...itemOf('head'), parentItemId: 'nope' }
    act(() => {
      expect(overrideItem('s2', gone)).toBeUndefined()
    })
    expect(result.current).toBeNull()
    expect(currentPicks('s2')).toEqual([])
  })

  it('Hide: the item goes, one step, the toast says so with Undo; a picked copy lets go', () => {
    actOnItem(menuOf('parent-1-pn-l'), 'hide')
    expect(overrides()?.hiddenIds).toEqual(['parent-1-pn-l'])
    expect(toasts()).toEqual(['Page number hidden on pages 2–3'])
    expect(editorToasts.visible[0]?.action?.label).toBe('Undo')
    undoBook()
    expect(overrides()).toBeUndefined()

    const id = overrideItem('s2', itemOf('note'))
    actOnItem(menuOf(id ?? ''), 'hide')
    expect(currentPicks('s2')).toEqual([])
    expect(overrides()?.frames ?? []).toEqual([])
    expect(overrides()?.hiddenIds).toEqual(['note'])
    expect(toasts().at(-1)).toBe('Text hidden on pages 2–3')
  })

  it('Hide leaves another pick alone', () => {
    const id = overrideItem('s2', itemOf('note'))
    actOnItem(menuOf('head'), 'hide')
    expect(currentPicks('s2')).toEqual([id])
    expect(toasts()).toEqual(['Running head hidden on pages 2–3'])
  })

  it('Reset to master: the copy goes, the master’s item is back, the pick lets go', () => {
    const id = overrideItem('s2', itemOf('head'))
    actOnItem(menuOf(id ?? ''), 'reset')
    expect(overrides()).toBeUndefined()
    expect(currentPicks('s2')).toEqual([])
    expect(itemOf('head').own).toBe(false)
  })

  it('Reset of an unpicked copy leaves the pick', () => {
    const note = overrideItem('s2', itemOf('note'))
    const head = overrideItem('s2', itemOf('head'))
    actOnItem(menuOf(note ?? ''), 'reset')
    expect(currentPicks('s2')).toEqual([head])
  })

  it('Edit text closes the menu and changes nothing of the book', () => {
    const { result } = renderHook(() => useItemMenu())
    overrideItem('s2', itemOf('head'))
    const before = book()
    act(() => {
      openItemMenu('s2', itemOf(overrides()?.frames?.[0]?.id ?? ''), 1, 1)
    })
    act(() => {
      actOnItem(menuOf(overrides()?.frames?.[0]?.id ?? ''), 'edit')
    })
    expect(result.current).toBeNull()
    expect(book()).toBe(before)
  })

  it('a spread with no master: Hide says nothing', () => {
    seed(
      run(masterBook(), {
        type: 'setSpreadParent',
        spreadId: 's2',
        parentId: null,
      }),
    )
    const item: ItemBox = {
      id: 'note',
      parentItemId: 'note',
      thing: 'text',
      side: 'l',
      rect: { x: 0, y: 0, width: 1, height: 1 },
      rotation: 0,
      own: false,
    }
    actOnItem({ spreadId: 's2', item, kind: 'master', x: 0, y: 0 }, 'hide')
    expect(toasts()).toEqual([])
  })
})

describe('sayWhence', () => {
  it('a click says where the item comes from; a new sentence is a new one', () => {
    const { result } = renderHook(() => useSaid())
    act(() => {
      sayWhence('s2')
    })
    expect(result.current).toMatchObject({
      lead: 'Right-click to change this on the spread. It comes from ',
      bold: 'master A',
      tail: '',
    })
    const first = result.current?.id
    act(() => {
      sayWhence('s2')
    })
    expect(result.current?.id).not.toBe(first)
    act(() => {
      unsay()
    })
    expect(result.current).toBeNull()
  })

  it('says nothing on a spread with no master', () => {
    const { result } = renderHook(() => useSaid())
    act(() => {
      sayWhence('nope')
    })
    expect(result.current).toBeNull()
  })
})

describe('changedItem', () => {
  it('finds the spread’s copy by its id; none for a master’s own item, another id or a spread with no master', () => {
    seed(
      run(
        masterBook(),
        {
          type: 'overrideParentFrame',
          spreadId: 's2',
          parentFrameId: 'head',
          id: 'c1',
        },
        {
          type: 'overrideParentFrame',
          spreadId: 's2',
          parentFrameId: 'note',
          id: 'c2',
        },
      ),
    )
    expect(changedItem('s2', 'c2')?.parentItemId).toBe('note')
    expect(changedItem('s2', 'c1')?.parentItemId).toBe('head')
    expect(changedItem('s2', 'parent-1-pn-l')).toBeUndefined()
    expect(changedItem('s2', 'gone')).toBeUndefined()
    expect(changedItem('nope', 'c2')).toBeUndefined()
  })
})
