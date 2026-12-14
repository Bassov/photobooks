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
const { START_ERROR_KEY, startErrorToast } = await import('./startState')

afterEach(() => {
  cleanup()
  session.reset()
  vi.clearAllMocks()
  vi.useRealTimers()
})

// Standing toasts: a leaving one stays drawn until its fade ends.
const toasts = () => document.querySelectorAll('.pk-toast:not([data-exiting])')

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

  it('draws Shortcuts and Settings as off rows', () => {
    render(<StartFrame />)

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'More' }))
    })
    for (const name of ['Shortcuts', 'Settings']) {
      expect(
        screen
          .getByRole('menuitem', { name: new RegExp(name) })
          .getAttribute('aria-disabled'),
      ).toBe('true')
    }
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
