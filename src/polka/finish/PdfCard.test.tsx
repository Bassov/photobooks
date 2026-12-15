import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExportFileHandle } from '../../project'

const print = vi.hoisted(() => ({
  startPrint: vi.fn(),
  retryPrint: vi.fn(),
  openPrintedPdf: vi.fn(() => Promise.resolve()),
}))
vi.mock('../../editor/print/startPrint', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...print,
}))

const { finishRuns } = await import('../../editor/finish/finishRuns')
const { PDF_OPTIONS_KEY } = await import('../../editor/finish/pdfOptions')
const { printStore } = await import('../../editor/print/printStore')
const { resetBookStore } = await import('../../editor/bookStore')
const { makeBook, makeSpread } = await import('../../core/testing/fixtures')
const { checkSeam } = await import('./useCheck')
const { PdfCard } = await import('./PdfCard')

const realRun = checkSeam.run

const handle = (name: string): ExportFileHandle => ({
  kind: 'file',
  name,
  getFile: () => Promise.resolve(new File([], name)),
  createWritable: () => Promise.reject(new Error('read only')),
})
const PAGES = handle('ruby-A5.pdf')
const COVER = handle('ruby-A5-cover.pdf')
const NO_SKIP = { count: 0, pages: [], cover: false }

const book = makeBook({
  title: 'Ruby',
  spreads: Array.from({ length: 10 }, (_, i) =>
    makeSpread({ id: `s${String(i)}` }),
  ),
})

const onShow = vi.fn()
const button = (name: string | RegExp) => screen.getByRole('button', { name })
/** The card's own hidden status line. */
const cardStatus = () =>
  document.querySelector('.pk-out-status')?.textContent ?? null

beforeEach(() => {
  checkSeam.run = () => Promise.resolve([])
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  checkSeam.run = realRun
  // whatever a test left (a run, an end) back to idle
  printStore.dispatch({ type: 'failed', code: 'other', library: '' })
  printStore.dispatch({ type: 'expire' })
  printStore.dispatch({ type: 'seen' })
  finishRuns.sheetClosed()
  vi.clearAllMocks()
  localStorage.clear()
  resetBookStore()
})

