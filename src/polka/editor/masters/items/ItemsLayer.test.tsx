import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import { choose, currentPicks } from '../../design/select/usePress'
import { open, resetView } from '../../state/view'
import { clearToasts, editorToasts } from '../../state/toasts'
import { ItemsLayer } from './ItemsLayer'
import { closeItemMenu, unsay } from './useItemMenu'
import { HEAD, NOTE, masterBook, run } from './testing/itemsBook'

function need<T>(value: T | null | undefined): T {
  if (value === undefined || value === null) throw new Error('missing')
  return value
}

const copies = () =>
  getBookStoreSnapshot().book.spreads.find((s) => s.id === 's2')
    ?.parentOverrides?.frames ?? []

function seed(book = masterBook()): void {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s2')
  })
}

/** The layer as Design holds it: in the table, the stage beside its selection host; 1 px per mm (400 × 150). */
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
  const item = (id: string) =>
    need(layer.querySelector<HTMLElement>(`[data-item="${id}"]`))
  return { ...view, layer, table, item }
}

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 150 }),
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

describe('ItemsLayer', () => {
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
    expect(head.querySelector('.pk-master-tag')?.textContent).toBe('A')
    expect(head.querySelector('[data-words="off"]')?.textContent).toBe('')
  })

  it('a turned item turns; a spread with no master draws nothing', () => {
    const turned = run(masterBook(), {
      type: 'overrideParentFrame',
      spreadId: 's2',
      parentFrameId: 'note',
      id: 'c1',
    })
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
      vi.advanceTimersByTime(2499)
    })
    expect(container.querySelector('.pk-table-status')).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(container.querySelector('.pk-table-status')).toBeNull()
  })

  it('a right click opens the master’s menu; Hide hides it, the toast has Undo', async () => {
    const { item, layer } = mount()
    fireEvent.contextMenu(item('parent-1-pn-l'), { clientX: 30, clientY: 40 })
    const menu = await screen.findByRole('menu', { name: 'Master item' })
    expect(menu.getAttribute('data-item-menu')).toBe('master')
    const at = need(document.querySelector<HTMLElement>('.po-item-menu-at'))
    expect([at.style.left, at.style.top]).toEqual(['30px', '40px'])
    expect(screen.getAllByRole('menuitem').map((r) => r.textContent)).toEqual([
      'Override on this spread',
      'Hide on this spread',
    ])
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Hide on this spread' }),
    )
    expect(layer.querySelector('[data-item="parent-1-pn-l"]')).toBeNull()
    expect(editorToasts.visible.map((t) => t.text)).toEqual([
      'Page number hidden on pages 2–3',
    ])
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('Override from the menu makes the spread’s copy, picked and tagged in full', async () => {
    const { item, layer } = mount()
    fireEvent.contextMenu(item('head'), { clientX: 5, clientY: 5 })
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Override on this spread' }),
    )
    const id = need(copies()[0]).id
    const copy = need(layer.querySelector(`[data-item="${id}"]`))
    expect(copy.hasAttribute('data-own')).toBe(true)
    expect(copy.hasAttribute('data-picked')).toBe(true)
    expect(copy.querySelector('.pk-master-tag')?.textContent).toBe(
      'changed from master A',
    )
    expect(layer.querySelector('[data-item="head"]')).toBeNull()
  })

  it('Ctrl Shift press overrides the item under the pointer and moves it in one gesture, one step', () => {
    const { table } = mount()
    fireEvent.pointerDown(table, {
      button: 0,
      ctrlKey: true,
      shiftKey: true,
      clientX: NOTE.x + 5,
      clientY: NOTE.y + 5,
    })
    const copy = need(copies()[0])
    expect(copy.overridesId).toBe('note')
    expect(currentPicks('s2')).toEqual([copy.id])
    // under 3 px it stays
    fireEvent.pointerMove(window, { clientX: NOTE.x + 7, clientY: NOTE.y + 5 })
    expect(need(copies()[0]).rect.x).toBe(NOTE.x)
    fireEvent.pointerMove(window, { clientX: NOTE.x + 15, clientY: NOTE.y + 9 })
    fireEvent.pointerMove(window, { clientX: NOTE.x + 15, clientY: NOTE.y + 9 })
    fireEvent.pointerUp(window)
    fireEvent.pointerMove(window, { clientX: NOTE.x + 99, clientY: NOTE.y })
    expect(need(copies()[0]).rect).toMatchObject({
      x: NOTE.x + 10,
      y: NOTE.y + 4,
    })
    undoBook()
    expect(need(copies()[0]).rect.x).toBe(NOTE.x)
  })

  it('a press on a copy picks it and moves it; Ctrl Shift on a copy takes it, not its master’s item', () => {
    seed(
      run(masterBook(), {
        type: 'overrideParentFrame',
        spreadId: 's2',
        parentFrameId: 'head',
        id: 'c1',
      }),
    )
    const { item, table } = mount()
    fireEvent.pointerDown(item('c1'), {
      button: 0,
      clientX: HEAD.x + 1,
      clientY: HEAD.y + 1,
    })
    expect(currentPicks('s2')).toEqual(['c1'])
    fireEvent.pointerMove(window, { clientX: HEAD.x + 1, clientY: HEAD.y + 6 })
    fireEvent.pointerUp(window)
    expect(need(copies()[0]).rect.y).toBe(HEAD.y + 5)
    act(() => {
      choose('s2', [])
    })
    fireEvent.pointerDown(table, {
      button: 0,
      metaKey: true,
      shiftKey: true,
      clientX: HEAD.x + 1,
      clientY: HEAD.y + 6,
    })
    fireEvent.pointerUp(window)
    expect(copies().map((c) => c.id)).toEqual(['c1'])
    expect(currentPicks('s2')).toEqual(['c1'])
  })

  it('a press elsewhere, a right button, or another tool is Design’s', () => {
    const { table, item, unmount } = mount()
    fireEvent.pointerDown(table, {
      button: 0,
      ctrlKey: true,
      shiftKey: true,
      clientX: 150,
      clientY: 50,
    })
    fireEvent.pointerDown(table, {
      button: 2,
      ctrlKey: true,
      shiftKey: true,
      clientX: NOTE.x + 1,
      clientY: NOTE.y + 1,
    })
    fireEvent.pointerDown(item('note'), { button: 0 })
    expect(copies()).toEqual([])
    unmount()
    const other = mount('text')
    fireEvent.pointerDown(other.table, {
      button: 0,
      ctrlKey: true,
      shiftKey: true,
      clientX: NOTE.x + 1,
      clientY: NOTE.y + 1,
    })
    expect(copies()).toEqual([])
  })

  it('Del on a picked copy deletes nothing; Shift F10 opens its changed menu at its middle', async () => {
    seed(
      run(masterBook(), {
        type: 'overrideParentFrame',
        spreadId: 's2',
        parentFrameId: 'head',
        id: 'c1',
      }),
    )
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
    const at = need(document.querySelector<HTMLElement>('.po-item-menu-at'))
    expect([at.style.left, at.style.top]).toEqual(['200px', '75px'])
    window.removeEventListener('keydown', later)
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
    fireEvent.pointerOver(item('note'))
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu' }))
    })
    expect(
      (await screen.findByRole('menu')).getAttribute('data-item-menu'),
    ).toBe('master')
  })

  it('Escape closes the menu', async () => {
    const { item } = mount()
    fireEvent.contextMenu(item('head'))
    const menu = await screen.findByRole('menu')
    fireEvent.keyDown(menu, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
