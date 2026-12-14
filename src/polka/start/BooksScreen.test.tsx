import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BookSummary } from '../../project'

const session = await vi.hoisted(async () =>
  (await import('./sessionDouble.test-helpers')).createSessionDouble(),
)
vi.mock('../../editor/projectSession', () => session)
vi.mock('../../editor/useCachedCoverUrl', () => ({
  useCachedCoverUrl: () => undefined,
}))

const { BooksScreen } = await import('./BooksScreen')
const { ToastQueue } = await import('../kit')

afterEach(() => {
  cleanup()
  session.reset()
  vi.clearAllMocks()
  vi.useRealTimers()
})

const NOW = 1_800_000_000_000
const BOOKS: BookSummary[] = [
  { id: 'a', title: 'Ruby', spreadCount: 3, editedAtMs: NOW - 1000 },
  {
    id: 'b',
    title: 'Lake',
    spreadCount: 2,
    editedAtMs: NOW - 2000,
    pageWidthMm: 280,
    pageHeightMm: 210,
  },
]

const show = (
  books: readonly BookSummary[] | null = BOOKS,
  props: { relist?: () => void; onEmptied?: () => void } = {},
) => {
  session.patch({
    surface: 'library',
    libraryId: 'lib',
    libraryLabel: 'Polka',
  })
  const relist = props.relist ?? vi.fn()
  render(
    <BooksScreen
      listing={books === null ? null : { books, at: NOW }}
      places={[
        { id: 'p1', width: 213 },
        { id: 'p2', width: 120 },
      ]}
      relist={relist}
      {...(props.onEmptied === undefined ? {} : { onEmptied: props.onEmptied })}
    />,
  )
  return relist
}
const press = (el: Element) => {
  act(() => {
    fireEvent.click(el)
  })
}
const menu = async (title: string, item: string) => {
  const tile = screen
    .getByRole('button', { name: `Open ${title}` })
    .closest('.pk-booktile')
  press(
    within(tile as HTMLElement).getByRole('button', {
      name: 'More',
      description: title,
    }),
  )
  press(await screen.findByRole('menuitem', { name: item }))
}
const folder = () => {
  const name = document.querySelector('.pk-foldername')
  if (name === null) {
    throw new Error('no folder name')
  }
  return name
}
const toastText = () =>
  [...document.querySelectorAll('.pk-toast')].map((t) => t.textContent)
const flush = () => act(() => Promise.resolve())

