import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../editor/bookStore'
import { clearToasts, editorToasts } from '../state/toasts'
import { RowHost, SAID_MS } from './RowHost'
import { closeMaster, getMasterEdit } from './state/edit'

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)
const book = () => getBookStoreSnapshot().book

/** Masters A (default) and B `Chapter` on spread 2. */
function seed(edit: (book: Book) => Book = (b) => b): void {
  resetBookStore({
    book: edit(
      run(
        makeBook({
          spreads: ['s1', 's2', 's3'].map((id) =>
            makeSpread({ id, frames: [] }),
          ),
        }),
        { type: 'addParent', id: 'parent-1', letter: true },
        { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
        { type: 'setDefaultParent', parentId: 'parent-1' },
        { type: 'setSpreadParent', spreadId: 's2', parentId: 'parent-2' },
      ),
    ),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** The row where the whole book draws it: inside `.pk-flatplan`, whose parent holds the status line. */
function show(bookId: string | null = 'book-1') {
  return render(
    <div data-testid="table">
      <section className="pk-flatplan">
        <RowHost bookId={bookId} />
      </section>
    </div>,
  )
}

function cell(letter: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(
    `.pk-mcell[data-letter="${letter}"]`,
  )
  if (found === null) throw new Error(`no master ${letter}`)
  return found
}

const status = () => document.querySelector('.pk-fp-status')

beforeEach(() => {
  seed()
})

afterEach(() => {
  cleanup()
  clearToasts()
  closeMaster()
  localStorage.clear()
  vi.useRealTimers()
})

describe('RowHost', () => {
  it('draws the book’s masters, their counts and New master', () => {
    show()
    expect(screen.getByRole('group', { name: 'Masters' })).toBeTruthy()
    expect(cell('A').getAttribute('aria-label')).toBe(
      'Master A, Untitled, used on 2 spreads, default for new spreads',
    )
    expect(cell('B').getAttribute('aria-label')).toBe(
      'Master B, Chapter, used on 1 spread',
    )
    expect(screen.getByRole('button', { name: 'New master' })).toBeTruthy()
  })

  it('draws each master’s paper by the engine over the master’s grid', () => {
    const { container } = show()
    const paper = cell('B').querySelector('.pk-master-paper')
    const view = paper?.querySelector<HTMLElement>(
      '.spread-view[data-chrome="none"]',
    )
    // the cell's 360 px paper: the engine's spread at its width
    expect(view?.style.width).toBe('360px')
    expect(
      paper?.querySelector('.spread-view-under .pk-grid-under'),
    ).not.toBeNull()
    // the host adds no box of its own around the kit's row
    const wrap = container.querySelector<HTMLElement>('.pk-flatplan > div')
    expect(wrap?.style.display).toBe('contents')
    expect(wrap?.firstElementChild?.classList.contains('pk-mrow')).toBe(true)
  })

  it('redraws a master’s paper when the master changes', () => {
    show()
    const view = () =>
      cell('B').querySelector('.spread-view[data-chrome="none"]')
    const before = view()?.innerHTML
    act(() => {
      dispatchBookOp({
        type: 'addTextFrame',
        spreadId: 'parent-2',
        rect: { x: 20, y: 20, width: 80, height: 20 },
      })
    })
    expect(view()?.innerHTML).not.toBe(before)
  })

  it('makes an Untitled master that takes the focus', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'New master' }))
    expect(book().parents?.map((p) => p.name)).toEqual([
      'Master A',
      'Chapter',
      'Untitled',
    ])
    // P32a: its page opens with the name picked; back from it the new cell has the focus
    const made = book().parents?.[2]?.id
    expect(getMasterEdit()).toEqual({
      parentId: made,
      picked: true,
      opener: '.pk-mcell[data-key="C"]',
    })
  })

  it('opens a master’s page on a click, back to its cell', () => {
    show()
    fireEvent.click(cell('B'))
    expect(getMasterEdit()).toEqual({
      parentId: 'parent-2',
      picked: false,
      opener: '.pk-mcell[data-key="B"]',
    })
  })

  it('renames in place with F2', () => {
    show()
    fireEvent.keyDown(cell('B'), { key: 'F2' })
    const field = screen.getByRole('textbox', { name: 'Name of master B' })
    fireEvent.change(field, { target: { value: '  Openers ' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(book().parents?.[1]?.name).toBe('Openers')
  })

  it('moves the default and says so for 2500 ms', () => {
    vi.useFakeTimers()
    show()
    fireEvent.keyDown(cell('B'), { key: 'F10', shiftKey: true })
    fireEvent.click(
      screen.getByRole('menuitem', { name: /Default for new spreads/ }),
    )
    expect(book().defaultParentId).toBe('parent-2')
    expect(status()?.textContent).toBe('New spreads take master B now')
    expect(status()?.querySelector('b')?.textContent).toBe('master B')
    expect(status()?.parentElement).toBe(screen.getByTestId('table'))
    act(() => {
      vi.advanceTimersByTime(SAID_MS - 1)
    })
    expect(status()).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(status()).toBeNull()
  })

  it('starts the 2500 ms again with a new sentence, drawn anew', () => {
    vi.useFakeTimers()
    show()
    fireEvent.keyDown(cell('A'), { key: 'Delete' })
    const first = status()
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    fireEvent.keyDown(cell('A'), { key: 'Delete' })
    expect(status()).not.toBe(first)
    act(() => {
      vi.advanceTimersByTime(SAID_MS - 1)
    })
    expect(status()?.textContent).toBe('Make another master the default first')
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(status()).toBeNull()
  })

  it('says why the default is not deleted', () => {
    show()
    fireEvent.keyDown(cell('A'), { key: 'Delete' })
    expect(book().parents).toHaveLength(2)
    expect(status()?.textContent).toBe('Make another master the default first')
  })

  it('deletes another master with Del: the toast has Undo', () => {
    show()
    fireEvent.keyDown(cell('B'), { key: 'Delete' })
    expect(book().parents?.map((p) => p.id)).toEqual(['parent-1'])
    const toast = editorToasts.visible[0]
    expect(toast?.text).toBe('Master B deleted. Pages 2–3 use master A now')
    act(() => {
      toast?.action?.onAction?.()
    })
    expect(cell('B')).toBeTruthy()
  })

  it('keeps the fold per book', () => {
    const { unmount } = show()
    const head = screen.getByRole('button', { name: 'Masters' })
    fireEvent.click(head)
    expect(localStorage.getItem('polka.mastersFolded.book-1')).toBe('1')
    unmount()
    show()
    expect(
      screen
        .getByRole('button', { name: 'Masters' })
        .getAttribute('aria-expanded'),
    ).toBe('false')
    cleanup()
    const { rerender } = show('book-2')
    const expanded = () =>
      screen
        .getByRole('button', { name: 'Masters' })
        .getAttribute('aria-expanded')
    expect(expanded()).toBe('true')
    // another book in the same row: its own fold
    rerender(
      <div data-testid="table">
        <section className="pk-flatplan">
          <RowHost bookId="book-1" />
        </section>
      </div>,
    )
    expect(expanded()).toBe('false')
  })

  it('keeps no fold without a book', () => {
    localStorage.setItem('polka.mastersFolded.null', '1')
    show(null)
    const head = screen.getByRole('button', { name: 'Masters' })
    expect(head.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(head)
    expect(localStorage.length).toBe(1)
  })

  it('gives the masters’ photo frames to their spreads as it opens', () => {
    seed((b) => ({
      ...b,
      parents: b.parents?.map((p, i) =>
        i === 0 ? { ...p, frames: [makeFrame({ id: 'logo' })] } : p,
      ),
    }))
    show()
    expect(book().parents?.[0]?.frames).toEqual([])
    expect(book().spreads.map((s) => s.frames.length)).toEqual([1, 0, 1])
  })

  it('gives them away while it stands, too', () => {
    show()
    act(() => {
      dispatchBookOp({
        type: 'addFrame',
        spreadId: 'parent-2',
        rect: { x: 20, y: 20, width: 40, height: 30 },
      })
    })
    expect(book().parents?.[1]?.frames).toEqual([])
    expect(book().spreads.map((s) => s.frames.length)).toEqual([0, 1, 0])
  })

  it('says nothing without the whole book around it', () => {
    render(<RowHost bookId="book-1" />)
    fireEvent.keyDown(cell('A'), { key: 'Delete' })
    expect(status()).toBeNull()
    expect(within(document.body).queryByText(/default first/)).toBeNull()
  })
})
