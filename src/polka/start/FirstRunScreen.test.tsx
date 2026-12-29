import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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
const sample = vi.hoisted(() => ({
  openSampleBook: vi.fn(() => Promise.resolve({ ok: true })),
}))
vi.mock('../sample/openSampleBook', () => sample)

const { FirstRunScreen } = await import('./FirstRunScreen')
const { firstRunStep, focusIsFree, forgetFirstRunStepForTests, ShownSurface } =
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
      'Give it a folder of photos and make a book of them.',
    )
    expect(
      screen
        .getByRole('heading', { name: 'Choose the photos for your first book' })
        .closest('.pk-stp')
        ?.getAttribute('data-state'),
    ).toBe('later')
    expect(document.activeElement).toBe(document.body)
    expect(document.querySelectorAll('.pk-print')).toHaveLength(3)
    expect(document.querySelector('.pk-sample')?.textContent).toBe(
      'Try the sample trip91 photos, nothing is saved',
    )
    press('Try the sample trip', 'link')
    expect(sample.openSampleBook).toHaveBeenCalledOnce()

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
    expect(photos.hasAttribute('disabled')).toBe(false)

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

  it('the sample link is off while actionBusy and while the sample opens', async () => {
    session.patch({ actionBusy: true })
    const { unmount } = render(<FirstRunScreen />)
    const link = () =>
      screen
        .getByRole('link', { name: 'Try the sample trip' })
        .getAttribute('aria-disabled')
    expect(link()).toBe('true')
    unmount()

    session.patch({ actionBusy: false })
    let settle!: (value: { ok: true }) => void
    sample.openSampleBook.mockReturnValueOnce(
      new Promise((resolve) => {
        settle = resolve
      }),
    )
    render(<FirstRunScreen />)
    expect(link()).toBeNull()
    press('Try the sample trip', 'link')
    expect(link()).toBe('true')
    await act(async () => {
      settle({ ok: true })
      await Promise.resolve()
    })
    await waitFor(() => {
      expect(link()).toBeNull()
    })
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

  it('a screen whose surface is leaving takes no focus; the next one does (T-80)', () => {
    const welcome = render(
      <ShownSurface.Provider value="welcome">
        <FirstRunScreen />
      </ShownSurface.Provider>,
    )
    press('Choose the library folder…')
    // the session is on `library`; `welcome` still stands and draws A02
    act(() => {
      session.patch({ surface: 'library', libraryLabel: 'Polka' })
    })
    expect(yellow()?.textContent).toBe('Choose a photo folder…')
    expect(document.activeElement).toBe(document.body)
    welcome.unmount()

    render(
      <ShownSurface.Provider value="library">
        <FirstRunScreen />
      </ShownSurface.Provider>,
    )
    expect(yellow()?.textContent).toBe('Choose a photo folder…')
    expect(document.activeElement).toBe(yellow())
  })

  it('the focus waits until the next yellow button can be pressed', () => {
    render(<FirstRunScreen />)
    act(() => {
      session.patch({ surface: 'library', actionBusy: true })
    })
    expect(yellow()).toHaveProperty('disabled', true)
    expect(document.activeElement).toBe(document.body)

    act(() => {
      session.patch({ actionBusy: false })
    })
    expect(document.activeElement).toBe(yellow())
  })

  it('a press whose dialog closed gives the focus back to the button once on again', () => {
    render(<FirstRunScreen />)
    press('Choose the library folder…')
    act(() => {
      session.patch({ actionBusy: true })
    })
    yellow()?.blur()
    act(() => {
      session.patch({ actionBusy: false })
    })

    expect(yellow()?.textContent).toBe('Choose the library folder…')
    expect(document.activeElement).toBe(yellow())
  })

  it('a focus the person moved meanwhile is left alone, and not taken later', () => {
    render(<FirstRunScreen />)
    act(() => {
      session.patch({ surface: 'library', actionBusy: true })
    })
    const sampleLink = screen.getByRole('link', { name: 'Try the sample trip' })
    sampleLink.focus()
    act(() => {
      session.patch({ actionBusy: false })
    })
    expect(document.activeElement).toBe(sampleLink)

    sampleLink.blur()
    act(() => {
      session.patch({ libraryLabel: 'Other' })
    })
    expect(document.activeElement).toBe(document.body)
  })
})

