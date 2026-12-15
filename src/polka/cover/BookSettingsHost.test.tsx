import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { largeBook, makeBook } from '../../core/testing/fixtures'
import { getBookStoreSnapshot, resetBookStore } from '../../editor/bookStore'
import { clearToasts, editorToasts } from '../editor/state/toasts'
import { BookSettingsHost } from './BookSettingsHost'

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

  it('more pages say nothing', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    expect(book().spreads).toHaveLength(14)
    expect(editorToasts.visible).toHaveLength(0)
  })

  it('Esc closes it', () => {
    const onClose = open()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
