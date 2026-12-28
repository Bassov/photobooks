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
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { suspendEditorKeys } from '../../../../editor/editorKeysGate'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import { choose, currentPicks } from '../../design/select/usePress'
import { open, resetView } from '../../state/view'
import { clearToasts, editorToasts } from '../../state/toasts'
import { showChange } from './changes'
import { ItemsLayer } from './ItemsLayer'
import { closeItemMenu, unsay, useSaid } from './useItemMenu'
import { HEAD, NOTE, masterBook, run } from './testing/itemsBook'

function need<T>(value: T | null | undefined): T {
  if (value === undefined || value === null) throw new Error('missing')
  return value
}

/** The layer's box on the screen: 2 px per mm (the spread is 400 × 150 mm), 40 px in from the left, 30 down. */
const LEFT = 40
const TOP = 30
const PX = 2
/** A point in spread mm as the pointer's client px. */
const at = (x: number, y: number) => ({
  clientX: LEFT + x * PX,
  clientY: TOP + y * PX,
})
const forced = { button: 0, ctrlKey: true, shiftKey: true }

const book = () => getBookStoreSnapshot().book
const copies = () =>
  book().spreads.find((s) => s.id === 's2')?.parentOverrides?.frames ?? []
const copyRect = () => need(copies()[0]).rect

function seed(next = masterBook()): void {
  resetBookStore({
    book: next,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s2')
  })
}

const withCopy = (parentFrameId: string, id = 'c1') =>
  run(masterBook(), {
    type: 'overrideParentFrame',
    spreadId: 's2',
    parentFrameId,
    id,
  })

/** The layer as Design holds it: in the table, the stage beside its selection host. */
function mount(tool?: string) {
  const view = render(
    <div className="pk-table">
      <div
        className="pk-design-table"
        {...(tool === undefined ? {} : { 'data-tool': tool })}
      >
        <div className="pk-design-stage">
          <div className="pk-design-over" />
          <ItemsLayer />
        </div>
      </div>
    </div>,
  )
  const layer = need(view.container.querySelector('.po-master-items'))
  const table = need(view.container.querySelector('.pk-design-table'))
  const stage = need(view.container.querySelector('.pk-design-stage'))
  const item = (id: string) =>
    need(layer.querySelector<HTMLElement>(`[data-item="${id}"]`))
  return { ...view, layer, table, stage, item }
}

const tags = (layer: Element) =>
  [...layer.querySelectorAll('.pk-master-tag')].map((t) => t.textContent)

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: LEFT, y: TOP, width: 400 * PX, height: 150 * PX }),
  )
  seed()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  act(() => {
    closeItemMenu()
    unsay()
    clearToasts()
    resetFrameSelection()
    resetView()
  })
})

describe('ItemsLayer: the items', () => {
  it('draws the master’s items without words at the engine’s boxes, each tagged with its letter', () => {
    const { layer, item } = mount()
    expect(
      [...layer.querySelectorAll('[data-item]')].map((n) =>
        n.getAttribute('data-item'),
      ),
    ).toEqual(['head', 'note', 'parent-1-pn-l', 'parent-1-pn-r'])
    const head = item('head')
    const pct = (v: string) => Number.parseFloat(v)
    expect(head.style.width.endsWith('%')).toBe(true)
    expect(pct(head.style.left)).toBeCloseTo((HEAD.x / 400) * 100, 3)
    expect(pct(head.style.top)).toBeCloseTo((HEAD.y / 150) * 100, 3)
    expect(pct(head.style.width)).toBeCloseTo((HEAD.width / 400) * 100, 3)
    expect(pct(head.style.height)).toBeCloseTo((HEAD.height / 150) * 100, 3)
    expect(head.getAttribute('data-kind')).toBe('head')
    expect(item('parent-1-pn-l').getAttribute('data-kind')).toBe('number')
    expect(item('note').getAttribute('data-side')).toBe('l')
    expect(tags(layer)).toEqual(['A', 'A', 'A', 'A'])
    expect(head.querySelector('[data-words="off"]')?.textContent).toBe('')
  })

  it('the Master section’s row shown draws its item’s line: the copy for a changed one', () => {
    seed(withCopy('note'))
    const { item } = mount()
    const look = (id: string) => item(id).getAttribute('data-look')
    expect(look('c1')).toBeNull()
    act(() => {
      showChange('s2', 'note')
    })
    expect(look('c1')).toBe('hover')
    expect(look('head')).toBeNull()
    act(() => {
      showChange('s3', 'head')
    })
    expect(look('head')).toBeNull()
    act(() => {
      showChange('s3', null)
    })
  })

  it('a turned item turns; a spread with no master draws nothing', () => {
    const turned = withCopy('note')
    seed({
      ...turned,
      spreads: turned.spreads.map((s) =>
        s.id === 's2' && s.parentOverrides
          ? {
              ...s,
              parentOverrides: {
                ...s.parentOverrides,
                frames: (s.parentOverrides.frames ?? []).map((f) => ({
                  ...f,
                  rotationDeg: 30,
                })),
              },
            }
          : s,
      ),
    })
    const { item, unmount } = mount()
    expect(item('c1').style.rotate).toBe('30deg')
    expect(item('head').style.rotate).toBe('')
    unmount()
    seed(
      run(masterBook(), {
        type: 'setSpreadParent',
        spreadId: 's2',
        parentId: null,
      }),
    )
    expect(render(<ItemsLayer />).container.innerHTML).toBe('')
  })

  it('two copies picked: neither is spelled out', () => {
    seed(
      run(withCopy('head'), {
        type: 'overrideParentFrame',
        spreadId: 's2',
        parentFrameId: 'note',
        id: 'c2',
      }),
    )
    const { layer } = mount()
    act(() => {
      choose('s2', ['c1', 'c2'])
    })
    expect(tags(layer)).toEqual(['A', 'A', 'A', 'A'])
    act(() => {
      choose('s2', ['c2'])
    })
    expect(tags(layer)).toContain('changed from master A')
  })
})

