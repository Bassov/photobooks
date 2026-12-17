import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetAssetPool } from '../photo/assetPool'
import { resetAssetSources } from '../photo/assetSources'
import { resetTierCache } from '../photo/tierCache'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import { loadPainterFixture } from '../testFixtures/loadPainterFixture'
import { resetFrameSelection, setFrameSource } from './frameSelection'
import { resetTierDisplay } from './tierDisplay'
import { resetCameraStore } from './cameraStore'
import { addSpread, placeAsset } from '../core'
import { makeBook } from '../core/testing/fixtures'
import { enterCropMode, getCropTarget } from './cropMode'
import { getPhotoPick, startPhotoPick } from './photoPick'
import { EditorShell } from './EditorShell'
import {
  STATUS_FRAME_DRAG,
  STATUS_SWAPPED,
  setEditorStatus,
} from './editorStatus'
import { resetEditorToolForTests } from './editorToolStore'
import { seedGallery } from './gallery.test-helpers'
import {
  attachMemoryLibraryForTests,
  getProjectSessionSnapshot,
  resetProjectSessionForTests,
  setAccessPhaseForTests,
} from './projectSession'
import { resetThumbCache } from './thumbCache'

const editorShellCss = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'EditorShell.css'),
  'utf8',
)

describe('EditorShell viewport containment', () => {
  afterEach(() => {
    cleanup()
    window.history.pushState({}, '', '/')
    resetBookStore()
    resetEditorToolForTests()
    resetCameraStore()
    resetThumbCache()
    resetAssetPool()
    resetTierCache()
    resetTierDisplay()
    resetAssetSources()
    resetProjectSessionForTests()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('installs the crop gestures: Escape leaves crop mode', () => {
    window.history.pushState({}, '', '/')
    let book = addSpread(
      makeBook({ id: 'crop', spreads: [], gallery: ['a'], assets: { a: {} } }),
      { id: 's0' },
    )
    const frame = book.spreads[0]?.frames[0]
    assert(frame !== undefined, 'expected a frame')
    book = placeAsset(book, 's0', frame.id, 'a')
    // Seed the book before the first render: one mount of the full shell, not
    // an empty one replaced by it (the cold render is this file's slowest).
    resetBookStore({
      book,
      sessionMeta: new Map(),
      previewUrls: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    render(<EditorShell />)
    act(() => {
      enterCropMode('s0', frame.id)
    })
    expect(getCropTarget()).not.toBeNull()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(getCropTarget()).toBeNull()
  })

  it('installs the frame gesture: F then a drag draws a selected frame', () => {
    window.history.pushState({}, '', '/')
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 600,
      height: 600,
    } as DOMRect)
    render(<EditorShell />)
    const book = addSpread(makeBook({ id: 'draw', spreads: [] }), { id: 's0' })
    act(() => {
      resetBookStore({
        book,
        sessionMeta: new Map(),
        previewUrls: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    })
    const spread = document.querySelector<HTMLElement>(
      '[data-testid="spread-view"][data-spread-id="s0"]',
    )
    assert(spread !== null, 'expected the spread')
    const before = spread.querySelectorAll(
      '[data-testid="spread-frame"]',
    ).length
    fireEvent.keyDown(document.body, { key: 'f' })
    // A bare corner of the paper: spread frames are inset from the edge.
    const pointer = (type: string, x: number, y: number) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: x,
        clientY: y,
        altKey: true,
      })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      spread.dispatchEvent(event)
    }
    act(() => {
      pointer('pointerdown', 2, 2)
      pointer('pointermove', 100, 100)
      pointer('pointerup', 100, 100)
    })
    expect(
      spread.querySelectorAll('[data-testid="spread-frame"]'),
    ).toHaveLength(before + 1)
  })

  it('installs the handle gesture: an arrow key nudges the selected frame', () => {
    window.history.pushState({}, '', '/')
    render(<EditorShell />)
    const book = addSpread(makeBook({ id: 'nudge', spreads: [] }), {
      id: 's0',
    })
    const frame = book.spreads[0]?.frames[0]
    assert(frame !== undefined, 'expected a frame')
    const x0 = frame.rect.x
    act(() => {
      resetBookStore({
        book,
        sessionMeta: new Map(),
        previewUrls: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      setFrameSource({ spreadId: 's0', frameId: frame.id })
    })
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    const moved = getBookStoreSnapshot().book.spreads[0]?.frames[0]
    expect(moved?.rect.x).toBe(x0 + 1)
    act(() => {
      resetFrameSelection()
    })
  })

  it('paints the session spread instead of a placeholder', () => {
    window.history.pushState({}, '', '/')
    render(<EditorShell />)

    expect(screen.queryByText(/Pasteboard workspace arrives/)).toBeNull()
    expect(screen.queryByTestId('pasteboard-empty-card')).toBeNull()
    expect(screen.getByTestId('pasteboard-scroll').dataset.spreadCount).toBe(
      '3',
    )
    const mounted = screen.getAllByTestId('spread-view')
    expect(mounted.length).toBeGreaterThan(0)
    expect(mounted.length).toBeLessThan(3)
    expect(screen.getByTestId('spread-frame-placeholder')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Spreads' })).toBeTruthy()
    expect(
      screen.getByRole('region', { name: 'Spreads' }).getAttribute('tabindex'),
    ).toBe('0')
    expect(
      screen.getByTestId('pasteboard-slot').getAttribute('data-active'),
    ).toBe('true')
  })

  it('mounts a window of the fixture book, not every spread', () => {
    vi.stubGlobal(
      'Worker',
      class {
        addEventListener(): void {
          // hang — the fixture test does not need a decode
        }
        removeEventListener(): void {
          // no-op
        }
        postMessage(): void {
          // no-op
        }
        terminate(): void {
          // no-op
        }
      },
    )
    window.history.pushState({}, '', '/?fixture=painter')
    loadPainterFixture()
    render(<EditorShell />)

    expect(screen.getByTestId('pasteboard-scroll').dataset.spreadCount).toBe(
      '40',
    )
    const mounted = screen.getAllByTestId('spread-view')
    expect(mounted.length).toBeGreaterThan(0)
    expect(mounted.length).toBeLessThan(40)
    expect(
      screen.getAllByTestId('spread-frame-placeholder').length,
    ).toBeGreaterThan(0)
    expect(screen.queryByText(/Pasteboard workspace arrives/)).toBeNull()
  })

  it('locks the shell to the viewport when the gallery is long', () => {
    seedGallery(50)
    render(<EditorShell />)

    expect(screen.getByTestId('editor-shell')).toBeTruthy()
    expect(screen.getByTestId('editor-workspace')).toBeTruthy()
    expect(
      screen.getByTestId('filmstrip').getAttribute('data-gallery-count'),
    ).toBe('50')

    expect(editorShellCss).toMatch(
      /\.editor-shell\s*\{[^}]*overflow:\s*hidden/s,
    )
    expect(editorShellCss).toMatch(/\.editor-shell\s*\{[^}]*max-width:\s*100%/s)
    expect(editorShellCss).toMatch(/\.editor-shell\s*\{[^}]*min-width:\s*0/s)
    expect(editorShellCss).toMatch(
      /\.editor-workspace,\s*\.cover-stage\s*\{[^}]*background-color:\s*var\(--canvas\)[^}]*radial-gradient\([^)]*var\(--dot\)/s,
    )
    expect(editorShellCss).toMatch(
      /\.editor-shell\s*\{[^}]*max-height:\s*var\(--app-svh\)/s,
    )
    expect(editorShellCss).toMatch(
      /\.editor-workspace\s*\{[^}]*min-width:\s*0/s,
    )
  })

  // Owner Must M54 (round 7): the inspector has no hide button of its own;
  // the top-bar toggle hides and shows it.
  it('hides the inspector only from the top-bar toggle', () => {
    render(<EditorShell />)
    // Open by default (uikit/src/sandbox/chrome.tsx:139).
    expect(screen.getByTestId('resize-right')).toBeTruthy()
    expect(screen.queryByTestId('panel-collapse-right')).toBeNull()
    fireEvent.click(screen.getByTestId('toggle-r'))
    expect(screen.queryByTestId('resize-right')).toBeNull()
    expect(screen.getByTestId('panel-l').getAttribute('data-open')).toBe('true')
    fireEvent.click(screen.getByTestId('toggle-r'))
    expect(screen.getByTestId('resize-right')).toBeTruthy()
  })

  it('shows Grant access only when permission is required', () => {
    render(<EditorShell />)
    expect(screen.queryByTestId('regrant-library')).toBeNull()
    expect(screen.queryByTestId('book-lock-banner')).toBeNull()

    act(() => {
      setAccessPhaseForTests('permission-required')
    })
    const grant = screen.getByTestId('regrant-library')
    expect(grant.textContent).toBe('Grant access')
    expect(grant.tagName).toBe('BUTTON')
  })

  it('shows the lock banner and drops the saved meta when locked elsewhere', async () => {
    render(<EditorShell />)
    await act(async () => {
      await attachMemoryLibraryForTests()
    })
    expect(screen.getByTestId('book-size').textContent).toContain('saved')
    act(() => {
      setAccessPhaseForTests('locked-elsewhere')
    })
    expect(screen.getByTestId('book-lock-banner').textContent).toBe(
      'This book is open in another tab',
    )
    expect(screen.getByTestId('book-size').textContent).not.toContain('saved')
  })

  it('shows the editor status as a kit pill inside the canvas, empty when cleared', () => {
    setEditorStatus('')
    render(<EditorShell />)
    const pill = screen.getByTestId('editor-status')
    expect(pill.classList.contains('editor-status-pill')).toBe(true)
    expect(pill.getAttribute('role')).toBe('status')
    expect(screen.getByTestId('editor-workspace').contains(pill)).toBe(true)
    expect(pill.textContent).toBe('')
    expect(editorShellCss).toMatch(
      /\.editor-status-pill\s*\{[^}]*pointer-events:\s*none/s,
    )
    // Never a visible chip (kit canvas has none); stays rendered so the live
    // region announces.
    expect(editorShellCss).toMatch(
      /\.editor-status-pill\s*\{[^}]*clip-path:\s*inset\(50%\)/s,
    )

    act(() => {
      setEditorStatus('Book saved')
    })
    expect(screen.getByTestId('editor-status').textContent).toBe('Book saved')
    expect(screen.getByTestId('editor-status').hasAttribute('data-pill')).toBe(
      false,
    )

    act(() => {
      setEditorStatus('')
    })
    expect(screen.getByTestId('editor-status').textContent).toBe('')
  })

  it('paints the frame drag hint as the kit pill, and only that status', () => {
    render(<EditorShell />)
    act(() => {
      setEditorStatus(STATUS_FRAME_DRAG)
    })
    const pill = screen.getByTestId('editor-status')
    expect(pill.textContent).toBe(STATUS_FRAME_DRAG)
    expect(pill.getAttribute('data-pill')).toBe('true')
    expect(editorShellCss).toMatch(
      /\.editor-status-pill\[data-pill='true'\]\s*\{[^}]*clip-path:\s*none/s,
    )

    act(() => {
      setEditorStatus(STATUS_SWAPPED)
    })
    expect(pill.hasAttribute('data-pill')).toBe(false)
    act(() => {
      setEditorStatus('')
    })
    expect(pill.hasAttribute('data-pill')).toBe(false)
  })

  it('disables Preview when the book has no spreads', () => {
    const { book, sessionMeta } = getBookStoreSnapshot()
    resetBookStore({
      book: { ...book, spreads: [] },
      sessionMeta,
      importRunning: false,
      importExpectedCount: 0,
    })
    render(<EditorShell />)
    expect(screen.getByTestId('present').hasAttribute('disabled')).toBe(true)
  })

  it('opens the site preview over the mounted, inert editor; Esc returns', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {
          return undefined
        }
        disconnect() {
          return undefined
        }
      },
    )
    render(<EditorShell />)
    const present = screen.getByTestId('present')
    fireEvent.click(present)
    expect(screen.getByTestId('site-preview-bar')).toBeTruthy()
    // Awaits the lazy chunk itself, not findBy's 1 s wall-clock budget: a
    // cold import of the site modules under load can take longer.
    await act(() => import('./SitePreview'))
    const scroll = screen.getByTestId('site-preview-scroll')
    expect(scroll.className).toContain('site')
    expect(screen.getByTestId('site-label').textContent).toBe('Cover')
    expect(screen.queryByTestId('editor-status')).not.toBeNull()
    expect(screen.getByTestId('editor-shell').hasAttribute('inert')).toBe(true)
    expect(document.activeElement).toBe(screen.getByTestId('site-preview'))

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    })
    expect(screen.queryByTestId('site-preview')).toBeNull()
    expect(screen.getByTestId('editor-shell').hasAttribute('inert')).toBe(false)
    expect(document.activeElement).toBe(present)
    vi.unstubAllGlobals()
  })

  it('opens Settings over the inert editor; Back returns focus to ⚙', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {
          return undefined
        }
        disconnect() {
          return undefined
        }
      },
    )
    render(<EditorShell />)
    const gear = screen.getByTestId('editor-settings-open')
    fireEvent.click(gear)
    const settings = screen.getByTestId('editor-settings')
    const shell = screen.getByTestId('editor-shell')
    expect(shell.hasAttribute('inert')).toBe(true)
    // Outside the shell (and the top bar's stacking context).
    expect(shell.contains(settings)).toBe(false)

    fireEvent.click(screen.getByTestId('editor-settings-back'))
    expect(screen.queryByTestId('editor-settings')).toBeNull()
    expect(shell.hasAttribute('inert')).toBe(false)
    expect(document.activeElement).toBe(gear)
    vi.unstubAllGlobals()
  })

  it('opening Preview ends photo pick mode (FM4), even by keyboard', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {
          return undefined
        }
        disconnect() {
          return undefined
        }
      },
    )
    render(<EditorShell />)
    const book = addSpread(
      makeBook({ id: 'pick', spreads: [], gallery: ['a'], assets: { a: {} } }),
      { id: 's0' },
    )
    const frame = book.spreads[0]?.frames[0]
    assert(frame !== undefined, 'expected a frame')
    act(() => {
      resetBookStore({
        book,
        sessionMeta: new Map(),
        previewUrls: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      startPhotoPick({ spreadId: 's0', frameId: frame.id, kind: 'place' })
    })
    expect(getPhotoPick()).not.toBeNull()
    // A click with no pointerdown: only the Preview hook can end it.
    fireEvent.click(screen.getByTestId('present'))
    expect(getPhotoPick()).toBeNull()
    vi.unstubAllGlobals()
  })

  it('has no Rename / New book / Save chrome', async () => {
    render(<EditorShell />)
    await act(async () => {
      await attachMemoryLibraryForTests()
    })
    expect(getProjectSessionSnapshot().bookId).not.toBeNull()
    for (const id of ['rename-book', 'create-book', 'save-book']) {
      expect(screen.queryByTestId(id)).toBeNull()
    }
    expect(screen.getByTestId('book-title').textContent).toBe('Untitled book')
  })

  it('names the open book in the tab, follows renames, restores Polka on unmount', () => {
    const open = (title: string) => {
      act(() => {
        resetBookStore({
          book: makeBook({ title }),
          sessionMeta: new Map(),
          importRunning: false,
          importExpectedCount: 0,
        })
      })
    }
    document.title = 'Polka'
    open('Alps')
    const { unmount } = render(<EditorShell />)
    expect(document.title).toBe('Alps, Polka')

    open('Sea')
    expect(document.title).toBe('Sea, Polka')

    unmount()
    expect(document.title).toBe('Polka')
  })
})
