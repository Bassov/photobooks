import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const project = vi.hoisted(() => {
  let snapshot = { bookId: 'b1' as string | null }
  const listeners = new Set<() => void>()
  return {
    setBook(bookId: string | null) {
      snapshot = { bookId }
      for (const fn of listeners) fn()
    },
    getProjectSessionSnapshot: () => snapshot,
    subscribeProjectSession: (fn: () => void) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
  }
})
vi.mock('../../editor/projectSession', () => project)
// The bar's own tests cover it; here its size button is a plain one.
vi.mock('./frame/Bar', () => ({
  Bar: ({ onSize }: { onSize: () => void }) => (
    <header className="pk-topbar">
      <button type="button" onClick={onSize}>
        Size
      </button>
    </header>
  ),
}))
vi.mock('./slots/BookSettings', () => ({
  BookSettings: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Book settings">
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  ),
}))
// The Cover's own tests cover it (it measures fonts the DOM here has none of).
vi.mock('./slots/Cover', () => ({
  Cover: () => <div aria-label="Cover screen" />,
}))

const { EditorScreen } = await import('./EditorScreen')
const { getView, open, openCover, openEndpaper, resetView } =
  await import('./state/view')
const { end, getCarry, start } = await import('./state/carry')
const { getReplace, replaceIn } = await import('./state/replace')
const { editorToasts, say } = await import('./state/toasts')
const { getMode, setMode } = await import('./state/mode')

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        return undefined
      }
      unobserve() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
  resetView()
  end()
  project.setBook('b1')
})

const frame = () => document.querySelector('.pk-frame')
const settings = () => screen.queryByRole('dialog', { name: 'Book settings' })

/** The editor's own state, all of it set. */
function busy() {
  act(() => {
    open('s1')
    start({ kind: 'spread', spreadId: 's1' })
    replaceIn({ spreadId: 's1', frameId: 'f' })
    say({
      key: 'k',
      text: 'Kept',
      action: { label: 'Show', onAction: vi.fn() },
    })
  })
}

function expectFresh() {
  expect(getView().view).toBe('book')
  expect(getCarry().what).toBeNull()
  expect(getReplace().on).toBeNull()
  expect(editorToasts.visible).toEqual([])
}

describe('EditorScreen', () => {
  it('is the kit’s frame in Arrange with the bar, the table and the tray', () => {
    render(<EditorScreen />)
    expect(frame()?.getAttribute('data-mode')).toBe('arrange')
    expect(frame()?.getAttribute('data-view')).toBe('book')
    expect(frame()?.querySelector('header.pk-topbar')).not.toBeNull()
    expect(frame()?.querySelector('main.pk-frame-table')).not.toBeNull()
    // the tray slot holds the kit's tray (P10)
    expect(frame()?.querySelector('.pk-frame-tray > .pk-tray')).not.toBeNull()
    // the view's slot stands on the kit's table; the settings slot floats over it
    expect(
      frame()?.querySelector(
        'main.pk-frame-table > .pk-table > .pk-table-view',
      ),
    ).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Size' }))
    expect(settings()?.closest('.pk-table-view')).toBeNull()
    expect(settings()?.closest('.pk-table')).not.toBeNull()
  })

  it('the editor’s toasts stand in one region outside the frame', () => {
    render(<EditorScreen />)
    act(() => {
      say({ key: 'k', text: 'Kept' })
    })
    const regions = document.querySelectorAll('.pk-toasts')
    expect(regions).toHaveLength(1)
    expect(regions[0]?.closest('.pk-frame')).toBeNull()
    expect(regions[0]?.textContent).toContain('Kept')
  })

  it('follows the view: a spread, the cover, an endpaper', () => {
    render(<EditorScreen />)
    act(() => {
      open('s1')
    })
    expect(frame()?.getAttribute('data-view')).toBe('spread')
    act(() => {
      openCover()
    })
    expect(frame()?.getAttribute('data-view')).toBe('cover')
    expect(screen.getByLabelText('Cover screen')).toBeTruthy()
    act(() => {
      openEndpaper('front')
    })
    expect(frame()?.getAttribute('data-view')).toBe('spread')
    // P36a: the Endpaper screen's sheet of the view's side
    expect(
      frame()?.querySelector(
        '.pk-frame-table .pk-endsheet-paper[data-side="front"]',
      ),
    ).not.toBeNull()
  })

  it('the size button opens and closes the Book settings slot', () => {
    render(<EditorScreen />)
    expect(settings()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Size' }))
    expect(settings()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Size' }))
    expect(settings()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Size' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(settings()).toBeNull()
  })

  it('another book starts the editor’s state again', () => {
    render(<EditorScreen />)
    busy()
    act(() => {
      project.setBook('b2')
    })
    expectFresh()
  })

  it('the restored book’s id arriving keeps what was done meanwhile', () => {
    project.setBook(null)
    render(<EditorScreen />)
    act(() => {
      open('s1')
      setMode('design')
      say({ key: 'k', text: 'Kept' })
    })
    act(() => {
      project.setBook('b1')
    })
    expect(getView().view).toBe('spread')
    expect(getMode()).toBe('design')
    expect(editorToasts.visible).toHaveLength(1)
    // then another book does start again
    act(() => {
      project.setBook('b2')
    })
    expectFresh()
    expect(getMode()).toBe('arrange')
  })

  it('a book left for no book starts again', () => {
    render(<EditorScreen />)
    busy()
    act(() => {
      project.setBook(null)
    })
    expectFresh()
  })

  it('leaving ends the carry and replace, clears toasts, resets the view', () => {
    const { unmount } = render(<EditorScreen />)
    busy()
    unmount()
    expectFresh()
  })
})

describe('EditorScreen test seam', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    delete window.__polkaFrame
  })

  it('a test build sets the frame test API while the editor is mounted, not when its module loads', async () => {
    delete window.__polkaFrame
    vi.stubEnv('VITE_TEST_FIXTURES', '1')
    vi.resetModules()

    const { EditorScreen: Screen } = await import('./EditorScreen')
    // the seam's dynamic import would have settled by now
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(window.__polkaFrame).toBeUndefined()

    const { unmount } = render(<Screen />)
    await vi.waitFor(() => {
      expect(window.__polkaFrame).toBeDefined()
    })
    unmount()
    expect(window.__polkaFrame).toBeUndefined()
  })

  it('an editor unmounted before the seam loads sets no frame test API', async () => {
    delete window.__polkaFrame
    vi.stubEnv('VITE_TEST_FIXTURES', '1')
    vi.resetModules()

    const { EditorScreen: Screen } = await import('./EditorScreen')
    const { unmount } = render(<Screen />)
    unmount()
    await new Promise((resolve) => setTimeout(resolve, 100))

    expect(window.__polkaFrame).toBeUndefined()
  })

  it('a deploy build carries no frame test API', async () => {
    delete window.__polkaFrame
    vi.stubEnv('VITE_TEST_FIXTURES', '')
    vi.resetModules()

    const { EditorScreen: Screen } = await import('./EditorScreen')
    render(<Screen />)
    // the seam's dynamic import would have settled by now
    await new Promise((resolve) => setTimeout(resolve, 100))

    expect(window.__polkaFrame).toBeUndefined()
  })
})