describe('ItemsLayer: the status line', () => {
  it('a click picks nothing and the status line over the table says where it comes from, for 2.5 s', () => {
    vi.useFakeTimers()
    const { item, container } = mount()
    fireEvent.click(item('head'))
    expect(currentPicks('s2')).toEqual([])
    const line = need(container.querySelector('.pk-table > .pk-table-status'))
    expect(line.textContent).toBe(
      'Right-click to change this on the spread. It comes from master A',
    )
    expect(line.querySelector('b')?.textContent).toBe('master A')
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    // a second click starts the 2.5 s again
    fireEvent.click(item('head'))
    act(() => {
      vi.advanceTimersByTime(2499)
    })
    expect(container.querySelector('.pk-table-status')).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(container.querySelector('.pk-table-status')).toBeNull()
  })

  it('outside a table it says nothing; the layer gone, its sentence goes', () => {
    const said = renderHook(() => useSaid())
    const { container, unmount } = render(
      <div className="pk-design-table">
        <ItemsLayer />
      </div>,
    )
    fireEvent.click(need(container.querySelector('[data-item="head"]')))
    expect(said.result.current).not.toBeNull()
    expect(document.querySelector('.pk-table-status')).toBeNull()
    act(() => {
      unmount()
    })
    expect(said.result.current).toBeNull()
  })
})

