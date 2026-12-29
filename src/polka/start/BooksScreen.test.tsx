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
const making = vi.hoisted(() => ({
  makeBookFromFolder: vi.fn(),
  pickFolderWithDirectoryPicker: vi.fn(),
}))
vi.mock('../../editor/session/bookFromFolder', () => making)
vi.mock('../../photo/pickPhotos', () => making)
vi.mock('../../editor/useCachedCoverUrl', () => ({
  useCachedCoverUrl: () => undefined,
}))

const { BooksScreen } = await import('./BooksScreen')
const { ToastQueue } = await import('../kit')

afterEach(() => {
  cleanup()
  session.reset()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const NOW = 1_800_000_000_000
const at = (id: string, title: string, ago: number): BookSummary => ({
  id,
  title,
  spreadCount: 3,
  editedAtMs: NOW - ago,
})
/** Newest first: Ruby, Lake, Hill, Moor. */
const FOUR = [
  at('a', 'Ruby', 1000),
  { ...at('b', 'Lake', 2000), pageWidthMm: 280, pageHeightMm: 210 },
  at('c', 'Hill', 3000),
  at('d', 'Moor', 4000),
]
const BOOKS = FOUR.slice(0, 2)

const screenOf = (books: readonly BookSummary[] | null, relist: () => void) => (
  <BooksScreen
    listing={books === null ? null : { books, at: NOW }}
    places={[
      { id: 'p1', width: 213 },
      { id: 'p2', width: 120 },
    ]}
    relist={relist}
  />
)
const show = (books: readonly BookSummary[] | null = BOOKS) => {
  session.patch({
    surface: 'library',
    libraryId: 'lib',
    libraryLabel: 'Polka',
  })
  const relist = vi.fn()
  const view = render(screenOf(books, relist))
  return {
    relist,
    relisted: (next: readonly BookSummary[] | null) => {
      view.rerender(screenOf(next, relist))
    },
  }
}
const press = (el: Element) => {
  act(() => {
    fireEvent.click(el)
  })
}
const tileOf = (title: string) => {
  const tile = screen
    .getByRole('button', { name: `Open ${title}` })
    .closest<HTMLElement>('.pk-booktile')
  if (tile === null) {
    throw new Error(`no tile ${title}`)
  }
  return tile
}
const moreOf = (title: string) =>
  within(tileOf(title)).getByRole('button', { name: 'More' })
const menu = async (title: string, item: string) => {
  press(moreOf(title))
  press(await screen.findByRole('menuitem', { name: item }))
}
const folder = () => {
  const name = document.querySelector('.pk-foldername')
  if (name === null) {
    throw new Error('no folder name')
  }
  return name
}
const grid = () => document.querySelector('.pk-bookgrid')
const theGrid = () => {
  const found = grid()
  if (found === null) {
    throw new Error('no grid')
  }
  return found
}
const noMatch = () => document.querySelector<HTMLElement>('.pk-nomatch')
const toastText = () =>
  [...document.querySelectorAll('.pk-toast')].map((t) => t.textContent)
const flush = () => act(() => Promise.resolve())
const rename = async (title: string, value: string) => {
  await menu(title, 'Rename')
  const field = await screen.findByRole('textbox')
  fireEvent.change(field, { target: { value } })
  fireEvent.keyDown(field, { key: 'Enter' })
}
/** The folder is changed to `next` (label and id) when it is chosen. */
const changesTo = (next: {
  libraryLabel?: string | null
  libraryId?: string
}) => {
  session.changeLibraryFolder.mockImplementationOnce(() => {
    session.patch(next)
    return Promise.resolve({ ok: true, value: undefined })
  })
}

describe('BooksScreen', () => {
  it('draws the places while the books are read, the head off', () => {
    show(null)

    expect(grid()?.getAttribute('aria-busy')).toBe('true')
    expect(document.querySelectorAll('.pk-bookplace')).toHaveLength(2)
    expect(screen.getByRole('searchbox')).toHaveProperty('disabled', true)
    expect(noMatch()).toBeNull()
  })

  it('draws a tile per book with its cover, line and New book off', () => {
    show()

    expect(
      screen.getByRole('button', { name: 'Open Ruby' }).textContent,
    ).toContain('Ruby')
    expect(
      document.querySelectorAll('.pk-cover[data-face="front"]'),
    ).toHaveLength(2)
    const book = document.querySelector<HTMLButtonElement>('.pk-bookshead-new')
    expect(book?.disabled).toBe(false)
    expect(book?.dataset.disabled).toBeUndefined()
    expect(folder().textContent).toContain('Polka')
    expect(grid()?.hasAttribute('data-arriving')).toBe(false)
    expect(noMatch()).toBeNull()
  })

  it('fades the books in once they are read', () => {
    const { relisted } = show(null)

    relisted(BOOKS)
    expect(grid()?.hasAttribute('data-arriving')).toBe(true)
    act(() => {
      fireEvent.animationEnd(theGrid(), {
        animationName: 'pk-books-in',
      })
    })
    expect(grid()?.hasAttribute('data-arriving')).toBe(false)
  })

  it('draws nothing for no books', () => {
    show([])

    expect(grid()).toBeNull()
    expect(noMatch()).toBeNull()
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

  it('opens a book with no word', async () => {
    show()

    press(screen.getByRole('button', { name: 'Open Ruby' }))
    await flush()
    expect(session.openBookFromLibrary).toHaveBeenCalledWith('a')
    expect(toastText()).toEqual([])
  })

  it('opens nothing while the session is busy', () => {
    show()
    session.patch({ actionBusy: true })

    press(screen.getByRole('button', { name: 'Open Ruby' }))
    expect(session.openBookFromLibrary).not.toHaveBeenCalled()
  })

  it('renames with the trimmed title and lists again', async () => {
    const { relist } = show()

    await rename('Ruby', '  Ruby, June  ')
    await flush()
    expect(session.renameBookInLibrary).toHaveBeenCalledWith('a', 'Ruby, June')
    expect(relist).toHaveBeenCalledOnce()
  })

  it.each([['   '], ['Ruby']])('keeps the title for %j', async (value) => {
    show()

    await rename('Ruby', value)
    await flush()
    expect(session.renameBookInLibrary).not.toHaveBeenCalled()
  })

  it('says a rename that failed', async () => {
    session.renameBookInLibrary.mockResolvedValueOnce({
      ok: false,
      code: 'locked-elsewhere',
    })
    const { relist } = show()

    await rename('Ruby', 'Other')
    await waitFor(() => {
      expect(toastText()).toHaveLength(1)
    })
    expect(relist).not.toHaveBeenCalled()
  })

  it('duplicates and lists again; a failure is said', async () => {
    const { relist } = show()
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

  it('asks before removing; Remove says so, lists again, the next cover has the focus', async () => {
    const { relist, relisted } = show(FOUR)
    await menu('Lake', 'Remove…')
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Lake')

    press(within(dialog).getByRole('button', { name: 'Remove book' }))
    await waitFor(() => {
      expect(toastText()).toContain('“Lake” removed')
    })
    expect(session.deleteBookInLibrary).toHaveBeenCalledWith('b')
    expect(relist).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alertdialog')).toBeNull()

    relisted(FOUR.filter((b) => b.id !== 'b'))
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Open Hill' }),
      )
    })
  })

  it('the last cover in the order takes the focus after the last one is removed', async () => {
    const { relisted } = show(FOUR)
    await menu('Moor', 'Remove…')
    press(await screen.findByRole('button', { name: 'Remove book' }))
    await flush()

    relisted(FOUR.slice(0, 3))
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Open Hill' }),
      )
    })
  })

  it('says a remove that failed and removes nothing', async () => {
    session.deleteBookInLibrary.mockResolvedValueOnce({
      ok: false,
      code: 'corrupted',
    })
    const { relist } = show()
    await menu('Ruby', 'Remove…')
    press(await screen.findByRole('button', { name: 'Remove book' }))

    await waitFor(() => {
      expect(toastText()).toContain('Could not remove the book.')
    })
    expect(relist).not.toHaveBeenCalled()
  })

  it('a removed book leaves the grid at once; a removal that fails brings it back', async () => {
    let answer: ((result: { ok: false; code: string }) => void) | undefined
    session.deleteBookInLibrary.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve
        }),
    )
    const { relist } = show(FOUR)
    await menu('Lake', 'Remove…')
    press(await screen.findByRole('button', { name: 'Remove book' }))

    expect(screen.queryByRole('button', { name: 'Open Lake' })).toBeNull()
    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(3)

    await act(async () => {
      answer?.({ ok: false, code: 'corrupted' })
      await Promise.resolve()
    })
    expect(screen.getByRole('button', { name: 'Open Lake' })).toBeTruthy()
    expect(toastText()).toContain('Could not remove the book.')
    expect(relist).not.toHaveBeenCalled()
  })

  it('a removed book fades out where it stood, a copy out of the list', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const animate = vi.fn(() => ({ finished: new Promise(() => undefined) }))
    Element.prototype.animate = animate as unknown as Element['animate']
    try {
      show(FOUR)
      await menu('Lake', 'Remove…')
      press(await screen.findByRole('button', { name: 'Remove book' }))

      const ghost = document.querySelector<HTMLElement>('.is-leaving')
      expect(ghost?.getAttribute('aria-hidden')).toBe('true')
      expect(ghost?.textContent).toContain('Lake')
      expect(animate).toHaveBeenCalledWith(
        [{ opacity: 1 }, { opacity: 0 }],
        expect.objectContaining({ fill: 'forwards' }),
      )
    } finally {
      vi.unstubAllGlobals()
      Reflect.deleteProperty(Element.prototype, 'animate')
    }
  })

  it('the only book stays drawn until the listing without it is back', async () => {
    let answer: ((result: { ok: true; value: undefined }) => void) | undefined
    session.deleteBookInLibrary.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve
        }),
    )
    show(BOOKS.slice(0, 1))
    await menu('Ruby', 'Remove…')
    press(await screen.findByRole('button', { name: 'Remove book' }))

    expect(screen.getByRole('button', { name: 'Open Ruby' })).toBeTruthy()
    await act(async () => {
      answer?.({ ok: true, value: undefined })
      await Promise.resolve()
    })
    expect(toastText()).toContain('“Ruby” removed')
  })

  it('Cancel removes nothing; the "…" that asked has the focus', async () => {
    show(FOUR)
    await menu('Hill', 'Remove…')
    press(await screen.findByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(session.deleteBookInLibrary).not.toHaveBeenCalled()
    await waitFor(() => {
      expect(document.activeElement).toBe(moreOf('Hill'))
    })
  })

  it('searches; no match says the count and Clear empties it', () => {
    show()
    const search = screen.getByRole('searchbox')

    fireEvent.change(search, { target: { value: 'lak' } })
    expect(screen.queryByRole('button', { name: 'Open Ruby' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Open Lake' })).toBeTruthy()
    expect(noMatch()).toBeNull()

    fireEvent.change(search, { target: { value: 'norway' } })
    expect(grid()).toBeNull()
    const none = noMatch()
    expect(none?.textContent).toContain('2 books')
    press(screen.getByRole('link', { name: 'Clear the search' }))
    expect((search as HTMLInputElement).value).toBe('')
    expect(document.activeElement).toBe(search)
    expect(screen.getByRole('button', { name: 'Open Ruby' })).toBeTruthy()
  })

  it('changes the folder: Books are now kept in, Switch back', async () => {
    const { relist } = show()
    changesTo({ libraryLabel: 'Albums' })
    press(folder())
    press(await screen.findByRole('button', { name: 'Choose a folder…' }))

    await waitFor(() => {
      expect(toastText()).toEqual([
        expect.stringContaining('Books are now kept in Albums'),
      ])
    })
    expect(relist).toHaveBeenCalledOnce()

    press(screen.getByRole('button', { name: 'Switch back' }))
    expect(session.switchBackLibrary).toHaveBeenCalledOnce()
    await waitFor(() => {
      expect(relist).toHaveBeenCalledTimes(2)
    })
    await waitFor(() => {
      expect(toastText()).toEqual([])
    })
  })

  it('Switch back that fails: the toast goes, the books are not read again', async () => {
    const { relist } = show()
    changesTo({ libraryLabel: 'Albums' })
    session.switchBackLibrary.mockResolvedValueOnce({
      ok: false,
      code: 'not-found',
    })
    press(folder())
    press(await screen.findByRole('button', { name: 'Choose a folder…' }))
    press(await screen.findByRole('button', { name: 'Switch back' }))

    expect(session.switchBackLibrary).toHaveBeenCalledOnce()
    await flush()
    await waitFor(() => {
      expect(toastText()).toEqual([])
    })
    expect(relist).toHaveBeenCalledOnce()
  })

  it('tells a new library by its id too', async () => {
    show()
    changesTo({ libraryId: 'lib2', libraryLabel: 'Polka' })
    press(folder())
    press(await screen.findByRole('button', { name: 'Choose a folder…' }))

    await waitFor(() => {
      expect(toastText()).toEqual([
        expect.stringContaining('Books are now kept in Polka'),
      ])
    })
  })

  it('names a new library without a label as the library folder', async () => {
    show()
    changesTo({ libraryId: 'lib2', libraryLabel: null })
    press(folder())
    press(await screen.findByRole('button', { name: 'Choose a folder…' }))

    await waitFor(() => {
      expect(toastText()).toEqual([
        expect.stringContaining('Books are now kept in library folder'),
      ])
    })
  })

  it('closes Books are now kept in after 10 s, counted from the last change', async () => {
    const close = vi.spyOn(ToastQueue.prototype, 'close')
    show()
    changesTo({ libraryLabel: 'Albums' })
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
      vi.advanceTimersByTime(5_000)
    })
    changesTo({ libraryLabel: 'Shelf' })
    press(folder())
    press(screen.getByRole('button', { name: 'Choose a folder…' }))
    await flush()
    await flush()
    expect(toastText()).toEqual([
      expect.stringContaining('Books are now kept in Shelf'),
    ])

    act(() => {
      vi.advanceTimersByTime(9_999)
    })
    expect(close).not.toHaveBeenCalledWith('library-changed')
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(close).toHaveBeenCalledWith('library-changed')
  })

  it('says nothing when the same folder or no folder is chosen', async () => {
    session.changeLibraryFolder.mockResolvedValueOnce({
      ok: false,
      code: 'permission-required',
    })
    const { relist } = show()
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

  it('Cancel on the folder question puts the focus on the folder name', async () => {
    show()
    press(folder())
    const dialog = await screen.findByRole('dialog')

    press(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(session.changeLibraryFolder).not.toHaveBeenCalled()
    await waitFor(() => {
      expect(document.activeElement).toBe(folder())
    })
  })

  it('New book… reads a folder with the button off; no photos stands until Back', async () => {
    let made!: (value: unknown) => void
    making.pickFolderWithDirectoryPicker.mockResolvedValue({
      directory: { kind: 'directory', name: 'Trip' },
    })
    making.makeBookFromFolder.mockReturnValue(
      new Promise((resolve) => {
        made = resolve
      }),
    )
    show()
    const newBook = () =>
      document.querySelector<HTMLButtonElement>('.pk-bookshead-new')

    press(screen.getByRole('button', { name: 'New book…' }))
    await waitFor(() => {
      expect(making.makeBookFromFolder).toHaveBeenCalledOnce()
    })
    expect(newBook()?.disabled).toBe(true)
    expect(newBook()?.dataset.disabled).toBe('true')
    // no line for a quick folder; a slow one is said to be looked through
    expect(screen.queryByText(/Looking for photos in Trip/)).toBeNull()
    expect(
      await screen.findByText(/Looking for photos in Trip/, undefined, {
        timeout: 2_000,
      }),
    ).toBeTruthy()

    await act(async () => {
      made({
        ok: false,
        reason: 'no-photos',
        folder: 'Trip',
        files: { count: 5, heic: 3 },
      })
      await Promise.resolve()
    })
    expect(screen.queryByText(/Looking for photos in Trip/)).toBeNull()
    await screen.findByRole('heading', { name: 'No photos in Trip.' })
    expect(
      document.querySelector('.po-books-scroll')?.hasAttribute('hidden'),
    ).toBe(true)

    press(screen.getByRole('link', { name: 'Back to your books' }))
    expect(
      screen.queryByRole('heading', { name: 'No photos in Trip.' }),
    ).toBeNull()
    expect(
      document.querySelector('.po-books-scroll')?.hasAttribute('hidden'),
    ).toBe(false)
    expect(newBook()?.disabled).toBe(false)
    expect(newBook()?.dataset.disabled).toBeUndefined()
  })

  it('a folder carried over the books shows the frame', () => {
    show()

    fireEvent.dragEnter(screen.getByRole('region', { name: 'Start' }), {
      dataTransfer: { types: ['Files'] },
    })
    expect(document.querySelector('.pk-dropframe[data-over]')).not.toBeNull()
  })
})
