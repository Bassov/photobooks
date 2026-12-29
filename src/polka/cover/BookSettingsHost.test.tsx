import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { genericPrintProfile, printIssues, type PrintProfile } from '../../core'
import { largeBook, makeBook } from '../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  newestStep,
  resetBookStore,
} from '../../editor/bookStore'
import {
  resetPrintProfilesForTests,
  savePrintProfile,
} from '../../editor/printProfilesStore'
import { clearToasts, editorToasts } from '../editor/state/toasts'
import { BookSettingsHost } from './BookSettingsHost'
import { NOT_HERE, shopWords } from './shopWords'

/** Lulu's numbers as a shop of the library's own, its name with a middot. */
const LULU: PrintProfile = {
  ...genericPrintProfile(),
  id: 'custom-lulu',
  name: 'Lulu · Photo book',
  basedOn: 'Generic',
  trimMinMm: 152,
  trimMaxMm: 305,
  bleedMinMm: 3.175,
  bleedMaxMm: 3.175,
  safeMarginMm: 12.7,
  pageCount: { min: 24, step: 2, max: 240 },
}

/** The warnings drawn, each as one line. */
const warnings = () =>
  [...document.querySelectorAll('.pk-bs-warn')].map((el) =>
    el.textContent.replace(/\s+/g, ' ').trim(),
  )

/** 13 spreads (24 pages), 4 photos on each, landscape A4. */
function seed() {
  resetBookStore({
    book: makeBook({
      ...largeBook(13, 52),
      settings: { trim: { widthMm: 297, heightMm: 210 } },
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const book = () => getBookStoreSnapshot().book

function open(onClose = vi.fn()) {
  render(
    <>
      <header className="pk-topbar">
        <button type="button" className="pk-size">
          29.7 × 21 cm
        </button>
      </header>
      <BookSettingsHost onClose={onClose} />
    </>,
  )
  return onClose
}

beforeEach(seed)

afterEach(() => {
  cleanup()
  clearToasts()
  resetPrintProfilesForTests()
  resetBookStore()
})

describe('BookSettingsHost', () => {
  it('draws the kit’s Book settings on the book', () => {
    open()
    expect(screen.getByRole('dialog', { name: 'Book settings' })).toBeTruthy()
    expect(
      screen.getByRole<HTMLInputElement>('textbox', { name: 'Width' }).value,
    ).toBe('297')
    expect(
      screen.getByRole<HTMLInputElement>('textbox', { name: 'Pages' }).value,
    ).toBe('24')
    expect(document.querySelector('.pk-bs-note')?.textContent).toBe(
      '20–120, in twos',
    )
  })

  it('turns the book: the sides swap', () => {
    open()
    fireEvent.click(screen.getByRole('radio', { name: 'Portrait' }))
    expect(book().settings.trim).toEqual({ widthMm: 210, heightMm: 297 })
  })

  it('hangs from the size button', () => {
    open()
    expect(
      document.querySelector('.pk-bs')?.getAttribute('data-placement'),
    ).toBe('bottom')
  })

  it('a typed W equal to a named size reads Custom', () => {
    open()
    const w = screen.getByRole<HTMLInputElement>('textbox', { name: 'Width' })
    const typeW = (text: string) => {
      fireEvent.change(w, { target: { value: text } })
      fireEvent.blur(w)
    }
    typeW('280')
    expect(book().settings.trim).toEqual({ widthMm: 280, heightMm: 210 })
    typeW('297')
    expect(book().settings.trim).toEqual({ widthMm: 297, heightMm: 210 })
    expect(
      screen.getByRole('button', { name: /Page size/ }).textContent,
    ).toContain('Custom')
  })

  it('Endpapers off writes the book and says nothing', () => {
    open()
    fireEvent.click(screen.getByRole('switch', { name: 'Endpapers' }))
    expect(book().settings.endpapers.enabled).toBe(false)
    expect(editorToasts.visible).toHaveLength(0)
  })

  it('fewer pages: the spread goes, the toast counts its photos, Undo puts it back', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Fewer' }))
    expect(book().spreads).toHaveLength(12)
    const toast = editorToasts.visible.at(-1)
    expect(toast?.text).toBe(
      '1 spread removed. Its 4 photos are back in the tray.',
    )
    act(() => {
      toast?.action?.onAction?.()
    })
    expect(book().spreads).toHaveLength(13)
  })

  it('a new book of 4 pages reads 4; focus and blur add no undo step; More gives the least the shop prints', () => {
    resetBookStore({
      book: makeBook({
        ...largeBook(3, 0),
        settings: { trim: { widthMm: 297, heightMm: 210 } },
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    open()
    const pages = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Pages',
    })
    expect(pages.value).toBe('4')
    fireEvent.focus(pages)
    fireEvent.blur(pages)
    expect(pages.value).toBe('4')
    expect(book().spreads).toHaveLength(3)
    expect(newestStep()).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Fewer' }).hasAttribute('disabled'),
    ).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    expect(pages.value).toBe('20')
  })

  it('more pages say nothing', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    expect(book().spreads).toHaveLength(14)
    expect(editorToasts.visible).toHaveLength(0)
  })

  it('draws the book’s printIssues as shopWords writes them, the shop’s line under the shop', () => {
    savePrintProfile(LULU)
    resetBookStore({
      book: makeBook({
        ...largeBook(11, 0),
        settings: { trim: { widthMm: 150, heightMm: 230 }, bleedMm: 3 },
        printProfile: { id: LULU.id, overrides: {} },
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    open()
    const words = shopWords(printIssues(book(), [LULU]), 'Lulu Photo book')
    expect(words.map((w) => w.lead)).toEqual([
      'Lulu Photo book takes pages from 15.2 cm.',
      'Lulu Photo book takes a bleed of 3.175 mm.',
      'Lulu Photo book prints 24 pages or more.',
    ])
    expect(warnings()).toEqual(words.map((w) => `${w.lead} ${w.rest}`))
    expect(screen.getByText('Bleed 3.175 mm, safe 12.7 mm')).toBeTruthy()
  })

  it('a shop not in this library: its one warning alone', () => {
    resetBookStore({
      book: makeBook({
        ...largeBook(11, 0),
        printProfile: { id: 'photo-world-classic', overrides: {} },
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    open()
    expect(warnings()).toEqual([`${NOT_HERE.lead} ${NOT_HERE.rest}`])
    expect(shopWords(printIssues(book()), 'Generic')).toEqual([NOT_HERE])
  })

  it('a book that fits its shop has no warning', () => {
    open()
    expect(warnings()).toEqual([])
  })

  it('Show off: the page numbers’ rows go off', () => {
    open()
    const position = screen.getByRole('radio', { name: 'Inner' })
    fireEvent.click(screen.getByRole('switch', { name: 'Show' }))
    expect(position.hasAttribute('disabled')).toBe(true)
  })

  it('Esc closes it', () => {
    const onClose = open()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
