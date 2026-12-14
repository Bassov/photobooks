import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const session = await vi.hoisted(async () =>
  (await import('./sessionDouble.test-helpers')).createSessionDouble(),
)
vi.mock('../../editor/projectSession', () => session)

const { FirstRunScreen } = await import('./FirstRunScreen')
const { firstRunStep, forgetFirstRunStepForTests } =
  await import('./startState')

afterEach(() => {
  cleanup()
  session.reset()
  forgetFirstRunStepForTests()
  vi.clearAllMocks()
})

const yellow = () =>
  document.querySelector<HTMLElement>('.pk-btn[data-form="main"]')
const press = (name: string | RegExp, role: 'button' | 'link' = 'button') => {
  act(() => {
    fireEvent.click(screen.getByRole(role, { name }))
  })
}

describe('firstRunStep', () => {
  it.each([
    [
      { surface: 'welcome', accessPhase: 'idle', libraryMissing: false },
      'first-run',
    ],
    [
      { surface: 'library', accessPhase: 'idle', libraryMissing: false },
      'library-chosen',
    ],
    [
      {
        surface: 'welcome',
        accessPhase: 'permission-required',
        libraryMissing: true,
      },
      'asks-again',
    ],
    [
      {
        surface: 'library',
        accessPhase: 'permission-required',
        libraryMissing: false,
      },
      'asks-again',
    ],
    [
      { surface: 'welcome', accessPhase: 'idle', libraryMissing: true },
      'not-found',
    ],
    [
      {
        surface: 'library',
        accessPhase: 'locked-elsewhere',
        libraryMissing: true,
      },
      'not-found',
    ],
  ] as const)('%o → %s', (s, step) => {
    expect(firstRunStep(s)).toBe(step)
  })
})

describe('FirstRunScreen', () => {
  it('A01: the first run chooses the library folder; step 2 waits; no focus on load', () => {
    render(<FirstRunScreen />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Give it a folder of photos and get back a book, already laid out.',
    )
    expect(
      screen
        .getByRole('heading', { name: 'Choose the photos for your first book' })
        .closest('.pk-stp')
        ?.getAttribute('data-state'),
    ).toBe('later')
    expect(document.activeElement).toBe(document.body)
    expect(document.querySelectorAll('.pk-print')).toHaveLength(3)
    expect(screen.queryByText(/Try the sample trip/)).toBeNull()

    press('Choose the library folder…')
    expect(session.chooseLibraryFolder).toHaveBeenCalledOnce()
  })

  it('A02: the folder by name, Change at once, the photo folder off until P07b', () => {
    session.patch({ surface: 'library', libraryLabel: 'Polka' })
    render(<FirstRunScreen />)

    expect(
      screen.getByRole('heading', { name: 'Books are kept in Polka' }),
    ).toBeTruthy()
    expect(screen.getByText('Polka', { selector: 'span' })).toBeTruthy()
    const photos = screen.getByRole('button', {
      name: 'Choose a photo folder…',
    })
    expect(photos.hasAttribute('disabled')).toBe(true)

    press('Change', 'link')
    expect(session.changeLibraryFolder).toHaveBeenCalledOnce()
  })

  it('A02 with no label says “library folder”', () => {
    session.patch({ surface: 'library' })
    render(<FirstRunScreen />)

    expect(
      screen.getByRole('heading', { name: 'Books are kept in library folder' }),
    ).toBeTruthy()
  })

  it('A03: Allow access to <name> regrants; Use another folder… changes it', () => {
    session.patch({ accessPhase: 'permission-required', libraryLabel: 'Trips' })
    render(<FirstRunScreen />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Your books are in the folder Trips.',
    )
    press('Allow access to Trips')
    expect(session.regrantLibrary).toHaveBeenCalledOnce()
    press('Use another folder…', 'link')
    expect(session.changeLibraryFolder).toHaveBeenCalledOnce()
  })

  it('A04: Try again retries the library', () => {
    session.patch({ libraryMissing: true, libraryLabel: 'Trips' })
    render(<FirstRunScreen />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Polka cannot find the folder Trips.',
    )
    press('Try again')
    expect(session.retryLibrary).toHaveBeenCalledOnce()
    expect(session.changeLibraryFolder).not.toHaveBeenCalled()
  })

  it('actionBusy turns the yellow button and the links off', () => {
    session.patch({ libraryMissing: true, actionBusy: true })
    render(<FirstRunScreen />)

    expect(
      screen
        .getByRole('button', { name: 'Try again' })
        .hasAttribute('disabled'),
    ).toBe(true)
    expect(
      screen
        .getByRole('link', { name: 'Use another folder…' })
        .getAttribute('aria-disabled'),
    ).toBe('true')
    press('Try again')
    expect(session.retryLibrary).not.toHaveBeenCalled()
  })

  it('restorePending: the bar alone, aria-busy on the root, then the step', () => {
    session.patch({ restorePending: true })
    const { container } = render(<FirstRunScreen />)
    const root = container.querySelector('.pk-start')

    expect(root?.getAttribute('aria-busy')).toBe('true')
    expect(root?.querySelector('.pk-startbar')).not.toBeNull()
    expect(screen.queryByRole('heading')).toBeNull()

    act(() => {
      session.patch({ restorePending: false })
    })
    expect(root?.hasAttribute('aria-busy')).toBe(false)
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy()
    expect(document.activeElement).toBe(document.body)
  })

  it('pending (a listing): the bar alone', () => {
    render(<FirstRunScreen pending />)

    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('a step that replaces another moves the focus to the next yellow button', () => {
    render(<FirstRunScreen />)
    expect(document.activeElement).toBe(document.body)

    act(() => {
      session.patch({ libraryMissing: true })
    })
    expect(document.activeElement).toBe(yellow())
    expect(yellow()?.textContent).toBe('Try again')
  })

  it('the rule spans a new mount of another surface, not a reading in between', () => {
    const first = render(<FirstRunScreen />)
    first.unmount()
    session.patch({ surface: 'library', accessPhase: 'permission-required' })
    render(<FirstRunScreen pending />)
    expect(document.activeElement).toBe(document.body)
    cleanup()

    render(<FirstRunScreen />)
    expect(yellow()?.textContent).toContain('Allow access to')
    expect(document.activeElement).toBe(yellow())
  })

  it('the same step again keeps the focus where it is', () => {
    render(<FirstRunScreen />)
    act(() => {
      session.patch({ libraryLabel: 'Other' })
    })
    expect(document.activeElement).toBe(document.body)
  })

  it('the same step on a new mount (another surface) takes no focus', () => {
    session.patch({ libraryMissing: true })
    render(<FirstRunScreen />).unmount()
    render(<FirstRunScreen />)

    expect(yellow()?.textContent).toBe('Try again')
    expect(document.activeElement).toBe(document.body)
  })
})