describe('ItemsLayer: the menu', () => {
  it('a right click opens the master’s menu; Hide hides it, the toast has Undo', async () => {
    const { item, layer } = mount()
    fireEvent.contextMenu(item('parent-1-pn-l'), { clientX: 30, clientY: 40 })
    const menu = await screen.findByRole('menu', { name: 'Master item' })
    expect(menu.getAttribute('data-item-menu')).toBe('master')
    const point = need(document.querySelector<HTMLElement>('.po-item-menu-at'))
    expect([point.style.left, point.style.top]).toEqual(['30px', '40px'])
    expect(screen.getAllByRole('menuitem').map((r) => r.textContent)).toEqual([
      'Override on this spread',
      'Hide on this spread',
    ])
    expect(menu.querySelectorAll('[role="separator"]')).toHaveLength(0)
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Hide on this spread' }),
    )
    expect(layer.querySelector('[data-item="parent-1-pn-l"]')).toBeNull()
    expect(editorToasts.visible.map((t) => t.text)).toEqual([
      'Page number hidden on pages 2–3',
    ])
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('Override from the menu makes the spread’s copy, picked and tagged in full; Del and a press then take it', async () => {
    const { item, layer, table } = mount()
    fireEvent.contextMenu(item('head'), { clientX: 5, clientY: 5 })
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Override on this spread' }),
    )
    const id = need(copies()[0]).id
    const copy = item(id)
    expect(copy.hasAttribute('data-own')).toBe(true)
    expect(copy.hasAttribute('data-picked')).toBe(true)
    expect(copy.querySelector('.pk-master-tag')?.textContent).toBe(
      'changed from master A',
    )
    expect(layer.querySelector('[data-item="head"]')).toBeNull()
    const del = new KeyboardEvent('keydown', {
      key: 'Delete',
      cancelable: true,
    })
    window.dispatchEvent(del)
    expect(del.defaultPrevented).toBe(true)
    act(() => {
      choose('s2', [])
    })
    fireEvent.pointerDown(copy, { button: 0, ...at(HEAD.x + 1, HEAD.y + 1) })
    fireEvent.pointerUp(window)
    expect(currentPicks('s2')).toEqual([id])
    expect(table.isConnected).toBe(true)
  })

  it('Del on a picked copy deletes nothing; Shift F10 opens its changed menu at its middle', async () => {
    seed(withCopy('head'))
    mount()
    act(() => {
      choose('s2', ['c1'])
    })
    const later = vi.fn()
    window.addEventListener('keydown', later)
    const del = new KeyboardEvent('keydown', {
      key: 'Delete',
      cancelable: true,
    })
    window.dispatchEvent(del)
    expect(del.defaultPrevented).toBe(true)
    expect(later).not.toHaveBeenCalled()
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'F10', shiftKey: true }),
      )
    })
    const menu = await screen.findByRole('menu', { name: 'Changed item' })
    expect(menu.getAttribute('data-item-menu')).toBe('changed')
    expect(screen.getAllByRole('menuitem').map((r) => r.textContent)).toEqual([
      'Edit textEnter',
      'Reset to master',
      'Hide on this spread',
    ])
    expect(menu.querySelectorAll('[role="separator"]')).toHaveLength(1)
    const point = need(document.querySelector<HTMLElement>('.po-item-menu-at'))
    expect([point.style.left, point.style.top]).toEqual([
      `${String(LEFT + 200 * PX)}px`,
      `${String(TOP + 75 * PX)}px`,
    ])
    window.removeEventListener('keydown', later)
  })

  it('under a screen over the editor Del and Shift F10 on a picked copy are left', () => {
    seed(withCopy('head'))
    mount()
    act(() => {
      choose('s2', ['c1'])
    })
    const resume = suspendEditorKeys()
    const del = new KeyboardEvent('keydown', {
      key: 'Delete',
      cancelable: true,
    })
    window.dispatchEvent(del)
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'F10', shiftKey: true }),
      )
    })
    resume()
    expect(del.defaultPrevented).toBe(false)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('Del with a master’s item only under the pointer is the editor’s', () => {
    seed(withCopy('head'))
    const { item } = mount()
    fireEvent.pointerOver(item('note'))
    const del = new KeyboardEvent('keydown', {
      key: 'Delete',
      cancelable: true,
    })
    window.dispatchEvent(del)
    expect(del.defaultPrevented).toBe(false)
  })

  it('the menu key opens the menu of the master’s item under the pointer; keys in a field are the field’s', async () => {
    const { item, layer } = mount()
    const input = document.createElement('input')
    document.body.append(input)
    fireEvent.pointerOver(item('note'))
    const typed = new KeyboardEvent('keydown', {
      key: 'ContextMenu',
      bubbles: true,
      cancelable: true,
    })
    input.dispatchEvent(typed)
    expect(typed.defaultPrevented).toBe(false)
    input.remove()
    fireEvent.pointerLeave(layer)
    const away = new KeyboardEvent('keydown', {
      key: 'ContextMenu',
      cancelable: true,
    })
    window.dispatchEvent(away)
    expect(away.defaultPrevented).toBe(false)
    // over the layer but on no item
    fireEvent.pointerOver(layer)
    window.dispatchEvent(away)
    expect(away.defaultPrevented).toBe(false)
    fireEvent.pointerOver(item('note'))
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu' }))
    })
    expect(
      (await screen.findByRole('menu')).getAttribute('data-item-menu'),
    ).toBe('master')
  })

  it('a right click on a copy picks it and opens its changed menu; a double click changes nothing of the book', async () => {
    seed(withCopy('head'))
    const { item } = mount()
    const before = book()
    fireEvent.doubleClick(item('c1'))
    expect(book()).toBe(before)
    fireEvent.contextMenu(item('c1'), { clientX: 7, clientY: 9 })
    expect(currentPicks('s2')).toEqual(['c1'])
    expect(
      (await screen.findByRole('menu')).getAttribute('data-item-menu'),
    ).toBe('changed')
  })

  it('Escape closes the menu', async () => {
    const { item } = mount()
    fireEvent.contextMenu(item('head'))
    const menu = await screen.findByRole('menu')
    fireEvent.keyDown(menu, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
  })
})

