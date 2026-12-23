import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import type React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import * as bookStore from '../../../editor/bookStore'
import { resetBookStore } from '../../../editor/bookStore'
import { editorKeysSuspended } from '../../../editor/editorKeysGate'
import { back, getView, open, resetView } from '../state/view'
import { Sheet } from '../slots/Sheet'
import { resetSheetForTests, toggleSheet } from './useSheet'

/** Page 1, a pair, the last page, each with a photo. */
const book = makeBook({
  settings: { trim: { widthMm: 280, heightMm: 210 } },
  assets: { a: { widthPx: 300, heightPx: 200 } },
  gallery: ['a'],
  spreads: ['s0', 's1', 's2'].map((id) =>
    makeSpread({
      id,
      templateId: 'one-per-page',
      frames: [
        makeFrame({
          id: `${id}-f`,
          assetId: 'a',
          rect: { x: 20, y: 20, width: 100, height: 80 },
        }),
      ],
    }),
  ),
})

/** The kit bar's button as `SpreadBar` draws it, and one that is not it. */
function Bar() {
  return (
    <div className="pk-spreadbar">
      <button type="button">Shuffle</button>
      <button type="button">
        <span>All layouts</span>
      </button>
    </div>
  )
}

function need<T>(value: T | null | undefined): T {
  if (value == null) throw new Error('missing')
  return value
}

const allLayouts = () => screen.getByRole('button', { name: 'All layouts' })
const sheet = () => screen.queryByRole('complementary', { name: 'Layouts' })

beforeEach(() => {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  open('s1')
})

afterEach(() => {
  cleanup()
  resetSheetForTests()
  resetView()
  resetBookStore()
})

