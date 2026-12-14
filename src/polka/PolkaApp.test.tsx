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

const { PolkaApp } = await import('./PolkaApp')

afterEach(() => {
  cleanup()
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
})
