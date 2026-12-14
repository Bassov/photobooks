import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const session = await vi.hoisted(async () =>
  (await import('../start/sessionDouble.test-helpers')).createSessionDouble(),
)
vi.mock('../../editor/projectSession', () => session)

const { LibraryScreen } = await import('./library')
const { WelcomeScreen } = await import('./welcome')

afterEach(() => {
  cleanup()
  session.reset()
  vi.clearAllMocks()
})

const STAND_IN = 'This screen is not rebuilt yet'

describe('LibraryScreen', () => {
  it('reads the listing with the bar alone, then shows A02 for no books', async () => {
    session.patch({
      surface: 'library',
      libraryId: 'lib',
      libraryLabel: 'Polka',
    })
    render(<LibraryScreen />)

    expect(
      screen.getByRole('region', { name: 'Start' }).getAttribute('aria-busy'),
    ).toBe('true')
    expect(
      await screen.findByRole('heading', { name: 'Books are kept in Polka' }),
    ).toBeTruthy()
    expect(session.listLibraryBooks).toHaveBeenCalledOnce()
  })

  it('keeps the stand-in for a library with books (P05)', async () => {
    session.listLibraryBooks.mockResolvedValueOnce({ ok: true, value: [{}] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)

    expect(await screen.findByText(STAND_IN)).toBeTruthy()
  })

  it('leaves a failed listing to the books screen (P05)', async () => {
    session.listLibraryBooks.mockResolvedValueOnce({ ok: false, code: 'io' })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)

    expect(await screen.findByText(STAND_IN)).toBeTruthy()
  })

  it('lists again when the books change', async () => {
    session.listLibraryBooks.mockResolvedValueOnce({ ok: true, value: [{}] })
    session.patch({ surface: 'library', libraryId: 'lib' })
    render(<LibraryScreen />)
    await screen.findByText(STAND_IN)

    // The new listing is read: the earlier answer is not shown meanwhile.
    let answer: (v: { ok: true; value: readonly unknown[] }) => void = () =>
      undefined
    session.listLibraryBooks.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve
      }),
    )
    act(() => {
      session.patch({ recentsRevision: 1 })
    })
    expect(screen.queryByText(STAND_IN)).toBeNull()
    expect(
      screen.getByRole('region', { name: 'Start' }).getAttribute('aria-busy'),
    ).toBe('true')

    act(() => {
      answer({ ok: true, value: [] })
    })
    expect(
      await screen.findByRole('heading', { name: /^Books are kept in/ }),
    ).toBeTruthy()
    expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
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
