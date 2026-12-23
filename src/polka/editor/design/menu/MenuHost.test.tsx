import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import {
  resetEditorToolForTests,
  setEditorTool,
} from '../../../../editor/editorToolStore'
import { suspendEditorKeys } from '../../../../editor/editorKeysGate'
import { resetFrameClipboard } from '../../../../editor/frameClipboard'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import { open, resetView } from '../../state/view'
import { choose, currentPicks } from '../select/usePress'
import { cropIn } from '../state/crop'
import { hold, letGo } from '../state/held'
import { stopTyping, typeIn } from '../state/typing'
import { Menu } from '../slots/Menu'

const frames = [
  makeFrame({ id: 'a', assetId: 'asset-a', z: 1 }),
  makeFrame({ id: 'b', z: 2 }),
  makeFrame({ id: 'c', assetId: 'asset-c', fit: 'fit', z: 3 }),
]

const frameOf = (id: string) =>
  getBookStoreSnapshot().book.spreads[1]?.frames.find((f) => f.id === id)

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

/** The kit's table as Design draws it: frames in the view, the menu's slot inside. */
function Table() {
  return (
    <div className="pk-design-table" tabIndex={0}>
      <div className="pk-table-view">
        {frames.map((f) => (
          <div key={f.id} className="pk-design-frame" data-frame={f.id} />
        ))}
        <div className="pk-off" />
      </div>
      <textarea aria-label="Words" />
      <Menu />
    </div>
  )
}

const frameEl = (id: string) =>
  need(
    document.querySelector<HTMLElement>(`.pk-design-frame[data-frame="${id}"]`),
  )
const menu = () => screen.queryByRole('menu', { name: 'Frame' })
/** The rows' words without their keys. */
const rows = () =>
  screen.getAllByRole('menuitem').map((el) => {
    // the keys stand last in the row
    const keys = [...el.querySelectorAll('kbd')]
      .map((k) => k.textContent)
      .join('')
    return el.textContent.slice(0, el.textContent.length - keys.length).trim()
  })

/** A right click; whether the browser's own menu was kept off. */
function rightClick(el: Element): boolean {
  let prevented = false
  act(() => {
    prevented = !fireEvent.contextMenu(el, { clientX: 40, clientY: 50 })
  })
  return prevented
}

