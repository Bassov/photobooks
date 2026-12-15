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
  dispatchBookOp,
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

  it('the texts are typed in place: Enter keeps, one undo step; Esc returns the words', () => {
    const { container } = render(<CoverScreen />)
    const text = (panel: 'front' | 'back' | 'spine') =>
      getBookStoreSnapshot().book.cover[panel].text
    // the empty back says what goes there; a click starts typing it
    fireEvent.click(screen.getByRole('button', { name: /^Back text: / }))
    const back = screen.getByRole('textbox', { name: 'Back text' })
    fireEvent.change(back, { target: { value: 'Ten days north' } })
    expect(
      container.querySelector('.pk-covertext[data-place="back"]')?.textContent,
    ).toContain('Ten days north')
    fireEvent.keyDown(back, { key: 'Enter' })
    expect(text('back')).toBe('Ten days north')
    // Esc on the title: its words stay
    const before = text('front')
    fireEvent.click(screen.getByRole('button', { name: /^Front title: / }))
    const title = screen.getByRole('textbox', { name: 'Front title' })
    fireEvent.change(title, { target: { value: 'Gone' } })
    fireEvent.keyDown(title, { key: 'Escape' })
    expect(text('front')).toBe(before)
    expect(screen.queryByRole('textbox')).toBeNull()
    act(() => {
      undoBook()
    })
    expect(text('back')).toBe('')
  })

  it('the spine is typed in its field over the front', () => {
    render(<CoverScreen />)
    fireEvent.click(screen.getByRole('button', { name: /^Spine text: / }))
    const field = screen.getByRole('textbox', { name: 'Spine text' })
    fireEvent.change(field, { target: { value: 'Islands' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(getBookStoreSnapshot().book.cover.spine.text).toBe('Islands')
    // Esc in the field: the spine's words stay
    fireEvent.click(screen.getByRole('button', { name: /^Spine text: / }))
    const again = screen.getByRole('textbox', { name: 'Spine text' })
    fireEvent.change(again, { target: { value: 'Gone' } })
    fireEvent.keyDown(again, { key: 'Escape' })
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(getBookStoreSnapshot().book.cover.spine.text).toBe('Islands')
  })

  it('Type only sets the title place in lines', () => {
    act(() => {
      dispatchBookOp({
        type: 'setCoverText',
        panel: 'front',
        text: 'Islands of the north',
      })
    })
    const { container } = render(<CoverScreen />)
    const title = container.querySelector(
      '.pk-coverset-face[data-face="front"] .pk-covertext[data-place="title"]',
    )
    expect(
      title?.querySelectorAll('.pk-covertext-line').length,
    ).toBeGreaterThan(0)
  })
})