describe('ItemsLayer: the press', () => {
  it('Ctrl Shift press overrides the item under the pointer and moves it in one gesture, one step', () => {
    const { table, stage } = mount()
    const below = vi.fn()
    stage.addEventListener('pointerdown', below)
    expect(
      fireEvent.pointerDown(table, {
        ...forced,
        ...at(NOTE.x + 5, NOTE.y + 5),
      }),
    ).toBe(false)
    expect(below).not.toHaveBeenCalled()
    const copy = need(copies()[0])
    expect(copy.overridesId).toBe('note')
    expect(currentPicks('s2')).toEqual([copy.id])
    // under 3 px it stays
    fireEvent.pointerMove(window, at(NOTE.x + 6, NOTE.y + 5))
    expect(copyRect().x).toBe(NOTE.x)
    fireEvent.pointerMove(window, at(NOTE.x + 15, NOTE.y + 9))
    expect(copyRect()).toMatchObject({ x: NOTE.x + 10, y: NOTE.y + 4 })
    // the same point again changes nothing
    const still = book()
    fireEvent.pointerMove(window, at(NOTE.x + 15, NOTE.y + 9))
    expect(book()).toBe(still)
    // back within 3 px of the start it still follows
    fireEvent.pointerMove(window, at(NOTE.x + 5.5, NOTE.y + 5))
    expect(copyRect()).toMatchObject({ x: NOTE.x + 0.5, y: NOTE.y })
    fireEvent.pointerCancel(window)
    fireEvent.pointerMove(window, at(NOTE.x + 99, NOTE.y))
    expect(copyRect().x).toBe(NOTE.x + 0.5)
    undoBook()
    expect(copyRect().x).toBe(NOTE.x)
  })

  it('Undo while a copy is held puts it back; the next pointer move carries it from there to under the pointer', () => {
    const { table } = mount()
    fireEvent.pointerDown(table, { ...forced, ...at(NOTE.x + 5, NOTE.y + 5) })
    fireEvent.pointerMove(window, at(NOTE.x + 25, NOTE.y + 5))
    expect(copyRect().x).toBe(NOTE.x + 20)
    undoBook()
    expect(copyRect().x).toBe(NOTE.x)
    fireEvent.pointerMove(window, at(NOTE.x + 27, NOTE.y + 5))
    fireEvent.pointerUp(window)
    // 22 mm from the press, not 2 mm (the step since the last event)
    expect(copyRect()).toMatchObject({ x: NOTE.x + 22, y: NOTE.y })
  })

  it('Undo right after a Ctrl Shift press takes the copy back; the drag then writes nothing', () => {
    const { table } = mount()
    fireEvent.pointerDown(table, { ...forced, ...at(NOTE.x + 5, NOTE.y + 5) })
    expect(copies()).toHaveLength(1)
    undoBook()
    expect(copies()).toHaveLength(0)
    const gone = book()
    fireEvent.pointerMove(window, at(NOTE.x + 25, NOTE.y + 5))
    fireEvent.pointerUp(window)
    expect(book()).toBe(gone)
  })

  it('a move of exactly 3 px is a drag', () => {
    const { table } = mount()
    fireEvent.pointerDown(table, { ...forced, ...at(NOTE.x + 5, NOTE.y + 5) })
    fireEvent.pointerMove(window, {
      clientX: at(NOTE.x + 5, 0).clientX + 3,
      clientY: at(0, NOTE.y + 5).clientY,
    })
    fireEvent.pointerUp(window)
    expect(copyRect().x).toBe(NOTE.x + 1.5)
  })

  it('a press on a copy picks it and moves it; Ctrl Shift on a copy takes it, not its master’s item', () => {
    seed(withCopy('head'))
    const { item, table } = mount()
    fireEvent.pointerDown(item('c1'), {
      button: 0,
      ...at(HEAD.x + 1, HEAD.y + 1),
    })
    expect(currentPicks('s2')).toEqual(['c1'])
    fireEvent.pointerMove(window, at(HEAD.x + 1, HEAD.y + 6))
    fireEvent.pointerUp(window)
    expect(copyRect().y).toBe(HEAD.y + 5)
    act(() => {
      choose('s2', [])
    })
    fireEvent.pointerDown(table, {
      button: 0,
      metaKey: true,
      shiftKey: true,
      ...at(HEAD.x + 1, HEAD.y + 6),
    })
    fireEvent.pointerUp(window)
    expect(copies().map((c) => c.id)).toEqual(['c1'])
    expect(currentPicks('s2')).toEqual(['c1'])
  })

  it('a plain press off the copies, a press with Ctrl or Shift alone, elsewhere, a right button or another tool is Design’s', () => {
    seed(withCopy('head'))
    const { table, item, unmount } = mount()
    const onNote = at(NOTE.x + 1, NOTE.y + 1)
    expect(fireEvent.pointerDown(table, { button: 0, ...onNote })).toBe(true)
    fireEvent.pointerDown(table, { button: 0, ctrlKey: true, ...onNote })
    fireEvent.pointerDown(table, { button: 0, shiftKey: true, ...onNote })
    fireEvent.pointerDown(table, { ...forced, ...at(150, 50) })
    fireEvent.pointerDown(table, { ...forced, button: 2, ...onNote })
    fireEvent.pointerDown(item('note'), { button: 0, ...onNote })
    expect(copies().map((c) => c.id)).toEqual(['c1'])
    expect(currentPicks('s2')).toEqual([])
    unmount()
    const other = mount('text')
    fireEvent.pointerDown(other.table, { ...forced, ...onNote })
    expect(copies().map((c) => c.id)).toEqual(['c1'])
  })
})