function key(init: KeyboardEventInit, target: EventTarget = document.body) {
  const e = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  })
  act(() => {
    target.dispatchEvent(e)
  })
  return e.defaultPrevented
}

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      spreads: [
        // another spread first, with a locked frame of the same id: the menu reads the open spread's
        makeSpread({
          id: 's0',
          frames: [makeFrame({ id: 'a', assetId: 'asset-a', locked: true })],
        }),
        // `d` is in the book but not drawn on the table
        makeSpread({ id: 's1', frames: [...frames, makeFrame({ id: 'd' })] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  open('s1')
  render(<Table />)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  letGo()
  cropIn(null)
  stopTyping()
  resetEditorToolForTests()
  resetFrameClipboard()
  resetFrameSelection()
  resetView()
  resetBookStore()
})

describe('a right click', () => {
  it('on a frame opens the photo frame’s menu with it picked, the browser’s menu off', () => {
    expect(rightClick(frameEl('a'))).toBe(true)
    expect(menu()).not.toBeNull()
    expect(currentPicks('s1')).toEqual(['a'])
    expect(rows()[0]).toBe('Replace photo…')
    expect(rows()).toContain('Fit photo to frame')
    expect(rows()).toContain('Lock')
  })

  it('stands the menu at the pointer', () => {
    rightClick(frameEl('a'))
    const point = need(document.querySelector<HTMLElement>('.pk-frame-menu-at'))
    expect(point.style.left).toBe('40px')
    expect(point.style.top).toBe('50px')
  })

  it('on a fitted photo offers Fill frame; on an empty frame Place photo…', () => {
    rightClick(frameEl('c'))
    expect(rows()).toContain('Fill frame')
    act(() => {
      fireEvent.keyDown(need(menu()), { key: 'Escape' })
    })
    rightClick(frameEl('b'))
    expect(rows()[0]).toBe('Place photo…')
  })

  it('on a picked frame keeps every picked frame: one menu for several', () => {
    act(() => {
      choose('s1', ['a', 'b'])
    })
    rightClick(frameEl('b'))
    expect(currentPicks('s1')).toEqual(['a', 'b'])
    expect(rows()).toContain('Delete 2 frames')
  })

  it('on the table off the frames keeps the browser’s menu off and opens none', () => {
    expect(rightClick(need(document.querySelector('.pk-off')))).toBe(true)
    expect(menu()).toBeNull()
    expect(currentPicks('s1')).toEqual([])
  })

  it('outside the view is the browser’s', () => {
    expect(rightClick(need(document.querySelector('.pk-design-table')))).toBe(
      false,
    )
    expect(menu()).toBeNull()
  })

  it('opens nothing with another tool or while the frames are busy', () => {
    act(() => {
      setEditorTool('frame')
    })
    rightClick(frameEl('a'))
    expect(menu()).toBeNull()
    act(() => {
      setEditorTool('select')
      hold({ kind: 'move', snap: null, carried: [] })
    })
    rightClick(frameEl('a'))
    expect(menu()).toBeNull()
    act(() => {
      letGo()
      cropIn('a')
    })
    rightClick(frameEl('a'))
    expect(menu()).toBeNull()
    act(() => {
      cropIn(null)
      typeIn({ frameId: 'a', at: 0, from: 0, key: 'k' })
    })
    rightClick(frameEl('a'))
    expect(menu()).toBeNull()
    expect(currentPicks('s1')).toEqual([])
  })
})

describe('the keys', () => {
  it('Shift F10 and the menu key open it on the picked frames', () => {
    expect(key({ key: 'F10', shiftKey: true })).toBe(false)
    expect(menu()).toBeNull()
    act(() => {
      choose('s1', ['a'])
    })
    expect(key({ key: 'F10', shiftKey: true })).toBe(true)
    expect(menu()).not.toBeNull()
    act(() => {
      fireEvent.keyDown(need(menu()), { key: 'Escape' })
    })
    expect(menu()).toBeNull()
    expect(currentPicks('s1')).toEqual(['a'])
    expect(key({ key: 'ContextMenu' }, frameEl('a'))).toBe(true)
    expect(menu()).not.toBeNull()
  })

  it('other chords, a field or a held gesture open nothing', () => {
    act(() => {
      choose('s1', ['a'])
    })
    expect(key({ key: 'F10' })).toBe(false)
    expect(key({ key: 'F10', shiftKey: true, ctrlKey: true })).toBe(false)
    expect(key({ key: 'F10', shiftKey: true, metaKey: true })).toBe(false)
    expect(key({ key: 'F10', shiftKey: true, altKey: true })).toBe(false)
    expect(key({ key: 'ContextMenu', shiftKey: true })).toBe(false)
    // a field on the table keeps its keys
    expect(
      key({ key: 'F10', shiftKey: true }, screen.getByLabelText('Words')),
    ).toBe(false)
    const panel = document.createElement('div')
    document.body.append(panel)
    expect(key({ key: 'F10', shiftKey: true }, panel)).toBe(false)
    panel.remove()
    act(() => {
      hold({ kind: 'move', snap: null, carried: [] })
    })
    expect(key({ key: 'F10', shiftKey: true })).toBe(false)
    expect(menu()).toBeNull()
  })

  it('under a screen over the editor Shift F10 opens nothing', () => {
    act(() => {
      choose('s1', ['a'])
    })
    const resume = suspendEditorKeys()
    expect(key({ key: 'F10', shiftKey: true })).toBe(false)
    resume()
    expect(menu()).toBeNull()
  })

  it('a key some other handler took opens nothing', () => {
    act(() => {
      choose('s1', ['a'])
    })
    const e = new KeyboardEvent('keydown', {
      key: 'F10',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    })
    e.preventDefault()
    act(() => {
      document.body.dispatchEvent(e)
    })
    expect(menu()).toBeNull()
  })
})

describe('a row', () => {
  it('closes the menu and acts on the picked frames', () => {
    rightClick(frameEl('a'))
    act(() => {
      fireEvent.click(screen.getByRole('menuitem', { name: /^Lock/ }))
    })
    expect(menu()).toBeNull()
    expect(frameOf('a')?.locked).toBe(true)
    rightClick(frameEl('a'))
    expect(rows()).toContain('Unlock')
  })

  it('Paste is off until frames are copied', () => {
    const paste = () =>
      screen
        .getByRole('menuitem', { name: /^Paste/ })
        .getAttribute('aria-disabled')
    rightClick(frameEl('a'))
    expect(paste()).toBe('true')
    act(() => {
      fireEvent.click(screen.getByRole('menuitem', { name: /^Copy/ }))
    })
    rightClick(frameEl('a'))
    expect(paste()).toBeNull()
  })
})

describe('where it stands and where the focus goes', () => {
  const at = (left: number, bottom: number) => ({
    left,
    bottom,
    top: bottom - 10,
    right: left + 10,
    x: left,
    y: bottom - 10,
    width: 10,
    height: 10,
    toJSON: () => ({}),
  })

  it('opened by the keys: the picked frames’ lower left corner, whole px; frames not drawn are left out', () => {
    vi.spyOn(frameEl('a'), 'getBoundingClientRect').mockReturnValue(
      at(10.4, 30.6),
    )
    vi.spyOn(frameEl('c'), 'getBoundingClientRect').mockReturnValue(
      at(50, 80.6),
    )
    act(() => {
      choose('s1', ['a', 'c', 'd'])
    })
    key({ key: 'F10', shiftKey: true })
    const point = need(document.querySelector<HTMLElement>('.pk-frame-menu-at'))
    expect(point.style.left).toBe('10px')
    expect(point.style.top).toBe('81px')
  })

  it('opens nothing when none of the picked frames is drawn', () => {
    act(() => {
      choose('s1', ['d'])
    })
    expect(key({ key: 'F10', shiftKey: true })).toBe(true)
    expect(menu()).toBeNull()
  })

  it('closing gives the focus back to the table', async () => {
    const table = need(document.querySelector<HTMLElement>('.pk-design-table'))
    const focus = vi.spyOn(table, 'focus')
    rightClick(frameEl('a'))
    act(() => {
      fireEvent.keyDown(need(menu()), { key: 'Escape' })
    })
    await act(
      () =>
        new Promise<void>((done) => {
          requestAnimationFrame(() => {
            done()
          })
        }),
    )
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(document.activeElement).toBe(table)
  })
})
