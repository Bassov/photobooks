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
import { TableArea } from '../frame/TableArea'
import { Spread } from '../slots/Spread'
import { cancelReplace, getReplace, replaceIn } from '../state/replace'
import { clearToasts } from '../state/toasts'
import { getView, open, pickFrame, resetView } from '../state/view'
import { photoZoom, zoomPhoto } from './photoActions'

const LEFT = { spreadId: 's1', frameId: 'left' }

/** Every box measures 1000 × 375 at the window's top left: a pair's paper, the table, the spread's bar. */
const RECT = { x: 0, y: 0, left: 0, top: 0, width: 1000, height: 375 }

let observed: Element[] = []

beforeEach(() => {
  observed = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(el: Element) {
        observed.push(el)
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
        // page 1 alone, then the pair 2–3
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
            // the right half's middle, 0.6–0.8 × 0–1
            makeFrame({
              id: 'right',
              assetId: 'b',
              rect: { x: 336, y: 0, width: 112, height: 210 },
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

/** The spread with `frameId` picked, a frame after its paper is drawn (the bar waits a frame for it). */
async function draw(frameId: string | null = 'left') {
  act(() => {
    open('s1')
    pickFrame(frameId)
  })
  render(
    <TableArea>
      <Spread />
    </TableArea>,
  )
  await act(async () => {
    await new Promise((done) => requestAnimationFrame(done))
  })
}

const photoBar = () => screen.getByRole('toolbar', { name: 'Photo' })
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => {
  act(() => {
    fireEvent.click(button(name))
  })
}
const frame = (id: string) =>
  getBookStoreSnapshot().book.spreads[1]?.frames.find((f) => f.id === id)

describe('PhotoBarHost', () => {
  it('nothing picked: no bar', async () => {
    await draw(null)
    expect(screen.queryByRole('toolbar', { name: 'Photo' })).toBeNull()
  })

  it('stands in the table beside the spread’s bar, outside the camera, placed by placePhotoBar', async () => {
    await draw()
    const bar = photoBar()
    expect(bar.parentElement?.classList.contains('pk-table')).toBe(true)
    expect(bar.closest('.pk-table-view')).toBeNull()
    // the photo 0–500 × 0–375; the spread's bar (here the whole table) under it: inside the upper edge, centred
    expect(bar.dataset.place).toBe('upper')
    expect(bar.style.left).toBe('250px')
    expect(bar.style.top).toBe('10px')
    expect(bar.style.visibility).toBe('')
    // the table, the bar and the paper are watched
    expect(observed).toContain(bar)
    expect(observed).toContain(bar.parentElement)
    expect(observed).toContain(document.querySelector('.po-spread .pk-spread'))
  })

  it('another photo picked: centred on it', async () => {
    await draw('right')
    expect(photoBar().style.left).toBe('700px')
  })

  it('a turned frame: placed by its level box', async () => {
    act(() => {
      dispatchBookOp({
        type: 'rotateFrame',
        spreadId: 's1',
        frameId: 'right',
        rotationDeg: 90,
      })
    })
    await draw('right')
    // 0.2 × 1000 wide, 375 high, turned a quarter: 375 wide about x 700
    expect(photoBar().style.left).toBe('700px')
    expect(photoBar().style.top).toBe(`${String(187.5 - 100 + 10)}px`)
  })

  it('Zoom shows the crop’s zoom; a double click on it returns to 100 %', async () => {
    act(() => {
      zoomPhoto(LEFT, 160)
    })
    await draw()
    const shown = () => document.querySelector('.pk-pbar-zoom')?.textContent
    expect(shown()).toContain('160 %')
    act(() => {
      fireEvent.doubleClick(screen.getByRole('slider', { name: 'Zoom' }))
    })
    expect(photoZoom(LEFT)).toBe(100)
    expect(shown()).toContain('100 %')
  })

  it('Rotate turns the photo a quarter in one step `Rotate photo`', async () => {
    await draw()
    press('Rotate')
    expect(frame('left')?.crop?.quarterTurns).toBe(1)
    expect(getHistorySnapshot().undoLabel).toBe('Rotate photo')
    act(() => {
      undoBook()
    })
    expect(frame('left')?.crop?.quarterTurns ?? 0).toBe(0)
  })

  it('Remove empties the frame in one step `Remove photo` and lets the photo go', async () => {
    await draw()
    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'left' })
    })
    press('Remove')
    expect(frame('left')?.assetId).toBeUndefined()
    expect(getHistorySnapshot().undoLabel).toBe('Remove photo')
    expect(getView().pickedFrame).toBeNull()
    expect(getReplace().on).toBeNull()
    expect(screen.queryByRole('toolbar', { name: 'Photo' })).toBeNull()
  })

  it('Replace aims the replace at the frame; pressed again it ends', async () => {
    await draw()
    press('Replace')
    expect(getReplace().on).toEqual({ spreadId: 's1', frameId: 'left' })
    expect(button('Replace').getAttribute('aria-pressed')).toBe('true')
    press('Replace')
    expect(getReplace().on).toBeNull()
    expect(button('Replace').getAttribute('aria-pressed')).toBe('false')
  })

  it('Replace aimed at another frame is not this bar’s', async () => {
    await draw()
    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'right' })
    })
    expect(button('Replace').getAttribute('aria-pressed')).toBe('false')
    act(() => {
      replaceIn({ spreadId: 's2', frameId: 'left' })
    })
    expect(button('Replace').getAttribute('aria-pressed')).toBe('false')
  })

  it('Caption opens the kit’s field; Replace closes it, Caption ends Replace', async () => {
    await draw()
    press('Caption')
    expect(screen.getByRole('textbox', { name: 'Caption' })).toBeTruthy()
    expect(button('Caption').getAttribute('aria-pressed')).toBe('true')
    press('Replace')
    expect(screen.queryByRole('textbox', { name: 'Caption' })).toBeNull()
    expect(button('Caption').getAttribute('aria-pressed')).toBe('false')
    press('Caption')
    expect(getReplace().on).toBeNull()
    expect(button('Replace').getAttribute('aria-pressed')).toBe('false')
  })

  it('Esc in the bar: Replace off first, then the photo let go', async () => {
    await draw()
    press('Replace')
    act(() => {
      fireEvent.keyDown(button('Rotate'), { key: 'Escape' })
    })
    expect(getReplace().on).toBeNull()
    expect(getView().pickedFrame).toBe('left')
    act(() => {
      fireEvent.keyDown(button('Rotate'), { key: 'Escape' })
    })
    expect(getView().pickedFrame).toBeNull()
  })

  it('the picked photo gone from the spread: no bar', async () => {
    await draw()
    act(() => {
      dispatchBookOp({ type: 'unplace', spreadId: 's1', frameId: 'left' })
    })
    expect(screen.queryByRole('toolbar', { name: 'Photo' })).toBeNull()
  })

  it('no paper drawn yet: the bar waits hidden', async () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      ...RECT,
      width: 0,
      right: 0,
      bottom: RECT.height,
      toJSON: () => RECT,
    })
    await draw()
    const hidden = document.querySelector<HTMLElement>('.pk-pbar')
    expect(hidden?.style.visibility).toBe('hidden')
    expect(screen.queryByRole('toolbar', { name: 'Photo' })).toBeNull()
  })
})