describe('focusIsFree', () => {
  it('the page and a button that went off are free; another element is not', () => {
    const button = document.createElement('button')
    document.body.append(button)
    expect(focusIsFree(null)).toBe(true)
    expect(focusIsFree(document.body)).toBe(true)
    expect(focusIsFree(button)).toBe(false)
    button.disabled = true
    expect(focusIsFree(button)).toBe(true)
    button.remove()
  })
})

describe('FirstRunScreen: a book from a folder (§8 P07b)', () => {
  const root = () => screen.getByRole('region', { name: 'Start' })
  const files = { dataTransfer: { types: ['Files'] } }

  it('A02: the folder is read with the button off, then no photos until Back', async () => {
    session.patch({ surface: 'library', libraryLabel: 'Polka' })
    let made!: (value: unknown) => void
    making.pickFolderWithDirectoryPicker.mockResolvedValue({
      directory: { kind: 'directory', name: 'Trip' },
    })
    making.makeBookFromFolder.mockReturnValue(
      new Promise((resolve) => {
        made = resolve
      }),
    )
    render(<FirstRunScreen />)

    press('Choose a photo folder…')
    await waitFor(() => {
      expect(making.makeBookFromFolder).toHaveBeenCalledOnce()
    })
    expect(
      screen
        .getByRole('button', { name: 'Choose a photo folder…' })
        .hasAttribute('disabled'),
    ).toBe(true)
    // no line for a quick folder; a slow one is said to be looked through
    expect(screen.queryByText(/Looking for photos/)).toBeNull()
    expect(
      await screen.findByText(/Looking for photos in Trip/, undefined, {
        timeout: 2_000,
      }),
    ).toBeTruthy()

    await act(async () => {
      made({ ok: false, reason: 'no-photos', folder: 'Trip', files: null })
      await Promise.resolve()
    })
    expect(screen.queryByText(/Looking for photos/)).toBeNull()
    const h1 = await screen.findByRole('heading', {
      name: 'No photos in Trip.',
    })
    expect(h1).toBeTruthy()
    expect(screen.getByText('The folder is empty.')).toBeTruthy()
    await waitFor(() => {
      expect(document.activeElement).toBe(yellow())
    })
    expect(yellow()?.textContent).toContain('Choose a folder…')

    // another folder with no photo: its screen takes the focus again
    making.makeBookFromFolder.mockResolvedValue({
      ok: false,
      reason: 'no-photos',
      folder: 'Trip',
      files: { count: 2, heic: 0 },
    })
    act(() => {
      yellow()?.blur()
    })
    press('Choose a folder…')
    await screen.findByText(
      'Polka found 2 files in the folder, and none of them is a photo it can open.',
    )
    // the screen's focus is a passive effect: it may land a task after paint
    await waitFor(() => {
      expect(document.activeElement).toBe(yellow())
    })

    // Chrome asks again: its screen, not the folder's
    act(() => {
      session.patch({ accessPhase: 'permission-required' })
    })
    expect(
      screen.queryByRole('heading', { name: 'No photos in Trip.' }),
    ).toBeNull()
    act(() => {
      session.patch({ accessPhase: 'idle' })
    })

    press('Back to your books', 'link')
    expect(
      screen.getByRole('heading', { name: 'Books are kept in Polka' }),
    ).toBeTruthy()
  })

  it('A02: a folder carried over lifts the book and shows the frame', () => {
    session.patch({ surface: 'library', libraryLabel: 'Polka' })
    render(<FirstRunScreen />)

    fireEvent.dragEnter(root(), files)
    expect(document.querySelector('.pk-ebook[data-lifted]')).not.toBeNull()
    expect(document.querySelector('.pk-dropframe[data-over]')).not.toBeNull()
  })

  it.each([
    ['first run', {}],
    ['Chrome asks again', { accessPhase: 'permission-required' }],
  ])('%s: no frame, a drop is refused', (_name, patch) => {
    session.patch(patch)
    render(<FirstRunScreen />)

    fireEvent.dragEnter(root(), files)
    expect(document.querySelector('.pk-dropframe[data-over]')).toBeNull()
    expect(document.querySelector('.pk-ebook[data-lifted]')).toBeNull()

    // the refusal is said in the screen's own toasts
    act(() => {
      fireEvent.drop(root(), files)
    })
    expect(
      screen.getByText(
        'Choose the library folder first: the book needs somewhere to be kept.',
      ),
    ).toBeTruthy()
    expect(making.makeBookFromFolder).not.toHaveBeenCalled()
  })
})