describe('BooksScreen', () => {
  it('draws the places while the books are read, the head off', () => {
    show(null)

    const grid = document.querySelector('.pk-bookgrid')
    expect(grid?.getAttribute('aria-busy')).toBe('true')
    expect(document.querySelectorAll('.pk-bookplace')).toHaveLength(2)
    expect(screen.getByRole('searchbox')).toHaveProperty('disabled', true)
  })

  it('draws a tile per book with its cover, line and New book off', () => {
    show()

    expect(
      screen.getByRole('button', { name: 'Open Ruby' }).textContent,
    ).toContain('Ruby')
    expect(document.querySelectorAll('.po-tilecover')).toHaveLength(2)
    const book = document.querySelector<HTMLButtonElement>('.pk-bookshead-new')
    expect(book?.disabled).toBe(true)
    expect(book?.dataset.disabled).toBe('true')
    expect(document.querySelector('.pk-foldername')?.textContent).toContain(
      'Polka',
    )
  })

  it('opens a book once, and says why it could not', async () => {
    session.openBookFromLibrary.mockResolvedValueOnce({
      ok: false,
      code: 'corrupted',
    })
    show()
    const cover = screen.getByRole('button', { name: 'Open Lake' })

    press(cover)
    press(cover)
    expect(session.openBookFromLibrary).toHaveBeenCalledOnce()
    expect(session.openBookFromLibrary).toHaveBeenCalledWith('b')
    await waitFor(() => {
      expect(toastText()).toContain('Could not open the book.')
    })

    press(cover)
    expect(session.openBookFromLibrary).toHaveBeenCalledTimes(2)
  })

  it('opens nothing while the session is busy', () => {
    show()
    session.patch({ actionBusy: true })

    press(screen.getByRole('button', { name: 'Open Ruby' }))
    expect(session.openBookFromLibrary).not.toHaveBeenCalled()
  })

  it('renames with the trimmed title and lists again', async () => {
    const relist = show()
    await menu('Ruby', 'Rename')
    const field = await screen.findByRole('textbox')

    fireEvent.change(field, { target: { value: '  Ruby, June  ' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    await flush()
    expect(session.renameBookInLibrary).toHaveBeenCalledWith('a', 'Ruby, June')
    expect(relist).toHaveBeenCalledOnce()
  })

  it.each([['   '], ['Ruby']])('keeps the title for %j', async (value) => {
    show()
    await menu('Ruby', 'Rename')
    const field = await screen.findByRole('textbox')

    fireEvent.change(field, { target: { value } })
    fireEvent.keyDown(field, { key: 'Enter' })
    await flush()
    expect(session.renameBookInLibrary).not.toHaveBeenCalled()
  })

  it('says a rename that failed', async () => {
    session.renameBookInLibrary.mockResolvedValueOnce({
      ok: false,
      code: 'locked-elsewhere',
    })
    const relist = show()
    await menu('Ruby', 'Rename')
    const field = await screen.findByRole('textbox')
    fireEvent.change(field, { target: { value: 'Other' } })
    fireEvent.keyDown(field, { key: 'Enter' })

    await waitFor(() => {
      expect(toastText()).toHaveLength(1)
    })
    expect(relist).not.toHaveBeenCalled()
  })

  it('duplicates and lists again; a failure is said', async () => {
    const relist = show()
    await menu('Lake', 'Duplicate')
    await flush()
    expect(session.duplicateBookInLibrary).toHaveBeenCalledWith('b')
    expect(relist).toHaveBeenCalledOnce()

    session.duplicateBookInLibrary.mockResolvedValueOnce({
      ok: false,
      code: 'corrupted',
    })
    await menu('Lake', 'Duplicate')
    await waitFor(() => {
      expect(toastText()).toContain('Could not duplicate the book.')
    })
  })

  it('asks before removing; Remove says so and lists again', async () => {
    const onEmptied = vi.fn()
    const relist = show(BOOKS, { onEmptied })
    await menu('Lake', 'Remove…')
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Lake')

    press(screen.getByRole('button', { name: 'Remove book' }))
    await waitFor(() => {
      expect(toastText()).toContain('“Lake” removed')
    })
    expect(session.deleteBookInLibrary).toHaveBeenCalledWith('b')
    expect(relist).toHaveBeenCalledOnce()
    expect(onEmptied).not.toHaveBeenCalled()
  })

  it('tells the library screen when the last book is removed', async () => {
    const onEmptied = vi.fn()
    show(BOOKS.slice(0, 1), { onEmptied })
    await menu('Ruby', 'Remove…')
    press(await screen.findByRole('button', { name: 'Remove book' }))

    await waitFor(() => {
      expect(onEmptied).toHaveBeenCalledOnce()
    })
  })

  it('says a remove that failed and removes nothing', async () => {
    session.deleteBookInLibrary.mockResolvedValueOnce({
      ok: false,
      code: 'corrupted',
    })
    const relist = show()
    await menu('Ruby', 'Remove…')
    press(await screen.findByRole('button', { name: 'Remove book' }))

    await waitFor(() => {
      expect(toastText()).toContain('Could not remove the book.')
    })
    expect(relist).not.toHaveBeenCalled()
  })

  it('Cancel removes nothing', async () => {
    show()
    await menu('Ruby', 'Remove…')
    press(await screen.findByRole('button', { name: 'Cancel' }))

    expect(session.deleteBookInLibrary).not.toHaveBeenCalled()
  })

  it('searches; no match says the count and Clear empties it', () => {
    show()
    const search = screen.getByRole('searchbox')

    fireEvent.change(search, { target: { value: 'lak' } })
    expect(screen.queryByRole('button', { name: 'Open Ruby' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Open Lake' })).toBeTruthy()

    fireEvent.change(search, { target: { value: 'norway' } })
    const none = document.querySelector('.pk-nomatch')
    expect(none?.textContent).toContain('2 books')
    press(screen.getByRole('button', { name: /Clear/ }))
    expect((search as HTMLInputElement).value).toBe('')
    expect(document.activeElement).toBe(search)
  })

  it('changes the folder: Books are now kept in, Switch back for 10 s', async () => {
    const relist = show()
    session.changeLibraryFolder.mockImplementationOnce(() => {
      session.patch({ libraryLabel: 'Albums' })
      return Promise.resolve({ ok: true, value: undefined })
    })
    press(folder())
    press(await screen.findByRole('button', { name: 'Choose a folder…' }))

    await waitFor(() => {
      expect(toastText()).toEqual([
        expect.stringContaining('Books are now kept in Albums'),
      ])
    })
    expect(relist).toHaveBeenCalledOnce()

    press(screen.getByRole('button', { name: 'Switch back' }))
    expect(session.selectRecentLibrary).toHaveBeenCalledWith('lib')
  })

  it('closes Books are now kept in after 10 s', async () => {
    const close = vi.spyOn(ToastQueue.prototype, 'close')
    show()
    session.changeLibraryFolder.mockImplementationOnce(() => {
      session.patch({ libraryLabel: 'Albums' })
      return Promise.resolve({ ok: true, value: undefined })
    })
    press(folder())
    const choose = await screen.findByRole('button', {
      name: 'Choose a folder…',
    })
    vi.useFakeTimers()
    press(choose)
    await flush()
    await flush()
    expect(toastText()).toHaveLength(1)

    act(() => {
      vi.advanceTimersByTime(9_999)
    })
    expect(close).not.toHaveBeenCalledWith('library-changed')
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(close).toHaveBeenCalledWith('library-changed')
    close.mockRestore()
  })

  it('says nothing when the same folder or no folder is chosen', async () => {
    session.changeLibraryFolder.mockResolvedValueOnce({
      ok: false,
      code: 'permission-required',
    })
    const relist = show()
    press(folder())
    press(await screen.findByRole('button', { name: 'Choose a folder…' }))
    await flush()
    expect(relist).not.toHaveBeenCalled()

    press(folder())
    press(await screen.findByRole('button', { name: 'Choose a folder…' }))
    await flush()
    expect(relist).toHaveBeenCalledOnce()
    expect(toastText()).toEqual([])
  })
})