describe('PdfCard', () => {
  it('Save PDF prints the book with the kept marks and layout', () => {
    localStorage.setItem(
      PDF_OPTIONS_KEY,
      JSON.stringify({
        [book.id]: { layout: '2up', bleed: false, open: true },
      }),
    )
    render(<PdfCard onShow={onShow} />)
    expect(
      screen
        .getByRole('radio', { name: '2 pages a side' })
        .getAttribute('aria-checked'),
    ).toBe('true')
    fireEvent.click(button('Save PDF'))
    expect(print.startPrint).toHaveBeenCalledWith(false, '2up')
    expect(print.retryPrint).not.toHaveBeenCalled()
  })

  it('writes a change of the options at once, the open row too', () => {
    render(<PdfCard onShow={onShow} />)
    fireEvent.click(button(/^Options/))
    expect(JSON.parse(localStorage.getItem(PDF_OPTIONS_KEY) ?? '{}')).toEqual({
      [book.id]: { layout: 'single', bleed: true, open: true },
    })
  })

  it('running: the step, the percent, the button busy and focused', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    render(<PdfCard onShow={onShow} />)
    // at rest the card takes no focus and says nothing
    expect(focus).not.toHaveBeenCalled()
    expect(cardStatus()).toBe('')
    act(() => {
      printStore.dispatch({ type: 'start', sheets: 26 })
      printStore.dispatch({ type: 'progress', painted: 13 })
    })
    await waitFor(() => {
      expect(
        screen.getByRole('progressbar').getAttribute('aria-valuetext'),
      ).toBe('Page 14 of 26, 46 %')
    })
    const busy = button(/Saving PDF…/)
    expect(busy.getAttribute('data-pending')).toBe('true')
    expect(document.activeElement).toBe(busy)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(cardStatus()).toBe('Saving the PDF')
    focus.mockRestore()
  })

  it('done: the pages are the book’s at the press, an edit after it aside', () => {
    render(<PdfCard onShow={onShow} />)
    fireEvent.click(button('Save PDF'))
    act(() => {
      resetBookStore({
        book: makeBook({
          spreads: Array.from({ length: 20 }, (_, i) =>
            makeSpread({ id: `t${String(i)}` }),
          ),
        }),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      printStore.dispatch({ type: 'start', sheets: 18 })
      printStore.dispatch({
        type: 'done',
        file: 'ruby-A5.pdf',
        layout: 'single',
        sheets: 18,
        bytes: 1_048_576,
        skipped: NO_SKIP,
        handle: PAGES,
        cover: null,
        library: 'Family',
      })
    })
    expect(screen.getByText('18 pages, 1 MB')).toBeTruthy()
    expect(cardStatus()).toBe('The PDF is ready')
    expect(document.activeElement).toBe(button('Open pages'))
    // no cover file: no Open cover
    expect(screen.queryByRole('button', { name: 'Open cover' })).toBeNull()
  })

  it('done on another book: its own pages now, not the pressed book’s', () => {
    render(<PdfCard onShow={onShow} />)
    fireEvent.click(button('Save PDF'))
    act(() => {
      resetBookStore({
        book: makeBook({
          id: 'book-2',
          spreads: Array.from({ length: 20 }, (_, i) =>
            makeSpread({ id: `t${String(i)}` }),
          ),
        }),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      printStore.dispatch({ type: 'start', sheets: 38 })
      printStore.dispatch({
        type: 'done',
        file: 'other.pdf',
        layout: 'single',
        sheets: 38,
        bytes: 1_048_576,
        skipped: NO_SKIP,
        handle: PAGES,
        cover: null,
        library: 'Family',
      })
    })
    expect(screen.queryByText('18 pages, 1 MB')).toBeNull()
    expect(screen.getByText(/^\d+ pages, 1 MB$/)).toBeTruthy()
  })

  it('done: one row a file with the pages at the press; Open pages and Open cover open each', () => {
    render(<PdfCard onShow={onShow} />)
    fireEvent.click(button('Save PDF'))
    act(() => {
      printStore.dispatch({ type: 'start', sheets: 18 })
      printStore.dispatch({
        type: 'done',
        file: 'ruby-A5.pdf',
        layout: 'single',
        sheets: 18,
        bytes: 52_323_942,
        skipped: { count: 2, pages: [3, 12], cover: true },
        handle: PAGES,
        cover: { file: 'ruby-A5-cover.pdf', bytes: 3_040_870, handle: COVER },
        library: 'Family',
      })
    })
    expect(screen.getByText('ruby-A5.pdf')).toBeTruthy()
    expect(screen.getByText('18 pages, 49.9 MB')).toBeTruthy()
    expect(screen.getByText('cover, 2.9 MB')).toBeTruthy()
    expect(screen.getByText('pages 3, 12, cover')).toBeTruthy()
    expect(screen.getByText('Saved in Family/exports.')).toBeTruthy()
    fireEvent.click(button('Open pages'))
    expect(print.openPrintedPdf).toHaveBeenLastCalledWith(PAGES)
    fireEvent.click(button('Open cover'))
    expect(print.openPrintedPdf).toHaveBeenLastCalledWith(COVER)
  })

  it('a booklet done: one file, the fold words, Open PDF', () => {
    render(<PdfCard onShow={onShow} />)
    act(() => {
      printStore.dispatch({ type: 'start', sheets: 18, layout: '4up' })
      printStore.dispatch({
        type: 'done',
        file: 'ruby-A5-4up.pdf',
        layout: '4up',
        sheets: 3,
        bytes: 1_048_576,
        skipped: NO_SKIP,
        handle: PAGES,
        cover: null,
        library: 'Family',
      })
    })
    expect(screen.getByText(/pages on 3 sheets, 1 MB$/)).toBeTruthy()
    expect(screen.getByText(/flip on the long edge/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Open cover' })).toBeNull()
    fireEvent.click(button('Open PDF'))
    expect(print.openPrintedPdf).toHaveBeenLastCalledWith(PAGES)
  })

  it('failed: the reason, Try again runs the same snapshot', () => {
    render(<PdfCard onShow={onShow} />)
    act(() => {
      printStore.dispatch({ type: 'start', sheets: 18 })
      printStore.dispatch({ type: 'failed', code: 'access', library: 'Family' })
    })
    expect(screen.getByText('The PDF was not saved')).toBeTruthy()
    expect(screen.getByText(/Polka cannot write to “Family”/)).toBeTruthy()
    fireEvent.click(button('Try again'))
    expect(print.retryPrint).toHaveBeenCalledWith(true, 'single')
    expect(print.startPrint).not.toHaveBeenCalled()
  })
})
