import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { suspendEditorKeys } from '../../../editor/editorKeysGate'
import { isTypingWaiting, TYPING_IDLE_MS } from '../../../editor/typingDraft'
import { FROM_TRAY } from '../../cover/carryStatus'
import { TableArea } from '../frame/TableArea'
import { end as endCarry, start as startCarry } from '../state/carry'
import { Spread } from '../slots/Spread'
import { cancelReplace, getReplace, replaceIn } from '../state/replace'
import { clearToasts, editorToasts } from '../state/toasts'
import { getView, open, pickFrame, resetView } from '../state/view'
import { captionPhoto } from './photoActions'
import { SpreadHost } from './SpreadHost'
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

describe('SpreadHost: the kit’s SpreadBar', () => {
  const bar = () => {
    const el = document.querySelector<HTMLElement>('.pk-spreadbar')
    if (el === null) throw new Error('no .pk-spreadbar')
    return el
  }
  const arrow = (name: 'Previous spread' | 'Next spread') =>
    screen.getByRole('button', { name })

  it('floats in the table’s bars, outside the view and its camera, in Arrange', () => {
    draw()
    expect(bar().parentElement?.classList.contains('pk-table')).toBe(true)
    expect(bar().closest('.pk-table-view')).toBeNull()
    expect(bar().dataset.mode).toBe('arrange')
    expect(bar().querySelector('.pk-pager-label')?.textContent).toBe('2–3 / 4')
  })

  it('a tray photo carried: the kit’s FROM_TRAY line in the table’s bars, gone once the carry ends (M303)', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    draw()
    const line = () => document.querySelector('.pk-status.pk-table-status')
    expect(line()).toBeNull()
    act(() => {
      startCarry({ kind: 'photos', assetIds: ['a'] })
    })
    expect(line()?.textContent).toBe(FROM_TRAY)
    expect(line()?.closest('.pk-table-view')).toBeNull()
    expect(line()?.closest('.pk-table')).not.toBeNull()
    act(() => {
      endCarry()
    })
    expect(line()?.classList.contains('is-out')).toBe(true)
  })

  it('its arrows turn the pager over the spreads; endpapers off: Previous on the first goes to the Cover, Next off on the last', () => {
    dispatchBookOp({ type: 'setEndpapersEnabled', enabled: false })
    draw()
    expect(arrow('Previous spread').hasAttribute('data-disabled')).toBe(false)
    expect(arrow('Next spread').hasAttribute('data-disabled')).toBe(false)
    fireEvent.click(arrow('Next spread'))
    expect(getView().spreadId).toBe('s2')
    expect(bar().querySelector('.pk-pager-label')?.textContent).toBe('4 / 4')
    expect(arrow('Next spread').hasAttribute('data-disabled')).toBe(true)
    expect(arrow('Previous spread').hasAttribute('data-disabled')).toBe(false)
    fireEvent.click(arrow('Previous spread'))
    fireEvent.click(arrow('Previous spread'))
    expect(getView().spreadId).toBe('s0')
    expect(bar().querySelector('.pk-pager-label')?.textContent).toBe('1 / 4')
    // the Cover comes before the first spread (P36b)
    expect(arrow('Previous spread').hasAttribute('data-disabled')).toBe(false)
    fireEvent.click(arrow('Previous spread'))
    expect(getView().view).toBe('cover')
  })

  it('endpapers on: Previous on the first spread is the front endpaper, Next on the last the back endpaper (P36b)', () => {
    dispatchBookOp({ type: 'setEndpapersEnabled', enabled: true })
    draw('s2')
    expect(arrow('Next spread').hasAttribute('data-disabled')).toBe(false)
    fireEvent.click(arrow('Next spread'))
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'back' })
    cleanup()
    draw('s0')
    fireEvent.click(arrow('Previous spread'))
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'front' })
  })

  it('← on the first spread and → on the last walk past the spreads; a picked photo keeps them Arrange’s', () => {
    dispatchBookOp({ type: 'setEndpapersEnabled', enabled: true })
    draw('s2')
    act(() => {
      pickFrame('x')
    })
    key('ArrowRight')
    expect(getView().spreadId).toBe('s2')
    act(() => {
      pickFrame(null)
    })
    key('ArrowRight')
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'back' })
    cleanup()
    draw('s1')
    // inside the spreads Arrange's keys turn the pager
    key('ArrowLeft')
    expect(getView().spreadId).toBe('s0')
    key('ArrowLeft')
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'front' })
  })

  it('the end keys give way to a modifier and a field', () => {
    dispatchBookOp({ type: 'setEndpapersEnabled', enabled: false })
    draw('s0')
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowLeft', shiftKey: true })
    })
    expect(getView().spreadId).toBe('s0')
    const field = document.createElement('input')
    document.body.append(field)
    act(() => {
      fireEvent.keyDown(field, { key: 'ArrowLeft' })
    })
    expect(getView().spreadId).toBe('s0')
    field.remove()
    key('ArrowLeft')
    expect(getView().view).toBe('cover')
  })

  it('no layout suits (the stand-in): no picker, Shuffle off', () => {
    // s0 holds no photo: no layout suits it
    draw('s0')
    expect(
      bar().querySelector('[aria-label="Layouts for this spread"]'),
    ).toBeNull()
    expect(
      screen
        .getByRole('button', { name: 'Shuffle' })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('layouts given: they stand in the bar, Shuffle on', () => {
    const shuffle = vi.fn()
    act(() => {
      open('s1')
    })
    render(
      <TableArea>
        <SpreadHost
          spreadId="s1"
          layouts={{ row: <i data-testid="lays" />, shuffle }}
        />
      </TableArea>,
    )
    expect(bar().contains(screen.getByTestId('lays'))).toBe(true)
    const press = screen.getByRole('button', { name: 'Shuffle' })
    expect(press.hasAttribute('aria-disabled')).toBe(false)
    fireEvent.click(press)
    expect(shuffle).toHaveBeenCalledTimes(1)
  })

  it('a spread no longer in the book: no bar, no paper', () => {
    act(() => {
      open('s1')
    })
    render(
      <TableArea>
        <SpreadHost spreadId="gone" layouts={null} />
      </TableArea>,
    )
    expect(document.querySelector('.pk-spreadbar')).toBeNull()
    expect(document.querySelector('.pk-ontable')).toBeNull()
  })
})

describe('SpreadHost: the table’s camera', () => {
  const transform = () =>
    document.querySelector<HTMLElement>('.po-spread')?.style.transform
  const ctrl = (k: string) => {
    act(() => {
      fireEvent.keyDown(window, { key: k, ctrlKey: true })
    })
  }

  it('at fit the spread stands still; Ctrl = carries it from the fit, Ctrl 0 stands it back', () => {
    // the spread's box the camera fits: 500 × 200 in a 1000 × 600 table
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(500)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200)
    draw()
    expect(transform()).toBe('none')
    ctrl('=')
    expect(transform()).toMatch(/^translate\(.+px, .+px\) scale\(1\.\d+\)$/)
    ctrl('0')
    expect(transform()).toBe('none')
    ctrl('-')
    expect(transform()).toMatch(/scale\(0\.\d+\)$/)
  })

  it('outside a table: no camera, nothing drawn', () => {
    act(() => {
      open('s1')
    })
    render(<Spread />)
    expect(document.querySelector('.po-spread')).toBeNull()
    expect(document.querySelector('.pk-spreadbar')).toBeNull()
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

  it('the paper is the box’s width for a pair, twice it for a single page', () => {
    const paperWidth = () =>
      document.querySelector<HTMLElement>('.po-paper')?.style.width
    const { unmount } = draw()
    expect(paperWidth()).toBe('1000px')
    unmount()
    draw('s0')
    expect(paperWidth()).toBe('2000px')
  })

  it('the place fits the book’s own proportion, and a new trim (M310)', () => {
    // a table 1000 × 600 (524 above the bar's zone): 28 × 21 by the width (944), A5 portrait by the height
    const placeWidth = () =>
      document.querySelector<HTMLElement>('.pk-ontable-paper')?.style.width
    draw()
    expect(placeWidth()).toBe('944px')
    act(() => {
      dispatchBookOp({ type: 'setTrim', widthMm: 148, heightMm: 210 })
    })
    // floor(484 × 296 / 210)
    expect(placeWidth()).toBe('682px')
  })

  it('no spread open: no paper on the table', () => {
    render(
      <TableArea>
        <Spread />
      </TableArea>,
    )
    expect(document.querySelector('.pk-ontable')).toBeNull()
  })

  it('picks by the paper box’s place in the window', () => {
    const at = { x: 50, y: 30, left: 50, top: 30, width: 1000, height: 375 }
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      ...at,
      right: 1050,
      bottom: 405,
      toJSON: () => at,
    })
    draw()
    const table = area()
    fireEvent.click(table, { clientX: 40, clientY: 100 })
    expect(getView().pickedFrame).toBeNull()
    fireEvent.click(table, { clientX: 100, clientY: 20 })
    expect(getView().pickedFrame).toBeNull()
    fireEvent.click(table, { clientX: 60, clientY: 40 })
    expect(getView().pickedFrame).toBe('left')
    fireEvent.click(table, { clientX: 100, clientY: 410 })
    expect(getView().pickedFrame).toBeNull()
  })

  it('picks a turned photo by its turned box', () => {
    dispatchBookOp({
      type: 'rotateFrame',
      spreadId: 's1',
      frameId: 'left',
      rotationDeg: 4,
    })
    draw()
    const table = area()
    // the level box's top left corner is off the turned frame
    fireEvent.click(table, { clientX: 2, clientY: 2 })
    expect(getView().pickedFrame).toBeNull()
    // past the level box's right edge, near the top: on the turned frame
    fireEvent.click(table, { clientX: 505, clientY: 40 })
    expect(getView().pickedFrame).toBe('left')
  })

  it('marks a text frame whose words are left out with the quiet +, and never picks it', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(5000)
    dispatchBookOp({
      type: 'addTextFrame',
      spreadId: 's1',
      rect: { x: 0, y: 0, width: 280, height: 21 },
      id: 'body',
    })
    dispatchBookOp({
      type: 'editText',
      spreadId: 's1',
      frameId: 'body',
      text: 'Words past the box',
    })
    draw()
    const box = await screen.findByText('+')
    expect(box.closest('.pk-quiet-over-box')).not.toBeNull()
    expect(box.getAttribute('aria-hidden')).toBe('true')
    // a click on the text over the photo picks the photo under it
    fireEvent.click(area(), { clientX: 100, clientY: 10 })
    expect(getView().pickedFrame).toBe('left')
  })

  it('no text: no quiet +', () => {
    draw()
    expect(document.querySelector('.pk-quiet-over-box')).toBeNull()
  })

  it('an empty paper box picks nothing', () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      ...RECT,
      width: 0,
      right: 0,
      bottom: RECT.height,
      toJSON: () => RECT,
    })
    draw()
    fireEvent.click(area(), { clientX: 0, clientY: 100 })
    expect(getView().pickedFrame).toBeNull()
  })

  it('a press that moves a few pixels still clicks', () => {
    draw()
    const table = area()
    fireEvent.pointerDown(table, { clientX: 100, clientY: 100 })
    fireEvent.click(table, { clientX: 103, clientY: 100 })
    expect(getView().pickedFrame).toBe('left')
    // the press is used up: a later click picks by itself
    fireEvent.click(table, { clientX: 700, clientY: 100 })
    expect(getView().pickedFrame).toBeNull()
  })

  it('a single click does not open the caption; a click on the picked photo keeps Replace on', () => {
    draw()
    const table = area()
    fireEvent.click(table, { clientX: 100, clientY: 100, detail: 1 })
    expect(screen.queryByRole('textbox', { name: 'Caption' })).toBeNull()
    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'left' })
    })
    fireEvent.click(table, { clientX: 100, clientY: 100 })
    expect(getReplace().on).not.toBeNull()
    fireEvent.click(table, { clientX: 700, clientY: 100 })
    expect(getReplace().on).toBeNull()
  })

  it('a double click on an empty frame opens no caption', () => {
    draw()
    fireEvent.click(area(), { clientX: 700, clientY: 100, detail: 2 })
    expect(screen.queryByRole('textbox', { name: 'Caption' })).toBeNull()
  })

  it('a click on another photo closes the caption', () => {
    draw()
    const table = area()
    fireEvent.click(table, { clientX: 100, clientY: 100, detail: 2 })
    expect(screen.getByRole('textbox', { name: 'Caption' })).toBeTruthy()
    fireEvent.click(table, { clientX: 700, clientY: 100 })
    expect(screen.queryByRole('textbox', { name: 'Caption' })).toBeNull()
  })

  it('Esc outside the field closes the caption and keeps the photo picked', () => {
    draw()
    fireEvent.click(area(), { clientX: 100, clientY: 100, detail: 2 })
    expect(screen.getByRole('textbox', { name: 'Caption' })).toBeTruthy()
    key('Escape')
    expect(screen.queryByRole('textbox', { name: 'Caption' })).toBeNull()
    expect(getView().pickedFrame).toBe('left')
    key('ArrowRight')
    expect(getView().spreadId).toBe('s1')
  })

  it('under a covering screen ← → Esc and the end walk do nothing; given back they do', () => {
    draw('s0')
    const resume = suspendEditorKeys()
    key('ArrowRight')
    key('ArrowLeft')
    key('Escape')
    expect(getView()).toMatchObject({ view: 'spread', spreadId: 's0' })
    resume()
    const modal = document.createElement('div')
    modal.setAttribute('aria-modal', 'true')
    document.body.append(modal)
    key('ArrowRight')
    expect(getView().spreadId).toBe('s0')
    modal.remove()
    key('ArrowRight')
    expect(getView().spreadId).toBe('s1')
  })

  it('keys typed in a field or a menu are not the spread’s', () => {
    draw()
    const input = document.createElement('input')
    const menu = document.createElement('div')
    menu.setAttribute('role', 'menu')
    const item = document.createElement('span')
    menu.append(item)
    document.body.append(input, menu)
    fireEvent.keyDown(input, { key: 'ArrowRight' })
    fireEvent.keyDown(item, { key: 'Escape' })
    expect(getView()).toMatchObject({ view: 'spread', spreadId: 's1' })
    input.remove()
    menu.remove()
  })

  it('an unchanged caption keeps no step', () => {
    act(() => {
      captionPhoto({ spreadId: 's1', frameId: 'left' }, 'Kept')
    })
    draw()
    fireEvent.click(area(), { clientX: 100, clientY: 100, detail: 2 })
    const field = screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: 'Caption',
    })
    expect(field.value).toBe('Kept')
    fireEvent.input(field, { target: { value: 'Kept ' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    // one Undo takes the only step: the one kept before the field opened
    act(() => {
      undoBook()
    })
    expect(getHistorySnapshot().canUndo).toBe(false)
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

  it('← → move through the spreads; past the ends they walk on to the Cover (P36b)', () => {
    dispatchBookOp({ type: 'setEndpapersEnabled', enabled: false })
    draw()
    key('ArrowRight')
    expect(getView().spreadId).toBe('s2')
    // endpapers off: nothing after the last spread
    key('ArrowRight')
    expect(getView().spreadId).toBe('s2')
    key('ArrowLeft')
    key('ArrowLeft')
    expect(getView().spreadId).toBe('s0')
    fireEvent.keyDown(window, { key: 'ArrowRight', shiftKey: true })
    expect(getView().spreadId).toBe('s0')
    key('ArrowLeft')
    expect(getView().view).toBe('cover')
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

  it('a caption typed without Enter reaches the book a moment after the last key, one step with Enter’s', async () => {
    draw()
    fireEvent.click(area(), { clientX: 100, clientY: 100, detail: 2 })
    const field = screen.getByRole('textbox', { name: 'Caption' })
    const caption = () =>
      getBookStoreSnapshot().book.spreads[1]?.frames.find(
        (f) => f.id === 'left',
      )?.caption
    fireEvent.input(field, { target: { value: 'Sunset ' } })
    expect(caption()).toBeUndefined()
    expect(isTypingWaiting()).toBe(true)
    await act(() => new Promise((r) => setTimeout(r, TYPING_IDLE_MS + 20)))
    expect(caption()).toBe('Sunset')
    expect(isTypingWaiting()).toBe(false)
    // the field keeps its own letters
    expect(field).toHaveProperty('value', 'Sunset ')
    fireEvent.input(field, { target: { value: 'Sunset at the lake' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(caption()).toBe('Sunset at the lake')
    expect(isTypingWaiting()).toBe(false)
    act(() => {
      undoBook()
    })
    expect(caption()).toBeUndefined()
    expect(getHistorySnapshot().canUndo).toBe(false)
  })

  it('Esc after the typed caption reached the book takes it back, nothing to redo', async () => {
    draw()
    fireEvent.click(area(), { clientX: 100, clientY: 100, detail: 2 })
    const field = screen.getByRole('textbox', { name: 'Caption' })
    fireEvent.input(field, { target: { value: 'gone' } })
    await act(() => new Promise((r) => setTimeout(r, TYPING_IDLE_MS + 20)))
    fireEvent.keyDown(field, { key: 'Escape' })
    expect(
      getBookStoreSnapshot().book.spreads[1]?.frames.find(
        (f) => f.id === 'left',
      )?.caption,
    ).toBeUndefined()
    expect(getHistorySnapshot().undoLabel).toBeNull()
    expect(getHistorySnapshot().redoLabel).toBeNull()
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

describe('SpreadHost: the picked photo’s crop', () => {
  const leftCrop = () =>
    getBookStoreSnapshot()
      .book.spreads.find((s) => s.id === 's1')
      ?.frames.find((f) => f.id === 'left')?.crop
  const drag = (ring: Element) => {
    for (const [type, x] of [
      ['pointerdown', 100],
      ['pointermove', 160],
      ['pointerup', 160],
    ] as const)
      act(() => {
        ring.dispatchEvent(
          new PointerEvent(type, {
            clientX: x,
            clientY: 100,
            pointerId: 1,
            button: 0,
            bubbles: true,
          }),
        )
      })
  }

  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', {
      configurable: true,
      value: vi.fn(),
    })
    // twice the frame: slack every way (the polka tree's T3 reads a keyed zoom as the interface's size)
    const zoom = 2
    act(() => {
      dispatchBookOp({
        type: 'setCrop',
        spreadId: 's1',
        frameId: 'left',
        crop: { zoom, center: { x: 0.5, y: 0.5 } },
      })
    })
  })

  it('rings the picked photo only, and its drag moves it', () => {
    draw()
    expect(document.querySelector('.po-crop-ring')).toBeNull()
    act(() => {
      pickFrame('left')
    })
    const ring = document.querySelector('.po-crop-ring')
    expect(
      ring?.closest('[data-frame-id]')?.getAttribute('data-frame-id'),
    ).toBe('left')
    drag(ring ?? area())
    expect(leftCrop()?.center.x).toBeLessThan(0.5)
  })

  it('with the table’s hand held a press on it is the camera’s', () => {
    draw()
    act(() => {
      pickFrame('left')
    })
    key('h')
    drag(document.querySelector('.po-crop-ring') ?? area())
    expect(leftCrop()?.center).toEqual({ x: 0.5, y: 0.5 })
  })
})
