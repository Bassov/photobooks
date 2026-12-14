import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => {
  let surface = 'welcome'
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

const { PolkaApp } = await import('./PolkaApp')

afterEach(() => {
  cleanup()
  session.setSurface('welcome')
  session.startProductSession.mockClear()
  window.history.replaceState(null, '', '/')
})

describe('PolkaApp', () => {
  it('starts the product session once on mount', () => {
    render(<PolkaApp />)

    expect(session.startProductSession).toHaveBeenCalledOnce()
  })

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

  it.each(['welcome', 'library', 'editor'])(
    'shows the stand-in for surface %s',
    (surface) => {
      const { container } = render(<PolkaApp />)

      act(() => {
        session.setSurface(surface)
      })

      const main = container.querySelector('main')
      expect(main?.className).toBe('po-root')
      expect(main?.dataset.surface).toBe(surface)
      expect(screen.getByText('This screen is not rebuilt yet').tagName).toBe(
        'P',
      )
      expect(
        screen.getByText(
          'The new interface does not have it so far. The present one does.',
        ).tagName,
      ).toBe('P')
    },
  )

  it('links to the present interface and takes no focus on load', () => {
    window.history.replaceState(null, '', '/?ui=polka&testLibrary#top')
    render(<PolkaApp />)

    const link = screen.getByRole('link', {
      name: 'Open the present interface',
    })
    expect(link.getAttribute('href')).toBe('/?ui=old&testLibrary=#top')
    expect(document.activeElement).toBe(document.body)
  })
})

describe('the link back to the present interface', () => {
  it.each([
    ['/?ui=polka', '/?ui=old'],
    ['/', '/?ui=old'],
    ['/?fixture=painter&ui=polka#x', '/?fixture=painter&ui=old#x'],
  ])('from %s goes to %s', (address, expected) => {
    window.history.replaceState(null, '', address)
    render(<PolkaApp />)

    expect(
      screen
        .getByRole('link', { name: 'Open the present interface' })
        .getAttribute('href'),
    ).toBe(expected)
  })
})
