import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import { CoverScreen } from './CoverScreen'

/** happy-dom has no font set; the kit's spine fit listens to it. */
beforeAll(() => {
  if ('fonts' in document) return
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: new EventTarget(),
  })
})

/** A 280 × 210 book of 110 pages with no photo on its cover. */
function seed(): void {
  let book = makeBook()
  book = applyBookOp(book, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  book = applyBookOp(book, { type: 'setPageCount', pages: 110 })
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const titleFont = () => getBookStoreSnapshot().book.cover.style.titleFont

describe('CoverScreen', () => {
  beforeEach(seed)
  afterEach(() => {
    cleanup()
    resetBookStore()
  })

  it('draws the set over the book: the three faces, the spine note, the bar', () => {
    const { container } = render(<CoverScreen />)
    expect(screen.getByRole('group', { name: 'Cover' })).toBeTruthy()
    const faces = container.querySelectorAll('.pk-coverset-face')
    expect([...faces].map((f) => f.getAttribute('data-face'))).toEqual([
      'back',
      'spine',
      'front',
    ])
    expect(container.querySelector('.pk-tnote')?.textContent).toBe(
      'Spine 30 mm for 110 pages',
    )
    const front = container.querySelector('.pk-coverset-face .pk-cover-C')
    expect(front).toBeTruthy()
    expect(screen.getByRole('toolbar', { name: 'Cover' })).toBeTruthy()
  })

  it('a pick in the Title font list sets the title font, one undo step back', async () => {
    render(<CoverScreen />)
    fireEvent.click(screen.getByRole('button', { name: /^Title font: / }))
    const inter = await screen.findByRole('option', { name: 'Inter' })
    expect(screen.queryByText(/Add a font file/)).toBeNull()
    fireEvent.click(inter)
    await waitFor(() => {
      expect(titleFont()).toBe('sans')
    })
    act(() => {
      undoBook()
    })
    expect(titleFont()).toBe('serif-italic')
  })
})
