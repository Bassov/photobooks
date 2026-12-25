import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../../../core/testing/fixtures'

const project = vi.hoisted(() => {
  let snapshot = {
    libraryOpen: true,
    bookId: 'b1' as string | null,
    savePhase: 'idle',
    dirty: false,
  }
  const listeners = new Set<() => void>()
  return {
    patch(next: Partial<typeof snapshot>) {
      snapshot = { ...snapshot, ...next }
      for (const fn of listeners) fn()
    },
    getProjectSessionSnapshot: () => snapshot,
    subscribeProjectSession: (fn: () => void) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    leaveEditorForLibrary: vi.fn(() => Promise.resolve()),
    renameBookInLibrary: vi.fn(() =>
      Promise.resolve({ ok: true, value: undefined }),
    ),
  }
})
const keys = vi.hoisted(() => ({
  installEditorSaveShortcut: vi.fn(() => () => undefined),
  installEditorLeaveSave: vi.fn(() => () => undefined),
  installEditorHistoryShortcut: vi.fn(() => () => undefined),
}))
vi.mock('../../../editor/projectSession', () => project)
vi.mock('../../../editor/installEditorSaveShortcut', () => keys)
vi.mock('../../../editor/installEditorHistoryShortcut', () => keys)
const keyFont = vi.hoisted(() => ({ loadKeyFont: vi.fn() }))
vi.mock('./keyFont', () => keyFont)

const { getBookStoreSnapshot, resetBookStore, undoBook } =
  await import('../../../editor/bookStore')
const { Bar } = await import('./Bar')
const { TYPING_IDLE_MS } = await import('../../../editor/typingDraft')
const { getView, open, resetView } = await import('../state/view')
const { closePreview, getPreview } = await import('../../preview/previewStore')
const { getShow, setShow } = await import('../making/makingModel')
const { resetMode, setMode } = await import('../state/mode')
const { closeMaster, getMasterEdit, openMaster, tagOpener } =
  await import('../masters/state/edit')

