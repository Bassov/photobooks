import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeSpread } from '../../../core/testing/fixtures'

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
vi.mock('../../../editor/projectSession', () => project)
// The bar's own tests cover it; here its size button is a plain one.
vi.mock('../frame/Bar', () => ({
  Bar: ({ onSize }: { onSize: () => void }) => (
    <header className="pk-topbar">
      <button type="button" onClick={onSize}>
        Size
      </button>
    </header>
  ),
}))
vi.mock('../slots/BookSettings', () => ({
  BookSettings: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Book settings">
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  ),
}))

const { EditorScreen } = await import('../EditorScreen')
const { resetBookStore } = await import('../../../editor/bookStore')
const { getMode, resetMode, setMode } = await import('../state/mode')
const { open, resetView } = await import('../state/view')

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
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [makeSpread({ id: 's0' }), makeSpread({ id: 's1' })],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  resetMode()
  resetView()
  resetBookStore()
  vi.unstubAllGlobals()
  project.setBook('b1')
})

const frame = () => document.querySelector<HTMLElement>('.pk-frame')
const designTable = () => document.querySelector('.pk-design-table')

describe('EditorScreen in Design (Spec rd-prod-w3 §6 P22a)', () => {
  it('a spread in Design: the frame in Design, the Design table, the one-line tray', () => {
    act(() => {
      open('s1')
      setMode('design')
    })
    render(<EditorScreen />)
    expect(frame()?.dataset.mode).toBe('design')
    expect(designTable()).not.toBeNull()
    expect(document.querySelector('.pk-ontable')).toBeNull()
    expect(
      document.querySelector('.pk-frame-tray')?.getAttribute('data-tray'),
    ).toBe('line')
    // what floats over the table stands over Design's too
    fireEvent.click(screen.getByRole('button', { name: 'Size' }))
    expect(screen.getByRole('dialog', { name: 'Book settings' })).toBeTruthy()
  })

  it("the whole book in Design stays the whole book: Arrange's frame and slots", () => {
    act(() => {
      setMode('design')
    })
    render(<EditorScreen />)
    expect(frame()?.dataset.mode).toBe('arrange')
    expect(frame()?.dataset.view).toBe('book')
    expect(designTable()).toBeNull()
  })

  it("a spread in Arrange keeps Arrange's table", () => {
    act(() => {
      open('s1')
    })
    render(<EditorScreen />)
    expect(frame()?.dataset.mode).toBe('arrange')
    expect(designTable()).toBeNull()
    expect(
      document.querySelector('.pk-frame-tray')?.getAttribute('data-tray'),
    ).toBe('full')
  })

  it('leaving the editor starts the next book in Arrange', () => {
    act(() => {
      open('s1')
      setMode('design')
    })
    const { unmount } = render(<EditorScreen />)
    unmount()
    expect(getMode()).toBe('arrange')
  })
})