describe('SheetHost: the bar’s All layouts', () => {
  it('a click opens the sheet beside the table and presses the button; a second closes it', () => {
    render(
      <>
        <Bar />
        <Sheet />
      </>,
    )
    expect(sheet()).toBeNull()
    expect(allLayouts().getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(within(allLayouts()).getByText('All layouts'))
    expect(sheet()).not.toBeNull()
    expect(allLayouts().getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(allLayouts())
    expect(sheet()).toBeNull()
    expect(allLayouts().getAttribute('aria-pressed')).toBe('false')
  })

  it('Enter and Space toggle it from the keyboard; other keys and other buttons do not', () => {
    render(
      <>
        <Bar />
        <button type="button">All layouts</button>
        <Sheet />
      </>,
    )
    const [inBar, outside] = screen
      .getAllByRole('button', { name: 'All layouts' })
      .map((b) => need(b))
    fireEvent.keyUp(need(inBar), { key: 'a' })
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
    fireEvent.click(need(outside))
    fireEvent.click(document.body)
    expect(sheet()).toBeNull()
    fireEvent.keyUp(need(inBar), { key: 'Enter' })
    expect(sheet()).not.toBeNull()
    fireEvent.keyUp(need(inBar), { key: ' ' })
    expect(sheet()).toBeNull()
  })

  it('the sheet’s close button closes it and gives the focus back to All layouts', () => {
    render(
      <>
        <Bar />
        <Sheet />
      </>,
    )
    fireEvent.click(allLayouts())
    fireEvent.click(need(within(need(sheet())).getAllByRole('button')[0]))
    expect(sheet()).toBeNull()
    expect(document.activeElement).toBe(allLayouts())
  })

  it('a bar drawn after the press is marked on the next frame', async () => {
    const { rerender } = render(<Sheet />)
    act(() => {
      toggleSheet()
    })
    rerender(
      <>
        <Bar />
        <Sheet />
      </>,
    )
    await waitFor(() => {
      expect(allLayouts().getAttribute('aria-pressed')).toBe('true')
    })
  })

  it('no spread open (the whole book): no sheet, though it is on', () => {
    resetView()
    render(<Sheet />)
    act(() => {
      toggleSheet()
    })
    expect(sheet()).toBeNull()
    act(() => {
      open('s1')
    })
    expect(sheet()).not.toBeNull()
  })
})

describe('SheetHost: the editor’s keys with the sheet open', () => {
  const openSheet = () => {
    render(
      <>
        <Bar />
        <Sheet />
      </>,
    )
    fireEvent.click(allLayouts())
    return need(sheet())
  }
  const step = (target: Element, init: KeyboardEventInit) => {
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
  const undo = vi.spyOn(bookStore, 'undoBook')
  const redo = vi.spyOn(bookStore, 'redoBook')
  beforeEach(() => {
    undo.mockReset()
    redo.mockReset()
  })

  it('held while it is open, given back once it closes', () => {
    expect(editorKeysSuspended()).toBe(false)
    openSheet()
    expect(editorKeysSuspended()).toBe(true)
    fireEvent.click(allLayouts())
    expect(sheet()).toBeNull()
    expect(editorKeysSuspended()).toBe(false)
  })

  it('Undo and Redo after a press or a focus in the sheet are its own; after the table, a field or another chord, not', () => {
    const inside = need(openSheet().querySelector('button'))
    // opened by the bar's button: the last press was not in the sheet
    expect(step(document.body, { key: 'z', ctrlKey: true })).toBe(false)
    fireEvent.pointerDown(inside)
    // the control drawn anew by the step: the focus fell to the page, the sheet keeps its Undo
    expect(step(document.body, { key: 'z', ctrlKey: true })).toBe(true)
    expect(undo).toHaveBeenCalledTimes(1)
    undo.mockReset()
    fireEvent.pointerDown(document.body)
    expect(step(document.body, { key: 'z', ctrlKey: true })).toBe(false)
    fireEvent.pointerDown(window)
    expect(step(document.body, { key: 'z', ctrlKey: true })).toBe(false)
    fireEvent.focusIn(inside)
    expect(step(inside, { key: 'z', ctrlKey: true })).toBe(true)
    expect(step(inside, { key: 'Z', metaKey: true, shiftKey: true })).toBe(true)
    expect(step(inside, { key: 'y', ctrlKey: true })).toBe(true)
    expect(undo).toHaveBeenCalledTimes(1)
    expect(redo).toHaveBeenCalledTimes(2)
    // not undo: no modifier, Alt, Ctrl ⇧ Y, another letter
    expect(step(inside, { key: 'z' })).toBe(false)
    expect(step(inside, { key: 'z', ctrlKey: true, altKey: true })).toBe(false)
    expect(step(inside, { key: 'y', ctrlKey: true, shiftKey: true })).toBe(
      false,
    )
    expect(step(inside, { key: 'x', ctrlKey: true })).toBe(false)
    // a field's in the sheet, one taken already
    const field = document.createElement('input')
    need(sheet()).append(field)
    expect(step(field, { key: 'z', ctrlKey: true })).toBe(false)
    const taken = new KeyboardEvent('keydown', {
      key: 'z',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    })
    taken.preventDefault()
    act(() => {
      inside.dispatchEvent(taken)
    })
    expect(undo).toHaveBeenCalledTimes(1)
    expect(redo).toHaveBeenCalledTimes(2)
  })

  it('closed, the sheet hears no Undo', () => {
    fireEvent.pointerDown(need(openSheet().querySelector('button')))
    fireEvent.click(allLayouts())
    expect(step(document.body, { key: 'z', ctrlKey: true })).toBe(false)
    expect(undo).not.toHaveBeenCalled()
  })
})

describe('SheetHost: Esc with the sheet open (M300)', () => {
  /** Arrange's keys as `usePick` hears them: on the window, after the document. */
  const arrange = vi.fn<(e: KeyboardEvent) => void>()
  beforeEach(() => {
    arrange.mockReset()
    window.addEventListener('keydown', arrange)
  })
  afterEach(() => {
    window.removeEventListener('keydown', arrange)
  })

  const esc = (target: Element = document.body) => {
    act(() => {
      fireEvent.keyDown(target, { key: 'Escape' })
    })
  }
  const openWith = (extra?: React.ReactNode) => {
    render(
      <>
        <Bar />
        {extra}
        <Sheet />
      </>,
    )
    fireEvent.click(allLayouts())
    expect(sheet()).not.toBeNull()
  }

  it('closes the sheet only: the spread stays, Arrange never hears it, the focus is on All layouts', () => {
    openWith()
    esc()
    expect(sheet()).toBeNull()
    expect(getView()).toMatchObject({ view: 'spread', spreadId: 's1' })
    expect(arrange).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(allLayouts())
    expect(allLayouts().getAttribute('aria-pressed')).toBe('false')
    // the sheet closed, the next Esc is Arrange's
    esc()
    expect(arrange).toHaveBeenCalledTimes(1)
  })

  it('heard first: the pressed element never hears it, a later listener on the document finds it taken', () => {
    openWith()
    const button = screen.getByRole('button', { name: 'Shuffle' })
    const target = vi.fn()
    const later = vi.fn((e: KeyboardEvent) => e.defaultPrevented)
    button.addEventListener('keydown', target)
    document.addEventListener('keydown', later, true)
    esc(button)
    document.removeEventListener('keydown', later, true)
    expect(sheet()).toBeNull()
    expect(target).not.toHaveBeenCalled()
    expect(later).toHaveReturnedWith(true)
    // closed: no listener is left to take the next one
    esc(button)
    expect(target).toHaveBeenCalledTimes(1)
  })

  it('from inside the sheet too', () => {
    openWith()
    esc(need(within(need(sheet())).getAllByRole('button')[0]))
    expect(sheet()).toBeNull()
    expect(document.activeElement).toBe(allLayouts())
  })

  it('a field, a menu or a dialog keeps its Esc; another key, or an Esc taken already, leaves the sheet', () => {
    openWith(
      <>
        <input aria-label="Name" />
        <div role="menu" aria-label="Template">
          <span>Rename</span>
        </div>
        <div role="dialog" aria-label="Ask">
          <span>Sure?</span>
        </div>
      </>,
    )
    esc(screen.getByRole('textbox', { name: 'Name' }))
    esc(screen.getByText('Rename'))
    esc(screen.getByText('Sure?'))
    act(() => {
      fireEvent.keyDown(document.body, { key: 'Enter' })
    })
    // a carried photo's Esc: the window's capture, first
    const carry = (e: KeyboardEvent) => {
      e.preventDefault()
    }
    window.addEventListener('keydown', carry, true)
    esc()
    window.removeEventListener('keydown', carry, true)
    expect(sheet()).not.toBeNull()
    expect(arrange).toHaveBeenCalledTimes(5)
  })

  it('leaving the spread closes the sheet: the next spread opens without it', () => {
    openWith()
    act(() => {
      back()
    })
    expect(sheet()).toBeNull()
    act(() => {
      open('s2')
    })
    expect(sheet()).toBeNull()
    expect(allLayouts().getAttribute('aria-pressed')).toBe('false')
  })
})

describe('SheetHost: the pager turns with the sheet open (rd-prod-w2-2 §5)', () => {
  it('stays open, keeps the tab and the chip, draws the new shape at once with the list at its top', () => {
    render(
      <>
        <Bar />
        <Sheet />
      </>,
    )
    fireEvent.click(allLayouts())
    const chips = () =>
      screen.getByRole('radiogroup', { name: /^Photos on the/ })
    fireEvent.click(within(chips()).getByRole('radio', { name: '1' }))
    const before = need(document.querySelector('.pk-lsheet-body'))
    before.scrollTop = 120
    expect(document.querySelector('.pk-lsheet-tiles[data-page]')).toBeNull()
    act(() => {
      open('s2')
    })
    expect(sheet()).not.toBeNull()
    const after = document.querySelector('.pk-lsheet-body')
    expect(after).not.toBe(before)
    expect(after?.scrollTop).toBe(0)
    expect(chips().getAttribute('aria-label')).toBe('Photos on the page')
    expect(
      within(chips())
        .getByRole('radio', { name: '1' })
        .getAttribute('aria-checked'),
    ).toBe('true')
    expect(document.querySelector('.pk-lsheet-tiles[data-page]')).not.toBeNull()
    expect(allLayouts().getAttribute('aria-pressed')).toBe('true')
  })
})
