import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { TableArea } from '../frame/TableArea'
import { Spread } from '../slots/Spread'
import { cancelReplace, getReplace, replaceIn } from '../state/replace'
import { clearToasts, editorToasts } from '../state/toasts'
import { getView, open, pickFrame, resetView } from '../state/view'
import { spreadKey } from './usePick'

/** Every box measures 1000 × 375 at the window's top left: a pair's paper. */
const RECT = { x: 0, y: 0, left: 0, top: 0, width: 1000, height: 375 }

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    ...RECT,
    right: RECT.width,
    bottom: RECT.height,
    toJSON: () => RECT,
  })
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      assets: { a: {}, b: {} },
      gallery: ['a', 'b'],
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({
          id: 's1',
          frames: [
            // the left half of the pair, 0–0.5 × 0–1
            makeFrame({
              id: 'left',
              assetId: 'a',
              rect: { x: 0, y: 0, width: 280, height: 210 },
            }),
            makeFrame({
              id: 'empty',
              rect: { x: 300, y: 0, width: 200, height: 210 },
            }),
          ],
        }),
        makeSpread({ id: 's2' }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  resetView()
  cancelReplace()
  clearToasts()
  resetBookStore()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function draw(spreadId = 's1') {
  act(() => {
    open(spreadId)
  })
  return render(
    <TableArea>
      <Spread />
    </TableArea>,
  )
}

function area(): HTMLElement {
  const el = document.querySelector<HTMLElement>('.pk-ontable')
  if (el === null) throw new Error('no .pk-ontable')
  return el
}
const key = (k: string) => {
  act(() => {
    fireEvent.keyDown(window, { key: k })
  })
}

describe('spreadKey', () => {
  const off = { replace: false, caption: false, picked: false }
  it('Esc: Replace off, then Caption off, then let go, then back', () => {
    expect(spreadKey('Escape', { ...off, replace: true, caption: true })).toBe(
      'replace-off',
    )
    expect(spreadKey('Escape', { ...off, caption: true, picked: true })).toBe(
      'caption-off',
    )
    expect(spreadKey('Escape', { ...off, picked: true })).toBe('let-go')
    expect(spreadKey('Escape', off)).toBe('back')
  })
  it('← → turn the pager only with nothing picked or typed', () => {
    expect(spreadKey('ArrowLeft', off)).toBe('previous')
    expect(spreadKey('ArrowRight', off)).toBe('next')
    expect(spreadKey('ArrowRight', { ...off, picked: true })).toBeNull()
    expect(spreadKey('ArrowLeft', { ...off, caption: true })).toBeNull()
    expect(spreadKey('Enter', off)).toBeNull()
  })
})

describe('SpreadHost', () => {
  it('stands the kit’s OnTable with the paper over the table view, outside the camera', () => {
    draw()
    const table = area()
    expect(table.closest('.pk-table-view')).not.toBeNull()
    expect(table.closest('.pk-table-content')).toBeNull()
    expect(table.querySelector('.pk-spread')?.getAttribute('aria-label')).toBe(
      'Pages 2–3',
    )
  })

  it('a single first page: the kit’s right-hand page, the paper shifted onto it', () => {
    draw('s0')
    expect(
      area().querySelector('.po-spread-paper')?.getAttribute('data-side'),
    ).toBe('right')
    expect(area().querySelector('.pk-spread')?.getAttribute('aria-label')).toBe(
      'Page 1',
    )
  })

  it('a click on a photo picks it, on an empty frame or the table lets go', () => {
    draw()
    const table = area()
    fireEvent.click(table, { clientX: 100, clientY: 100 })
    expect(getView().pickedFrame).toBe('left')
    expect(
      document.querySelector('.po-spread')?.getAttribute('data-picked'),
    ).toBe('left')
    fireEvent.click(table, { clientX: 700, clientY: 100 })
    expect(getView().pickedFrame).toBeNull()
  })

  it('a press dragged further than a click picks nothing (the camera’s pan)', () => {
    draw()
    const table = area()
    fireEvent.pointerDown(table, { clientX: 100, clientY: 100 })
    fireEvent.click(table, { clientX: 140, clientY: 100 })
    expect(getView().pickedFrame).toBeNull()
  })

  it('Esc lets the photo go, then goes back to the whole book', () => {
    draw()
    act(() => {
      pickFrame('left')
    })
    key('Escape')
    expect(getView()).toMatchObject({ view: 'spread', pickedFrame: null })
    key('Escape')
    expect(getView().view).toBe('book')
  })

  it('Esc with the table’s hand taken (H) gives the hand back, the next goes back', () => {
    draw()
    key('h')
    expect(
      document.querySelector('.pk-table-view')?.getAttribute('data-hand'),
    ).toBe('grab')
    key('Escape')
    expect(getView().view).toBe('spread')
    key('Escape')
    expect(getView().view).toBe('book')
  })

  it('Esc switches Replace off first', () => {
    draw()
    act(() => {
      pickFrame('left')
      replaceIn({ spreadId: 's1', frameId: 'left' })
    })
    key('Escape')
    expect(getReplace().on).toBeNull()
    expect(getView().pickedFrame).toBe('left')
  })

  it('← → move through the spreads and stop at the ends', () => {
    draw()
    key('ArrowRight')
    expect(getView().spreadId).toBe('s2')
    key('ArrowRight')
    expect(getView().spreadId).toBe('s2')
    key('ArrowLeft')
    key('ArrowLeft')
    expect(getView().spreadId).toBe('s0')
    key('ArrowLeft')
    expect(getView().spreadId).toBe('s0')
    fireEvent.keyDown(window, { key: 'ArrowRight', shiftKey: true })
    expect(getView().spreadId).toBe('s0')
  })

  it('a double click opens the caption; Enter keeps it as one step, Undo takes it back', () => {
    draw()
    const table = area()
    fireEvent.click(table, { clientX: 100, clientY: 100, detail: 2 })
    const field = screen.getByRole('textbox', { name: 'Caption' })
    // the field takes its keys: ← does not turn the pager
    fireEvent.keyDown(field, { key: 'ArrowLeft' })
    expect(getView().spreadId).toBe('s1')
    fireEvent.input(field, { target: { value: '  Bangkok, June ' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    const frame = () =>
      getBookStoreSnapshot().book.spreads[1]?.frames.find(
        (f) => f.id === 'left',
      )
    expect(frame()).toMatchObject({ caption: 'Bangkok, June' })
    expect(getHistorySnapshot().undoLabel).toBe('Edit caption')
    expect(screen.queryByRole('textbox', { name: 'Caption' })).toBeNull()
    act(() => {
      undoBook()
    })
    expect(frame()?.caption).toBeUndefined()
  })

  it('no room under the photo: the field does not open, the kit’s toast says so', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(900)
    draw()
    fireEvent.click(area(), { clientX: 100, clientY: 100, detail: 2 })
    expect(screen.queryByRole('textbox', { name: 'Caption' })).toBeNull()
    expect(editorToasts.visible.map((t) => t.text)).toEqual([
      'No room for a caption in this layout. Try Shuffle.',
    ])
  })

  it('Esc in the caption keeps the old one and the photo picked', () => {
    draw()
    const table = area()
    fireEvent.click(table, { clientX: 100, clientY: 100, detail: 2 })
    const field = screen.getByRole('textbox', { name: 'Caption' })
    fireEvent.input(field, { target: { value: 'gone' } })
    fireEvent.keyDown(field, { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: 'Caption' })).toBeNull()
    expect(getView().pickedFrame).toBe('left')
    expect(getHistorySnapshot().undoLabel).toBeNull()
  })
})
