import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import { getSpreadIdsSnapshot, resetBookStore } from '../../editor/bookStore'
import { resetThumbCache, setThumbUrl } from '../../editor/thumbCache'
import { clearToasts } from '../editor/state/toasts'
import { getView, resetView } from '../editor/state/view'
import { PlanHost } from './PlanHost'

function seed(endpaperAsset?: string): void {
  const book = makeBook({
    spreads: ['a', 'b', 'c'].map((id) => makeSpread({ id, frames: [] })),
    settings: { endpapers: { enabled: true, same: false } },
  })
  resetBookStore({
    book: {
      ...book,
      cover: {
        ...book.cover,
        style: { ...book.cover.style, backFill: '#123456' },
      },
      endpapers: {
        front: endpaperAsset === undefined ? {} : { assetId: endpaperAsset },
        back: {},
      },
    },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const cellsOf = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('.pk-fp-grid > .pk-fp-cell'),
]

function cellAt(container: HTMLElement, at: number): HTMLElement {
  const cell = cellsOf(container)[at]
  if (cell === undefined) throw new Error(`no cell ${String(at)}`)
  return cell
}

function paperAt(container: HTMLElement, at: number): Element {
  const paper = cellAt(container, at).querySelector('.pk-fp-paper')
  if (paper === null) throw new Error(`no paper in cell ${String(at)}`)
  return paper
}

/** A layout for happy-dom (it has none): one column of cells 120 tall, spread papers 266 × 99.75, a scrollport
 *  300 tall at the top; `scroll(y)` moves the grid up as a scroll by `y` would. */
function stubLayout() {
  let gridTop = 0
  const rect = (x: number, y: number, w: number, h: number) =>
    ({
      x,
      y,
      left: x,
      top: y,
      width: w,
      height: h,
      right: x + w,
      bottom: y + h,
      toJSON: () => ({}),
    }) as DOMRect
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      if (this.classList.contains('pk-fp-grid'))
        return rect(0, gridTop, 266, 720)
      if (this.classList.contains('pk-fp-paper')) return rect(0, 0, 266, 99.75)
      if (this.classList.contains('pk-fp-cell')) return rect(0, 0, 266, 120)
      return rect(0, 0, 266, 300)
    },
  )
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300)
  return {
    scroll(y: number, scroller: Element) {
      gridTop = -y
      fireEvent.scroll(scroller)
      fireEvent.scroll(scroller)
    },
  }
}

function scrollerOf(container: HTMLElement): Element {
  const scroller = container.querySelector('.pk-flatplan')
  if (scroller === null) throw new Error('no scrollport')
  return scroller
}

const drawnPapers = (container: HTMLElement) =>
  cellsOf(container).map((c) => c.querySelector('.po-paper') !== null)

describe('PlanHost', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    cleanup()
    clearToasts()
    resetView()
    resetThumbCache()
    resetBookStore()
  })

  it('draws the kit whole book over the book: cover, endpapers, a cell per spread with its pages', () => {
    seed()
    const { container } = render(<PlanHost />)
    expect(screen.getByRole('region', { name: 'Whole book' })).toBeTruthy()
    const cells = cellsOf(container)
    expect(cells.map((c) => c.dataset.kind)).toEqual([
      'cover',
      'endpaper',
      'spread',
      'spread',
      'spread',
      'endpaper',
    ])
    expect(
      cells.map((c) => c.querySelector('.pk-fp-label')?.textContent),
    ).toEqual([
      expect.stringContaining('Cover'),
      expect.stringContaining('Endpaper'),
      expect.stringContaining('1'),
      expect.stringContaining('2–3'),
      expect.stringContaining('4'),
      expect.stringContaining('Endpaper'),
    ])
    // the cover is the shelf's front; the endpapers stand in the cover's cloth
    expect(cells[0]?.querySelector('.po-tilecover')).not.toBeNull()
    const tint = cells[1]
      ?.querySelector<HTMLElement>('.pk-fp-endpaper')
      ?.style.getPropertyValue('--pk-fp-tint')
    expect(tint).toContain('#123456')
  })

  it('a click on a spread opens it; the cover and the endpapers open nothing', () => {
    seed()
    const { container } = render(<PlanHost />)
    fireEvent.click(paperAt(container, 0))
    fireEvent.click(paperAt(container, 1))
    expect(getView().view).toBe('book')
    fireEvent.click(paperAt(container, 3))
    expect(getView()).toMatchObject({ view: 'spread', spreadId: 'b' })
  })

  it('the cells follow the book: a delete from the keys leaves its cell', () => {
    seed()
    const { container } = render(<PlanHost />)
    const cell = cellAt(container, 3)
    act(() => {
      cell.focus()
    })
    fireEvent.keyDown(cell, { key: 'Delete' })
    expect([...getSpreadIdsSnapshot()]).toEqual(['a', 'c'])
    expect(
      cellsOf(container).filter((c) => c.dataset.kind === 'spread'),
    ).toHaveLength(2)
  })

  it('draws the papers of the rows in view and one row more, at the cell width; a scroll moves the window', async () => {
    const layout = stubLayout()
    seed()
    const { container } = render(<PlanHost />)
    // 300 tall, rows of 120: rows 0–2 meet the view, row 3 is the one below; row 4 (spread `c`) waits
    expect(drawnPapers(container)).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
    ])
    // the pair's width: the fixture's square pages make a 2:1 pair, which the cell's 99.75 height holds at 199.5
    const pair = cellAt(container, 3).querySelector<HTMLElement>('.po-paper')
    expect(pair?.style.width).toBe('199.5px')
    const scroller = scrollerOf(container)
    layout.scroll(400, scroller)
    // rows 3–5 meet the view, row 2 is the one above: the first spread's paper goes
    await waitFor(() => {
      expect(drawnPapers(container)).toEqual([
        false,
        false,
        true,
        true,
        true,
        false,
      ])
    })
    layout.scroll(560, scroller)
    await waitFor(() => {
      expect(drawnPapers(container)).toEqual([
        false,
        false,
        false,
        true,
        true,
        false,
      ])
    })
  })

  it('an endpaper photo lies across its cell once its thumb is in', async () => {
    seed('ph')
    const { container } = render(<PlanHost />)
    const front = () => cellsOf(container)[1]?.querySelector('img')
    expect(front()).toBeFalsy()
    act(() => {
      setThumbUrl('ph', new ArrayBuffer(4), 'image/jpeg')
    })
    await waitFor(() => {
      expect(front()).toBeTruthy()
    })
    expect(cellsOf(container)[5]?.querySelector('img')).toBeFalsy()
  })
})
