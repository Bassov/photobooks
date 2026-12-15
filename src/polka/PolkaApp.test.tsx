import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => {
  let surface = 'editor'
  const listeners = new Set<() => void>()
  let snapshot = { surface }
  return {
    setSurface: (next: string) => {
      surface = next
      snapshot = { surface }
      for (const listener of listeners) {
        listener()
      }
    },
    subscribeProjectSession: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getProjectSessionSnapshot: () => snapshot,
    startProductSession: vi.fn(),
  }
})

vi.mock('../editor/projectSession', () => ({
  subscribeProjectSession: session.subscribeProjectSession,
  getProjectSessionSnapshot: session.getProjectSessionSnapshot,
}))
vi.mock('../editor/session/startProductSession', () => ({
  startProductSession: session.startProductSession,
}))
// Start reads the whole session; its own tests cover it.
vi.mock('./screens/welcome', () => ({
  WelcomeScreen: () => <p>Start screen welcome</p>,
}))
vi.mock('./screens/library', () => ({
  LibraryScreen: () => <p>Start screen library</p>,
}))
// The editor reads the book, history and session; its own tests cover it.
vi.mock('./screens/editor', () => ({
  EditorScreen: () => <p>Editor screen</p>,
}))

// Settings reads the library; its own tests cover it.
vi.mock('./settings/SettingsScreen', () => ({
  SettingsScreen: ({ section, back }: { section: string; back: string }) => (
    <p className="po-settings">{`Settings ${section} back ${back}`}</p>
  ),
}))

const { PolkaApp } = await import('./PolkaApp')
const settings = await import('./settings/settingsStore')

afterEach(() => {
  cleanup()
  settings.resetSettingsForTests()
  session.setSurface('editor')
  session.startProductSession.mockClear()
  window.history.replaceState(null, '', '/')
})

describe('PolkaApp', () => {
  it('starts the product session once on mount', () => {
    render(<PolkaApp />)

    expect(session.startProductSession).toHaveBeenCalledOnce()
  })

  it.each(['welcome', 'library'])(
    'shows the Start screen for surface %s',
    (surface) => {
      render(<PolkaApp />)

      act(() => {
        session.setSurface(surface)
      })

      expect(screen.getByText(`Start screen ${surface}`)).toBeTruthy()
    },
  )

  it('shows the kit unsupported screen for surface unsupported', () => {
    const { container } = render(<PolkaApp />)

    act(() => {
      session.setSurface('unsupported')
    })

    const main = container.querySelector('main')
    expect(main?.dataset.surface).toBe('unsupported')
    expect(screen.getByRole('region', { name: 'Start' })).toBeTruthy()
    expect(screen.queryByText('This screen is not rebuilt yet')).toBeNull()
  })

  it('shows the editor screen for surface editor, taking no focus on load', () => {
    const { container } = render(<PolkaApp />)

    const main = container.querySelector('main')
    expect(main?.className).toBe('po-root')
    expect(main?.dataset.surface).toBe('editor')
    expect(screen.getByText('Editor screen')).toBeTruthy()
    expect(screen.queryByText('This screen is not rebuilt yet')).toBeNull()
    expect(document.activeElement).toBe(document.body)
  })

  it('draws Settings over the standing screen, which stays mounted, inert and hidden', () => {
    const { container } = render(<PolkaApp />)
    const editor = screen.getByText('Editor screen')

    act(() => {
      settings.open('Library', 'book')
    })

    expect(screen.getByText('Settings Library back book')).toBeTruthy()
    expect(screen.getByText('Editor screen')).toBe(editor)
    const under = container.querySelector('.po-settings-under')
    expect(under?.hasAttribute('inert')).toBe(true)
    expect(under?.contains(editor)).toBe(true)

    act(() => {
      settings.close()
    })

    expect(screen.queryByText(/^Settings /)).toBeNull()
    expect(under?.hasAttribute('inert')).toBe(false)
    expect(screen.getByText('Editor screen')).toBe(editor)
  })

  it('reads Back as books on Start, and closes Settings on the unsupported surface', () => {
    render(<PolkaApp />)

    act(() => {
      settings.open(undefined, 'book')
      session.setSurface('library')
    })
    expect(screen.getByText('Settings Library back books')).toBeTruthy()

    act(() => {
      session.setSurface('unsupported')
    })
    expect(screen.queryByText(/^Settings /)).toBeNull()
    expect(settings.getSettings().open).toBe(false)
  })

  it('exposes the Settings test API', () => {
    render(<PolkaApp />)

    act(() => {
      window.__polkaSettings?.open(undefined, 'books')
    })

    expect(screen.getByText('Settings Library back books')).toBeTruthy()
  })
})
