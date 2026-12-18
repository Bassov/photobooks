import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { getBookStoreSnapshot, resetBookStore } from '../../../editor/bookStore'
import { clearToasts } from '../state/toasts'
import { masterOf } from './mastersModel'
import { masterTag } from './masterTag'
import { closeMaster, getMasterEdit } from './state/edit'

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)
const letterOf = (i: number) => {
  const { book } = getBookStoreSnapshot()
  const spread = book.spreads[i]
  return spread === undefined ? 'gone' : masterOf(book, spread)
}

/** Masters A (default) and B `Chapter`; spread 3 has none. */
function seed(): void {
  resetBookStore({
    book: run(
      makeBook({
        spreads: ['s1', 's2', 's3'].map((id) => makeSpread({ id, frames: [] })),
      }),
      { type: 'addParent', id: 'parent-1', letter: true },
      { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
      { type: 'setDefaultParent', parentId: 'parent-1' },
      { type: 'setSpreadParent', spreadId: 's3', parentId: null },
    ),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** The tag in its spread's cell, as `Plan` draws it. */
function show(index: number, pages: string) {
  render(
    <div className="pk-fp-cell" tabIndex={0} data-testid="cell">
      {masterTag(index, pages)}
    </div>,
  )
  return screen.getByRole('button', { name: new RegExp(`pages ${pages}`) })
}

/** The menu's rows (the letter and name stand an em space apart). */
const rows = () =>
  screen
    .getAllByRole('menuitem')
    .map((row) => row.textContent.replace(/\s/g, ' '))

beforeEach(() => {
  seed()
})

afterEach(() => {
  cleanup()
  clearToasts()
  closeMaster()
})

describe('masterTag', () => {
  it('names the spread’s master and lists the masters, the tick on its own, then Edit master', () => {
    const tag = show(0, '1')
    expect(tag.textContent).toBe('A')
    expect(tag.getAttribute('aria-label')).toBe('Master of pages 1: A Untitled')
    fireEvent.keyDown(tag, { key: 'ArrowDown' })
    expect(rows()).toEqual([
      'A Untitled✓',
      'B Chapter',
      'None',
      'Edit master A',
    ])
  })

  it('counts the spread’s changes as the Master section lists them', () => {
    expect(show(0, '1').getAttribute('data-changed')).toBe('0')
    cleanup()
    const { book } = getBookStoreSnapshot()
    resetBookStore({
      book: {
        ...book,
        spreads: book.spreads.map((s) =>
          s.id === 's2'
            ? {
                ...s,
                parentOverrides: {
                  frames: [{ ...makeFrame({ id: 'c1' }), overridesId: 'm1' }],
                },
              }
            : s,
        ),
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    expect(show(1, '2–3').getAttribute('data-changed')).toBe('1')
  })

  it('Edit master A opens its page, back to this tag', () => {
    const tag = show(1, '2–3')
    fireEvent.keyDown(tag, { key: 'ArrowDown' })
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit master A' }))
    expect(getMasterEdit()).toEqual({
      parentId: 'parent-1',
      picked: false,
      opener: '.pk-mtag[aria-label^="Master of pages 2–3:"]',
    })
  })

  it('a spread with no master: None, ticked, and no last row', () => {
    const tag = show(2, '4–5')
    expect(tag.textContent).toBe('None')
    expect(tag.getAttribute('aria-label')).toBe('Master of pages 4–5: none')
    fireEvent.keyDown(tag, { key: 'ArrowDown' })
    expect(rows()).toEqual(['A Untitled', 'B Chapter', 'None✓'])
  })

  it('a pick applies the master; None takes it away', () => {
    const tag = show(1, '2–3')
    fireEvent.keyDown(tag, { key: 'ArrowDown' })
    fireEvent.click(screen.getByRole('menuitem', { name: 'B Chapter' }))
    expect(letterOf(1)).toBe('B')
    expect(tag.textContent).toBe('B')
    fireEvent.keyDown(tag, { key: 'ArrowDown' })
    fireEvent.click(screen.getByRole('menuitem', { name: 'None' }))
    expect(letterOf(1)).toBeNull()
  })

  it('Tab from the focused spread goes to its tag, Shift Tab back', () => {
    const tag = show(0, '1')
    const cell = screen.getByTestId('cell')
    cell.focus()
    fireEvent.keyDown(cell, { key: 'Tab' })
    expect(document.activeElement).toBe(tag)
    fireEvent.keyDown(tag, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(cell)
  })

  it('draws nothing for a spread the book no longer has', () => {
    render(<div>{masterTag(9, '19–20')}</div>)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