function seed(title: string) {
  resetBookStore({
    book: makeBook({
      title,
      settings: { trim: { widthMm: 280, heightMm: 210 } },
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

beforeEach(() => {
  seed('')
})

afterEach(() => {
  cleanup()
  resetView()
  closeMaster()
  resetMode()
  resetBookStore()
  project.patch({
    libraryOpen: true,
    bookId: 'b1',
    savePhase: 'idle',
    dirty: false,
  })
  vi.clearAllMocks()
})

const bar = () => document.querySelector('header.pk-topbar')
const btn = (name: string) => screen.getByRole('button', { name })
const title = () => document.querySelector('.pk-title')?.textContent

function renameTo(next: string) {
  fireEvent.click(btn(title() ?? ''))
  const field = screen.getByRole('textbox', { name: 'Book title' })
  fireEvent.change(field, { target: { value: next } })
  fireEvent.keyDown(field, { key: 'Enter' })
}

describe('Bar', () => {
  it('draws the kit’s bar from the book: title, size, pages, saved, steps off', () => {
    const onSize = vi.fn()
    render(<Bar onSize={onSize} />)
    expect(bar()).not.toBeNull()
    expect(btn('Books')).toBeTruthy()
    expect(title()).toBe('Untitled book')
    expect(document.querySelector('.pk-size')?.textContent).toContain(
      '28 × 21 cm',
    )
    expect(document.querySelector('.pk-saved')?.textContent).toBe('Saved')
    expect(btn('Undo').getAttribute('aria-disabled')).toBe('true')
    expect(btn('Redo').getAttribute('aria-disabled')).toBe('true')
    // Preview opens the Preview (rd-prod-w8 §9 P50b)
    expect(btn('Preview')).toHaveProperty('disabled', false)
    fireEvent.click(btn('Preview'))
    expect(getPreview().open).toBe(true)
    closePreview()
    // the size button opens Book settings (rd-prod-w5 §8 P37c)
    const size = screen.getByRole('button', { name: /28 × 21 cm/ })
    expect(size).toHaveProperty('disabled', false)
    fireEvent.click(size)
    expect(onSize).toHaveBeenCalledTimes(1)
  })

  it('installs today’s keys: Ctrl S with the library, Ctrl Z, the leave save', () => {
    const off = vi.fn()
    keys.installEditorHistoryShortcut.mockReturnValueOnce(off)
    const { unmount } = render(<Bar onSize={vi.fn()} />)
    expect(keys.installEditorSaveShortcut).toHaveBeenCalledWith(true)
    expect(keys.installEditorHistoryShortcut).toHaveBeenCalledOnce()
    expect(keys.installEditorLeaveSave).toHaveBeenCalledOnce()
    // the keys' face loads before the first keyed tooltip; the bar holds no toast region
    expect(keyFont.loadKeyFont).toHaveBeenCalledOnce()
    expect(document.querySelector('.pk-toasts')).toBeNull()
    unmount()
    expect(off).toHaveBeenCalledOnce()
  })

  // the name predates P20 (no row is off now, Shortcuts opens the sheet); kept for the test ratchet
  it('the "…" menu draws Shortcuts off; Settings opens Settings, Back to the book', async () => {
    const { getSettings, resetSettingsForTests } =
      await import('../../settings/settingsStore')
    const { closeShortcuts, getShortcuts } =
      await import('../../shortcuts/sheet')
    render(<Bar onSize={vi.fn()} />)
    fireEvent.click(btn('More'))
    const offRows = screen
      .getAllByRole('menuitem')
      .filter((row) => row.getAttribute('aria-disabled') === 'true')
      .map((row) => row.textContent)
    // Preview is on (P50b): the "…" draws no row off
    expect(offRows).toEqual([])
    fireEvent.click(screen.getByRole('menuitem', { name: /Shortcuts/ }))
    expect(getShortcuts()).toEqual({ opener: btn('More') })
    closeShortcuts()

    fireEvent.click(btn('More'))

    fireEvent.click(screen.getByRole('menuitem', { name: /Settings/ }))
    expect(getSettings()).toMatchObject({ open: true, back: 'book' })
    resetSettingsForTests()
  })

  it('the sample trip’s "…" draws Settings off: no library folder chosen (M297)', () => {
    project.patch({ libraryOpen: false, bookId: null })
    render(<Bar onSize={vi.fn()} />)
    fireEvent.click(btn('More'))
    const offRows = screen
      .getAllByRole('menuitem')
      .filter((row) => row.getAttribute('aria-disabled') === 'true')
      .map((row) => row.textContent)
    expect(offRows).toEqual(['Settings'])
  })

  it('a library with no book open yet renames by the op', () => {
    project.patch({ bookId: null })
    seed('Ruby')
    render(<Bar onSize={vi.fn()} />)
    renameTo('Garnet')
    expect(project.renameBookInLibrary).not.toHaveBeenCalled()
    expect(getBookStoreSnapshot().book.title).toBe('Garnet')
  })

  it('says the saving state, and nothing on the sample trip', () => {
    render(<Bar onSize={vi.fn()} />)
    act(() => {
      project.patch({ dirty: true })
    })
    expect(document.querySelector('.pk-saved')?.textContent).toBe(
      'Unsaved changes',
    )
    act(() => {
      project.patch({ libraryOpen: false, bookId: null })
    })
    expect(document.querySelector('.pk-saved')).toBeNull()
    expect(keys.installEditorSaveShortcut).toHaveBeenLastCalledWith(false)
  })

  it('a title typed without Enter is renamed a moment after the last key; the bar says unsaved meanwhile', async () => {
    seed('Ruby')
    render(<Bar onSize={vi.fn()} />)
    fireEvent.click(btn('Ruby'))
    const field = screen.getByRole('textbox', { name: 'Book title' })
    fireEvent.input(field, { target: { value: ' Garnet ' } })
    expect(document.querySelector('.pk-saved')?.textContent).toBe(
      'Unsaved changes',
    )
    expect(project.renameBookInLibrary).not.toHaveBeenCalled()
    await act(() => new Promise((r) => setTimeout(r, TYPING_IDLE_MS + 20)))
    expect(project.renameBookInLibrary).toHaveBeenCalledExactlyOnceWith(
      'b1',
      'Garnet',
    )
    expect(document.querySelector('.pk-saved')?.textContent).toBe('Saved')
  })

  it('Esc drops the waiting title; a title kept meanwhile goes back to the opening one', async () => {
    project.patch({ libraryOpen: false, bookId: null })
    seed('Thailand')
    render(<Bar onSize={vi.fn()} />)
    fireEvent.click(btn('Thailand'))
    let field = screen.getByRole('textbox', { name: 'Book title' })
    fireEvent.input(field, { target: { value: 'Lost' } })
    fireEvent.keyDown(field, { key: 'Escape' })
    await act(() => new Promise((r) => setTimeout(r, TYPING_IDLE_MS + 20)))
    expect(getBookStoreSnapshot().book.title).toBe('Thailand')

    fireEvent.click(btn('Thailand'))
    field = screen.getByRole('textbox', { name: 'Book title' })
    fireEvent.input(field, { target: { value: 'Kept a moment' } })
    await act(() => new Promise((r) => setTimeout(r, TYPING_IDLE_MS + 20)))
    expect(getBookStoreSnapshot().book.title).toBe('Kept a moment')
    fireEvent.keyDown(field, { key: 'Escape' })
    expect(getBookStoreSnapshot().book.title).toBe('Thailand')
    expect(title()).toBe('Thailand')
  })

  it('renames a library’s book through today’s rename', () => {
    seed('Ruby')
    render(<Bar onSize={vi.fn()} />)
    renameTo('  Garnet  ')
    expect(project.renameBookInLibrary).toHaveBeenCalledExactlyOnceWith(
      'b1',
      'Garnet',
    )
  })

  it('renames the sample trip’s book by the op: one step the Undo names', () => {
    project.patch({ libraryOpen: false, bookId: null })
    seed('Thailand')
    render(<Bar onSize={vi.fn()} />)
    renameTo('Thailand, summer')
    expect(project.renameBookInLibrary).not.toHaveBeenCalled()
    expect(getBookStoreSnapshot().book.title).toBe('Thailand, summer')
    expect(title()).toBe('Thailand, summer')
    expect(btn('Undo').getAttribute('aria-disabled')).toBeNull()
    act(() => {
      undoBook()
    })
    expect(title()).toBe('Thailand')
    expect(btn('Redo').getAttribute('aria-disabled')).toBeNull()
  })

  it('Books leaves for the library; on a spread `‹ Whole book` goes back', () => {
    act(() => {
      open('s1')
    })
    render(<Bar onSize={vi.fn()} />)
    fireEvent.click(btn('Whole book'))
    expect(getView().view).toBe('book')
    expect(project.leaveEditorForLibrary).not.toHaveBeenCalled()
    fireEvent.click(btn('Books'))
    expect(project.leaveEditorForLibrary).toHaveBeenCalledOnce()
  })

  it('on a master’s page `‹ Whole book` leaves the master for the whole book, never the library (M317)', () => {
    act(() => {
      setMode('design')
      openMaster('s1', { opener: tagOpener('2–3') })
    })
    render(<Bar onSize={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Books' })).toBeNull()
    fireEvent.click(btn('Whole book'))
    expect(getMasterEdit()).toBeNull()
    expect(getView().view).toBe('book')
    expect(project.leaveEditorForLibrary).not.toHaveBeenCalled()
    // back on the whole book: Books again
    expect(btn('Books')).toBeTruthy()
    // opened from a spread: the press also leaves the spread
    act(() => {
      open('s2')
      openMaster('s2')
    })
    fireEvent.click(btn('Whole book'))
    expect(getMasterEdit()).toBeNull()
    expect(getView().view).toBe('book')
    // in Arrange the master is not on the table: the whole book's Books
    act(() => {
      openMaster('s1')
      setMode('arrange')
    })
    fireEvent.click(btn('Books'))
    expect(project.leaveEditorForLibrary).toHaveBeenCalledOnce()
  })

  it('while the book is made: Skip, the switch and Preview off, no saving word, no pages until planned (M312, M313)', () => {
    const making = {
      phase: 'read' as const,
      since: 0,
      still: 0,
      total: 12,
      reduced: false,
      flyT: 0,
      flyAt: 0,
      flight: null,
      photos: null,
    }
    act(() => {
      setShow(making)
    })
    render(<Bar onSize={vi.fn()} />)
    expect(btn('Skip')).toBeTruthy()
    expect(btn('Preview')).toHaveProperty('disabled', true)
    for (const side of document.querySelectorAll('.pk-seg-item'))
      expect(side.getAttribute('data-disabled')).toBe('true')
    expect(document.querySelector('.pk-saved')).toBeNull()
    expect(document.querySelector('.pk-size')?.textContent).toBe('28 × 21 cm')
    act(() => {
      setShow({ ...making, phase: 'fly' })
    })
    expect(document.querySelector('.pk-size')?.textContent).toBe(
      '28 × 21 cm1 page',
    )
    fireEvent.click(btn('Skip'))
    expect(getShow()?.phase).toBe('book')
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull()
    expect(btn('Preview')).toHaveProperty('disabled', false)
    expect(document.querySelector('.pk-saved')?.textContent).toBe('Saved')
    act(() => {
      setShow(null)
    })
  })
})
