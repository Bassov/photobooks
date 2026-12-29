import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BookSummary } from '../../project'

const session = await vi.hoisted(async () =>
  (await import('../start/sessionDouble.test-helpers')).createSessionDouble(),
)
vi.mock('../../editor/projectSession', () => session)
vi.mock('../../editor/useCachedCoverUrl', () => ({
  useCachedCoverUrl: () => undefined,
}))

const { LibraryScreen } = await import('./library')
const { WelcomeScreen } = await import('./welcome')
const { hushUnder } = await import('../settings/settingsHost')
const { forgetListingForTests } = await import('../start/booksView')

afterEach(() => {
  cleanup()
  session.reset()
  forgetListingForTests()
  vi.clearAllMocks()
})

const RUBY: BookSummary = {
  id: 'r',
  title: 'Ruby',
  pageWidthMm: 210,
  pageHeightMm: 280,
}
const places = () =>
  [...document.querySelectorAll<HTMLElement>('.pk-bookplace')].length
const grid = () => document.querySelector('.pk-bookgrid')
const toastText = () =>
  [...document.querySelectorAll('.pk-toast')].map((t) => t.textContent)

describe('LibraryScreen', () => {
  it('reads the listing with five places, then shows A02 for no books', async () => {
    session.patch({
      surface: 'library',
      libraryId: 'lib',
      libraryLabel: 'Polka',
    })
    render(<LibraryScreen />)

    expect(grid()?.getAttribute('aria-busy')).toBe('true')
    expect(places()).toBe(5)
    expect(
      await screen.findByRole('heading', { name: 'Books are kept in Polka' }),
    ).toBeTruthy()
    expect(session.listLibraryBooks).toHaveBeenCalledOnce()
  })

  it('shows the books of a library with books (P05)', async () => {
    session.listLibraryBooks.mockResolvedValueOnce({ ok: true, value: [RUBY] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)

    expect(
      await screen.findByRole('button', { name: 'Open Ruby' }),
    ).toBeTruthy()
  })

  it.each([
    ['corrupted', 'Could not list books.'],
    ['storage-unavailable', 'Browser storage is unavailable.'],
  ])('says a failed listing (%s) and keeps the places', async (code, words) => {
    session.listLibraryBooks.mockResolvedValueOnce({ ok: false, code })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)

    expect((await screen.findByText(words)).textContent).toBe(words)
    expect(places()).toBe(5)
  })

  it('its toasts leave while Settings is open over it (M341)', async () => {
    session.listLibraryBooks.mockResolvedValueOnce({
      ok: false,
      code: 'corrupted',
    })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)
    await screen.findByText('Could not list books.')

    const stop = hushUnder()
    await waitFor(() => {
      expect(toastText()).toEqual([])
    })
    stop()
  })

  it('Try again reads the listing again', async () => {
    session.listLibraryBooks.mockResolvedValueOnce({
      ok: false,
      code: 'storage-unavailable',
    })
    session.listLibraryBooks.mockResolvedValueOnce({ ok: true, value: [RUBY] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)
    const again = await screen.findByRole('button', { name: 'Try again' })

    act(() => {
      again.click()
    })
    expect(
      await screen.findByRole('button', { name: 'Open Ruby' }),
    ).toBeTruthy()
    expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
  })

  it('leaves a missing folder to A04 without a toast', async () => {
    session.listLibraryBooks.mockResolvedValueOnce({
      ok: false,
      code: 'not-found',
    })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)
    await act(() => Promise.resolve())

    expect(toastText()).toEqual([])
  })

  it('lists again when the books change', async () => {
    session.listLibraryBooks.mockResolvedValueOnce({ ok: true, value: [RUBY] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)
    await screen.findByRole('button', { name: 'Open Ruby' })

    // The new listing is read: the places of the last listing stand meanwhile.
    let answer: (v: { ok: true; value: readonly unknown[] }) => void = () =>
      undefined
    session.listLibraryBooks.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve
      }),
    )
    act(() => {
      session.patch({ libraryId: 'other' })
    })
    expect(screen.queryByRole('button', { name: 'Open Ruby' })).toBeNull()
    expect(grid()?.getAttribute('aria-busy')).toBe('true')
    expect(
      document.querySelector<HTMLElement>('.pk-bookplace-block')?.style.width,
    ).toBe('120px')

    act(() => {
      answer({ ok: true, value: [] })
    })
    expect(
      await screen.findByRole('heading', { name: /^Books are kept in/ }),
    ).toBeTruthy()
    expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
  })

  it('drops the answer for a library that was left', async () => {
    let first: (v: { ok: true; value: readonly unknown[] }) => void = () =>
      undefined
    session.listLibraryBooks.mockReturnValueOnce(
      new Promise((resolve) => {
        first = resolve
      }),
    )
    session.listLibraryBooks.mockResolvedValueOnce({ ok: true, value: [] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)

    act(() => {
      session.patch({ libraryId: 'other' })
    })
    await screen.findByRole('heading', { name: /^Books are kept in/ })
    await act(async () => {
      first({ ok: true, value: [RUBY] })
      await Promise.resolve()
    })
    expect(screen.queryByRole('button', { name: 'Open Ruby' })).toBeNull()
    expect(
      screen.getByRole('heading', { name: /^Books are kept in/ }),
    ).toBeTruthy()
  })

  it('draws the places of the last listing in a later screen', async () => {
    session.listLibraryBooks.mockResolvedValueOnce({ ok: true, value: [RUBY] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    const first = render(<LibraryScreen />)
    await screen.findByRole('button', { name: 'Open Ruby' })
    first.unmount()

    session.listLibraryBooks.mockReturnValueOnce(new Promise(() => undefined))
    render(<LibraryScreen />)
    const blocks = [
      ...document.querySelectorAll<HTMLElement>('.pk-bookplace-block'),
    ]
    expect(blocks.map((b) => b.style.width)).toEqual(['120px'])
  })

  it('Try again works more than once', async () => {
    const down = { ok: false, code: 'storage-unavailable' } as const
    session.listLibraryBooks
      .mockResolvedValueOnce(down)
      .mockResolvedValueOnce(down)
      .mockResolvedValueOnce({ ok: true, value: [RUBY] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)

    for (const time of [1, 2]) {
      const again = await screen.findByRole('button', { name: 'Try again' })
      act(() => {
        again.click()
      })
      await waitFor(() => {
        expect(session.listLibraryBooks).toHaveBeenCalledTimes(time + 1)
      })
    }
    expect(
      await screen.findByRole('button', { name: 'Open Ruby' }),
    ).toBeTruthy()
  })

  it('the last book removed: A02 comes with its yellow button focused', async () => {
    session.listLibraryBooks
      .mockResolvedValueOnce({ ok: true, value: [RUBY] })
      .mockResolvedValueOnce({ ok: true, value: [] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)
    const tile = (
      await screen.findByRole('button', { name: 'Open Ruby' })
    ).closest<HTMLElement>('.pk-booktile')

    act(() => {
      within(tile ?? document.body)
        .getByRole('button', { name: 'More' })
        .click()
    })
    const remove = await screen.findByRole('menuitem', { name: 'Remove…' })
    act(() => {
      remove.click()
    })
    const confirm = await screen.findByRole('button', { name: 'Remove book' })
    act(() => {
      confirm.click()
    })

    const main = await screen.findByRole('button', {
      name: 'Choose a photo folder…',
    })
    // FirstRunScreen's focus is a passive effect: it may land after findBy
    await waitFor(() => {
      expect(document.activeElement).toBe(main)
    })
    expect(session.deleteBookInLibrary).toHaveBeenCalledWith('r')
  })

  it('a removal that leaves books does not focus a later A02', async () => {
    const LAKE: BookSummary = { ...RUBY, id: 'l', title: 'Lake' }
    session.listLibraryBooks
      .mockResolvedValueOnce({ ok: true, value: [RUBY, LAKE] })
      .mockResolvedValueOnce({ ok: true, value: [RUBY] })
      .mockResolvedValueOnce({ ok: true, value: [] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)
    const tile = (
      await screen.findByRole('button', { name: 'Open Lake' })
    ).closest<HTMLElement>('.pk-booktile')
    act(() => {
      within(tile ?? document.body)
        .getByRole('button', { name: 'More' })
        .click()
    })
    const remove = await screen.findByRole('menuitem', { name: 'Remove…' })
    act(() => {
      remove.click()
    })
    const confirm = await screen.findByRole('button', { name: 'Remove book' })
    act(() => {
      confirm.click()
    })
    await waitFor(() => {
      expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
    })

    // the library empties another way (a new revision): no focus is moved
    act(() => {
      session.patch({ recentsRevision: 1 })
    })
    const main = await screen.findByRole('button', {
      name: 'Choose a photo folder…',
    })
    expect(document.activeElement).not.toBe(main)
  })

  it('A02 on a first listing takes no focus', async () => {
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)

    const main = await screen.findByRole('button', {
      name: 'Choose a photo folder…',
    })
    expect(document.activeElement).not.toBe(main)
  })

  it('lists again after a command on the books', async () => {
    session.listLibraryBooks
      .mockResolvedValueOnce({ ok: true, value: [RUBY] })
      .mockResolvedValueOnce({ ok: true, value: [RUBY] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)
    const tile = (
      await screen.findByRole('button', { name: 'Open Ruby' })
    ).closest<HTMLElement>('.pk-booktile')

    act(() => {
      within(tile ?? document.body)
        .getByRole('button', { name: 'More' })
        .click()
    })
    const duplicate = await screen.findByRole('menuitem', { name: 'Duplicate' })
    act(() => {
      duplicate.click()
    })
    await waitFor(() => {
      expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
    })
  })

  it('reads the listing again on a new revision', async () => {
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)
    await screen.findByRole('heading', { name: /^Books are kept in/ })

    act(() => {
      session.patch({ recentsRevision: 1 })
    })
    await act(() => Promise.resolve())
    expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
  })

  describe('the tab shown again', () => {
    const LAKE: BookSummary = { ...RUBY, id: 'l', title: 'Lake' }
    let seen: DocumentVisibilityState = 'visible'
    beforeEach(() => {
      seen = 'visible'
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => seen,
      })
    })
    afterEach(() => {
      Reflect.deleteProperty(document, 'visibilityState')
    })
    const show = async (state: DocumentVisibilityState = 'visible') => {
      await act(async () => {
        seen = state
        document.dispatchEvent(new Event('visibilitychange'))
        await Promise.resolve()
      })
    }
    const opening = async (books: readonly BookSummary[]) => {
      session.listLibraryBooks.mockResolvedValueOnce({ ok: true, value: books })
      session.patch({ surface: 'library', libraryId: 'lib' })
      render(<LibraryScreen />)
      await screen.findByRole('button', {
        name: `Open ${books[0]?.title ?? ''}`,
      })
    }

    it('reads the books quietly: a new title shows, the grid is never busy', async () => {
      await opening([RUBY])
      let answer: (v: { ok: true; value: readonly unknown[] }) => void = () =>
        undefined
      session.listLibraryBooks.mockReturnValueOnce(
        new Promise((resolve) => {
          answer = resolve
        }),
      )
      await show('hidden')
      expect(session.listLibraryBooks).toHaveBeenCalledOnce()

      await show()
      expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
      expect(grid()?.getAttribute('aria-busy')).not.toBe('true')
      expect(screen.getByRole('button', { name: 'Open Ruby' })).toBeTruthy()
      await act(async () => {
        answer({ ok: true, value: [{ ...RUBY, title: 'Ruby, June' }, LAKE] })
        await Promise.resolve()
      })

      expect(
        screen.getByRole('button', { name: 'Open Ruby, June' }),
      ).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Open Lake' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Open Ruby' })).toBeNull()
    })

    it('a removed book leaves; the last one gone brings A02', async () => {
      await opening([RUBY, LAKE])
      session.listLibraryBooks
        .mockResolvedValueOnce({ ok: true, value: [LAKE] })
        .mockResolvedValueOnce({ ok: true, value: [] })

      await show()
      expect(screen.queryByRole('button', { name: 'Open Ruby' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Open Lake' })).toBeTruthy()
      await show()
      expect(
        await screen.findByRole('heading', { name: /^Books are kept in/ }),
      ).toBeTruthy()
    })

    it('the same books keep the tiles as they were', async () => {
      await opening([RUBY, LAKE])
      const tiles = [...document.querySelectorAll('.pk-booktile')]
      const text = grid()?.textContent
      session.listLibraryBooks.mockResolvedValueOnce({
        ok: true,
        value: [{ ...RUBY }, { ...LAKE }],
      })

      await show()
      expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
      expect([...document.querySelectorAll('.pk-booktile')]).toEqual(tiles)
      expect(grid()?.textContent).toBe(text)
    })

    it('a quiet read that fails keeps the books and says nothing', async () => {
      await opening([RUBY])
      session.listLibraryBooks.mockResolvedValueOnce({
        ok: false,
        code: 'storage-unavailable',
      })

      await show()
      expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
      expect(toastText()).toEqual([])
      expect(screen.getByRole('button', { name: 'Open Ruby' })).toBeTruthy()
    })

    it('a name being typed keeps its text and its focus', async () => {
      await opening([RUBY, LAKE])
      const tile = screen
        .getByRole('button', { name: 'Open Ruby' })
        .closest<HTMLElement>('.pk-booktile')
      act(() => {
        within(tile ?? document.body)
          .getByRole('button', { name: 'More' })
          .click()
      })
      act(() => {
        screen.getByRole('menuitem', { name: 'Rename' }).click()
      })
      const field = await screen.findByRole<HTMLInputElement>('textbox')
      fireEvent.change(field, { target: { value: 'Ruby, typed' } })
      field.focus()
      session.listLibraryBooks.mockResolvedValueOnce({
        ok: true,
        value: [RUBY, { ...LAKE, title: 'Lake, June' }],
      })

      await show()
      expect(
        screen.getByRole('button', { name: 'Open Lake, June' }),
      ).toBeTruthy()
      expect(screen.getByRole<HTMLInputElement>('textbox')).toBe(field)
      expect(field.value).toBe('Ruby, typed')
      expect(document.activeElement).toBe(field)
    })

    it('a quiet answer overtaken by a later read is dropped', async () => {
      await opening([RUBY])
      let quiet: (v: { ok: true; value: readonly unknown[] }) => void = () =>
        undefined
      session.listLibraryBooks
        .mockReturnValueOnce(
          new Promise((resolve) => {
            quiet = resolve
          }),
        )
        .mockResolvedValueOnce({ ok: true, value: [LAKE] })
      await show()
      act(() => {
        session.patch({ recentsRevision: 1 })
      })
      await screen.findByRole('button', { name: 'Open Lake' })

      await act(async () => {
        quiet({ ok: true, value: [RUBY] })
        await Promise.resolve()
      })
      expect(screen.getByRole('button', { name: 'Open Lake' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Open Ruby' })).toBeNull()
    })

    it('a revision answer overtaken by a quiet read is dropped', async () => {
      await opening([RUBY])
      let late: (v: { ok: true; value: readonly unknown[] }) => void = () =>
        undefined
      session.listLibraryBooks
        .mockReturnValueOnce(
          new Promise((resolve) => {
            late = resolve
          }),
        )
        .mockResolvedValueOnce({ ok: true, value: [LAKE] })
      act(() => {
        session.patch({ recentsRevision: 1 })
      })
      await show()
      await screen.findByRole('button', { name: 'Open Lake' })

      await act(async () => {
        late({ ok: true, value: [RUBY] })
        await Promise.resolve()
      })
      expect(screen.getByRole('button', { name: 'Open Lake' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Open Ruby' })).toBeNull()
    })

    it('a quiet answer for a library that was left is dropped', async () => {
      await opening([RUBY])
      let quiet: (v: { ok: true; value: readonly unknown[] }) => void = () =>
        undefined
      session.listLibraryBooks
        .mockReturnValueOnce(
          new Promise((resolve) => {
            quiet = resolve
          }),
        )
        .mockResolvedValueOnce({ ok: true, value: [LAKE] })
      await show()
      act(() => {
        session.patch({ libraryId: 'other' })
      })
      await screen.findByRole('button', { name: 'Open Lake' })

      await act(async () => {
        quiet({ ok: true, value: [RUBY] })
        await Promise.resolve()
      })
      expect(screen.queryByRole('button', { name: 'Open Ruby' })).toBeNull()
    })

    it('a library opened since reads its own books when shown', async () => {
      await opening([RUBY])
      session.listLibraryBooks.mockResolvedValueOnce({ ok: true, value: [] })
      act(() => {
        session.patch({ libraryId: 'other' })
      })
      await screen.findByRole('heading', { name: /^Books are kept in/ })
      session.listLibraryBooks.mockResolvedValueOnce({
        ok: true,
        value: [LAKE],
      })

      await show()
      expect(
        await screen.findByRole('button', { name: 'Open Lake' }),
      ).toBeTruthy()
    })

    it('a later screen draws the places of the quiet listing', async () => {
      await opening([RUBY])
      session.listLibraryBooks.mockResolvedValueOnce({
        ok: true,
        value: [RUBY, LAKE],
      })
      await show()
      await screen.findByRole('button', { name: 'Open Lake' })
      cleanup()

      session.listLibraryBooks.mockReturnValueOnce(new Promise(() => undefined))
      render(<LibraryScreen />)
      expect(document.querySelectorAll('.pk-bookplace-block')).toHaveLength(2)
    })

    it('reads nothing while the library is away', async () => {
      session.patch({
        surface: 'library',
        libraryId: 'lib',
        accessPhase: 'permission-required',
      })
      render(<LibraryScreen />)

      await show()
      expect(session.listLibraryBooks).not.toHaveBeenCalled()
    })

    it('leaves the listener when the screen goes', async () => {
      await opening([RUBY])
      cleanup()

      await show()
      expect(session.listLibraryBooks).toHaveBeenCalledOnce()
    })
  })

  it.each([
    [
      { accessPhase: 'permission-required' },
      'Your books are in the folder Polka.',
    ],
    [{ libraryMissing: true }, 'Polka cannot find the folder Polka.'],
  ])('shows Start without a listing for %o', (patch, headline) => {
    session.patch({
      surface: 'library',
      libraryId: 'lib',
      libraryLabel: 'Polka',
      ...patch,
    })
    render(<LibraryScreen />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(headline)
    expect(session.listLibraryBooks).not.toHaveBeenCalled()
  })
})

describe('WelcomeScreen', () => {
  it('shows the first run', () => {
    render(<WelcomeScreen />)

    expect(
      screen.getByRole('button', { name: 'Choose the library folder…' }),
    ).toBeTruthy()
  })
})
