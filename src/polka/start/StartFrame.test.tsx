import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LOCK_BANNER_MESSAGE } from '../../editor/session/bookLockController'

const session = await vi.hoisted(async () =>
  (await import('./sessionDouble.test-helpers')).createSessionDouble(),
)
vi.mock('../../editor/projectSession', () => session)

const { StartFrame } = await import('./StartFrame')
const { onStartMenu, START_ERROR_KEY, startErrorToast, startMenuOff } =
  await import('./startState')
const { getSettings, resetSettingsForTests } =
  await import('../settings/settingsStore')

afterEach(() => {
  cleanup()
  session.reset()
  vi.clearAllMocks()
  vi.useRealTimers()
})

// Standing toasts: a leaving one stays drawn until its fade ends.
const toasts = () => document.querySelectorAll('.pk-toast:not([data-exiting])')

describe('startMenuOff', () => {
  const none = {
    libraryOpen: false,
    accessPhase: 'idle',
    libraryMissing: false,
  } as const

  it('draws Settings off while no library folder is chosen (M297)', () => {
    expect(startMenuOff(none)).toEqual(['settings'])
  })

  it('leaves every row on with a folder open, withheld or lost', () => {
    expect(startMenuOff({ ...none, libraryOpen: true })).toBeUndefined()
    expect(
      startMenuOff({ ...none, accessPhase: 'permission-required' }),
    ).toBeUndefined()
    expect(startMenuOff({ ...none, libraryMissing: true })).toBeUndefined()
  })
})

describe('startErrorToast', () => {
  const retry = () => undefined

  it('is nothing without an error', () => {
    expect(
      startErrorToast({ homeError: null, accessPhase: 'idle' }, retry),
    ).toBeNull()
  })

  it('says homeError as a plain toast', () => {
    expect(
      startErrorToast({ homeError: 'Boom.', accessPhase: 'idle' }, retry),
    ).toEqual({ key: START_ERROR_KEY, text: 'Boom.' })
  })

  it('gives storage-unavailable Try again', () => {
    expect(
      startErrorToast(
        { homeError: session.STORAGE_UNAVAILABLE_MESSAGE, accessPhase: 'idle' },
        retry,
      ),
    ).toEqual({
      key: START_ERROR_KEY,
      text: session.STORAGE_UNAVAILABLE_MESSAGE,
      action: { label: 'Try again', onAction: retry },
    })
  })

  it('says a book open in another tab with the lock sentence', () => {
    expect(
      startErrorToast(
        { homeError: 'Boom.', accessPhase: 'locked-elsewhere' },
        retry,
      ),
    ).toEqual({ key: START_ERROR_KEY, text: LOCK_BANNER_MESSAGE })
  })
})

describe('onStartMenu', () => {
  it('Settings opens Settings, Back to the books; other rows open nothing', () => {
    resetSettingsForTests()
    onStartMenu('shortcuts')
    onStartMenu('preview')
    expect(getSettings().open).toBe(false)

    onStartMenu('settings')
    expect(getSettings()).toMatchObject({ open: true, back: 'books' })
    resetSettingsForTests()
  })
})

describe('StartFrame', () => {
  it('draws the kit root with its bar and the children', () => {
    render(
      <StartFrame>
        <p>inside</p>
      </StartFrame>,
    )

    const root = screen.getByRole('region', { name: 'Start' })
    expect(root.querySelector('.pk-startbar')).not.toBeNull()
    expect(within(root).getByText('inside')).toBeTruthy()
    expect(root.hasAttribute('aria-busy')).toBe(false)
    expect(root.hasAttribute('data-sized')).toBe(false)
  })

  it('busy: the bar alone and aria-busy', () => {
    render(
      <StartFrame busy>
        <p>inside</p>
      </StartFrame>,
    )

    const root = screen.getByRole('region', { name: 'Start' })
    expect(root.getAttribute('aria-busy')).toBe('true')
    expect(screen.queryByText('inside')).toBeNull()
  })

  // the name predates P20 (Shortcuts is on and opens the sheet now); kept for the test ratchet
  it('draws Shortcuts as an off row; Settings opens Settings, Back to the books', () => {
    resetSettingsForTests()
    session.patch({ libraryOpen: true, surface: 'library' })
    render(<StartFrame />)

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'More' }))
    })
    const shortcuts = screen.getByRole('menuitem', { name: /Shortcuts/ })
    expect(shortcuts.getAttribute('aria-disabled')).toBeNull()
    act(() => {
      fireEvent.click(shortcuts)
    })
    const sheet = screen.getByRole('dialog', { name: 'Shortcuts' })
    expect(sheet.closest('.pk-start')).not.toBeNull()
    act(() => {
      fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
    })
    expect(screen.queryByRole('dialog', { name: 'Shortcuts' })).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'More' }),
    )

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'More' }))
    })
    const settings = screen.getByRole('menuitem', { name: /Settings/ })
    expect(settings.getAttribute('aria-disabled')).toBeNull()

    act(() => {
      fireEvent.click(settings)
    })
    expect(getSettings()).toEqual({
      open: true,
      section: 'Library',
      back: 'books',
    })
    resetSettingsForTests()
  })

  it('M297: with no library folder chosen Settings is an off row that opens nothing', () => {
    resetSettingsForTests()
    render(<StartFrame />)

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'More' }))
    })
    const settings = screen.getByRole('menuitem', { name: /Settings/ })
    expect(settings.getAttribute('aria-disabled')).toBe('true')
    act(() => {
      fireEvent.click(settings)
    })
    expect(getSettings().open).toBe(false)
    expect(toasts()).toHaveLength(0)
  })

  it('says one error toast; a new one replaces it; it leaves after 4 s', () => {
    vi.useFakeTimers()
    render(<StartFrame />)
    expect(toasts()).toHaveLength(0)

    act(() => {
      session.patch({ homeError: 'First.' })
    })
    act(() => {
      session.patch({ homeError: 'Second.' })
    })
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]?.textContent).toContain('Second.')

    act(() => {
      vi.advanceTimersByTime(4000)
    })
    expect(toasts()).toHaveLength(0)
  })

  it('storage-unavailable stays until Try again, which restores', () => {
    vi.useFakeTimers()
    render(<StartFrame />)
    act(() => {
      session.patch({ homeError: session.STORAGE_UNAVAILABLE_MESSAGE })
    })
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(toasts()).toHaveLength(1)

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    })
    expect(session.tryRestore).toHaveBeenCalledOnce()
  })

  it('closes the toast when the error is gone; the lock says its sentence', () => {
    vi.useFakeTimers()
    render(<StartFrame />)
    act(() => {
      session.patch({ homeError: session.STORAGE_UNAVAILABLE_MESSAGE })
    })
    act(() => {
      session.patch({ homeError: null })
    })
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(toasts()).toHaveLength(0)

    act(() => {
      session.patch({ accessPhase: 'locked-elsewhere' })
    })
    expect(screen.getByText(LOCK_BANNER_MESSAGE)).toBeTruthy()
  })
})
