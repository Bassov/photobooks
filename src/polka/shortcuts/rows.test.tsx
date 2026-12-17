import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'

const project = vi.hoisted(() => {
  const snapshot = {
    libraryOpen: true,
    bookId: 'b1' as string | null,
    savePhase: 'idle',
    dirty: false,
  }
  return {
    getProjectSessionSnapshot: () => snapshot,
    subscribeProjectSession: () => () => undefined,
    leaveEditorForLibrary: vi.fn(() => Promise.resolve()),
    renameBookInLibrary: vi.fn(() => Promise.resolve()),
    saveBookNow: vi.fn(() => Promise.resolve()),
    saveBeforePageLeave: vi.fn(),
  }
})
vi.mock('../../editor/projectSession', () => project)
vi.mock('../editor/frame/keyFont', () => ({ loadKeyFont: vi.fn() }))
// The Cover measures fonts the DOM here has none of; no row is its own.
vi.mock('../editor/slots/Cover', () => ({ Cover: () => null }))
vi.mock('../../editor/session/bookFromFolder', () => ({
  checkForNewPhotos: vi.fn(() => Promise.resolve(0)),
  changePhotoFolder: vi.fn(() => Promise.resolve()),
}))
vi.mock('../../editor/thumbCache', async (load) => ({
  ...(await load<typeof import('../../editor/thumbCache')>()),
  ensureThumb: vi.fn(),
}))

const { SHORTCUT_COLUMNS } = await import('../kitFrame')
const { NO_KEY, SHORTCUT_ROWS } = await import('./rows')
const { EditorScreen } = await import('../editor/EditorScreen')
const { dispatchBookOp, getBookStoreSnapshot, resetBookStore } =
  await import('../../editor/bookStore')
const { getView, open, resetView } = await import('../editor/state/view')
const { setMode } = await import('../editor/state/mode')
const { getEditorTool } = await import('../../editor/editorToolStore')
const { closeShortcuts } = await import('./sheet')
const { choose } = await import('../editor/design/select/usePress')
const { getCrop } = await import('../editor/design/state/crop')
const { getFrameSelection } = await import('../../editor/frameSelection')

const book = () => getBookStoreSnapshot().book
const ids = () => book().spreads.map((s) => s.id)
const framesOf = () => need(book().spreads[0]).frames
const frame = (id: string) => need(framesOf().find((f) => f.id === id))
const zOf = (id: string) => frame(id).z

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
  const assets = Object.fromEntries(
    ['a', 'b', 'c', 'd'].map((id) => [id, { widthPx: 3600, heightPx: 2400 }]),
  )
  resetBookStore({
    book: makeBook({
      title: 'Trip',
      assets,
      gallery: ['a', 'b', 'c', 'd'],
      spreads: ['s1', 's2', 's3'].map((id) =>
        makeSpread({
          id,
          frames: [
            makeFrame({ id: `${id}f1`, assetId: 'a' }),
            makeFrame({ id: `${id}f2`, assetId: 'b' }),
          ],
        }),
      ),
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  render(<EditorScreen />)
})

afterEach(() => {
  act(() => {
    closeShortcuts()
    setMode('arrange')
    resetView()
  })
  cleanup()
  resetBookStore()
  vi.unstubAllGlobals()
})

/** A keydown on `target`; whether something took it (its default prevented). */
function press(init: KeyboardEventInit, target: EventTarget = window): boolean {
  const e = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  })
  act(() => {
    target.dispatchEvent(e)
  })
  return e.defaultPrevented
}

function onSpread(id = 's1') {
  act(() => {
    open(id)
  })
}

function inDesign() {
  onSpread()
  act(() => {
    setMode('design')
  })
}

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

/** Design on spread s1 with its first frame picked (Select's keys answer on the table). */
function pickedInDesign(id = 's1f1') {
  inDesign()
  act(() => {
    choose('s1', [id])
  })
}

/** The whole book's cell of spread `at`, focused (its keys are the focused cell's). */
function cell(at: number): HTMLElement {
  const el = need(
    document.querySelectorAll<HTMLElement>(
      '.pk-fp-grid > .pk-fp-cell[data-kind="spread"]',
    )[at],
  )
  act(() => {
    el.focus()
  })
  return el
}
const table = () =>
  need(document.querySelector<HTMLElement>('.pk-table-view[data-camera]'))
const tile = (id: string) =>
  need(document.querySelector<HTMLElement>(`[data-photo="${id}"]`))
const picked = () =>
  [...document.querySelectorAll('[data-photo][aria-selected="true"]')].map(
    (el) => el.getAttribute('data-photo'),
  )

/** The spread's arrangement, to see a layout change. */
const arrangement = (id: string) =>
  JSON.stringify(book().spreads.find((s) => s.id === id))

/** A layout step on the open spread with ⇧] then ⇧[. */
function cyclesLayouts() {
  const was = arrangement('s1')
  expect(press({ code: 'BracketRight', key: '}', shiftKey: true })).toBe(true)
  expect(arrangement('s1')).not.toBe(was)
  expect(press({ code: 'BracketLeft', key: '{', shiftKey: true })).toBe(true)
}

/** Per row of the sheet, its key pressed in the editor and what it did. */
const PROBES: Readonly<Record<string, () => void>> = {
  Undo: () => {
    act(() => {
      dispatchBookOp({ type: 'setTitle', title: 'Changed' })
    })
    expect(press({ key: 'z', ctrlKey: true })).toBe(true)
    expect(book().title).toBe('Trip')
  },
  Redo: () => {
    act(() => {
      dispatchBookOp({ type: 'setTitle', title: 'Changed' })
    })
    press({ key: 'z', ctrlKey: true })
    expect(press({ key: 'Z', ctrlKey: true, shiftKey: true })).toBe(true)
    expect(book().title).toBe('Changed')
  },
  'Save now': () => {
    expect(press({ key: 's', ctrlKey: true })).toBe(true)
    expect(project.saveBookNow).toHaveBeenCalled()
  },
  'This list': () => {
    expect(press({ key: '?', shiftKey: true })).toBe(true)
    expect(screen.getByRole('dialog', { name: 'Shortcuts' })).toBeTruthy()
  },
  'Close, or back to the whole book': () => {
    onSpread()
    expect(press({ key: 'Escape' })).toBe(true)
    expect(getView().view).toBe('book')
  },
  'Fit the spread': () => {
    onSpread()
    expect(press({ key: '0', ctrlKey: true })).toBe(true)
  },
  'Zoom in, zoom out': () => {
    onSpread()
    expect(press({ key: '+', ctrlKey: true })).toBe(true)
    expect(press({ key: '-', ctrlKey: true })).toBe(true)
  },
  'Zoom at the pointer': () => {
    onSpread()
    const wheel = new WheelEvent('wheel', {
      deltaY: -100,
      cancelable: true,
      bubbles: true,
    })
    // the test DOM's WheelEvent drops the modifier keys of its init
    Object.defineProperty(wheel, 'ctrlKey', { value: true })
    act(() => {
      table().dispatchEvent(wheel)
    })
    expect(wheel.defaultPrevented).toBe(true)
  },
  'Move the view': () => {
    onSpread()
    expect(table().getAttribute('data-hand')).toBeNull()
    expect(press({ key: ' ', code: 'Space' })).toBe(true)
    expect(table().getAttribute('data-hand')).toBe('grab')
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keyup', { key: ' ', code: 'Space' }),
      )
    })
    expect(table().getAttribute('data-hand')).toBeNull()
    press({ key: 'h' })
    expect(table().getAttribute('data-hand')).toBe('grab')
  },
  'Open the spread': () => {
    const first = cell(0)
    first.focus()
    expect(press({ key: 'Enter' }, first)).toBe(true)
    expect(getView()).toMatchObject({ view: 'spread', spreadId: 's1' })
  },
  'Previous, next spread': () => {
    onSpread('s2')
    expect(press({ key: 'ArrowRight' })).toBe(true)
    expect(getView().spreadId).toBe('s3')
    expect(press({ key: 'ArrowLeft' })).toBe(true)
    expect(getView().spreadId).toBe('s2')
  },
  'Move the spread': () => {
    // page 1 and the last page keep their places (P11d): a fourth spread gives two pairs that may move
    act(() => {
      dispatchBookOp({ type: 'addSpread', id: 's4' })
    })
    expect(press({ key: 'ArrowDown', altKey: true }, cell(1))).toBe(true)
    expect(ids()).toEqual(['s1', 's3', 's2', 's4'])
  },
  'Cycle the layouts': () => {
    onSpread()
    cyclesLayouts()
  },
  'Remove the photo or the spread': () => {
    expect(press({ key: 'Delete' }, cell(1))).toBe(true)
    expect(ids()).toEqual(['s1', 's3'])
  },
  'Pick several': () => {
    fireEvent.click(tile('a'))
    fireEvent.click(tile('c'), { ctrlKey: true })
    expect(picked().sort()).toEqual(['a', 'c'])
    fireEvent.click(tile('d'), { shiftKey: true })
    expect(picked()).toContain('d')
    expect(picked()).toContain('c')
  },
  'Let go of what is picked': () => {
    fireEvent.click(tile('a'))
    fireEvent.click(tile('b'), { ctrlKey: true })
    expect(picked()).toHaveLength(2)
    press({ key: 'Escape' }, tile('b'))
    expect(picked()).toEqual([])
  },
  'Select, Frame, Text': () => {
    inDesign()
    press({ key: 'f' })
    expect(getEditorTool()).toBe('frame')
    press({ key: 't' })
    expect(getEditorTool()).toBe('text')
    press({ key: 'v' })
    expect(getEditorTool()).toBe('select')
  },
  Grid: () => {
    inDesign()
    expect(press({ key: "'", ctrlKey: true })).toBe(true)
  },
  Guides: () => {
    inDesign()
    expect(press({ key: ';', ctrlKey: true })).toBe(true)
  },
  Snap: () => {
    inDesign()
    expect(press({ key: 'S', shiftKey: true })).toBe(true)
  },
  Rulers: () => {
    inDesign()
    expect(press({ key: 'R', shiftKey: true })).toBe(true)
  },
  'Previous, next layout': () => {
    inDesign()
    cyclesLayouts()
  },
  Inspector: () => {
    pickedInDesign()
    const shown = () => document.querySelectorAll('.pk-insp').length
    expect(shown()).toBe(1)
    expect(press({ key: 'i' })).toBe(true)
    expect(shown()).toBe(0)
    // shown again: the panel's state outlives the test
    expect(press({ key: 'i' })).toBe(true)
    expect(shown()).toBe(1)
  },
  'Move a frame 1 mm': () => {
    pickedInDesign()
    const x = frame('s1f1').rect.x
    expect(press({ key: 'ArrowRight' })).toBe(true)
    expect(frame('s1f1').rect.x).toBeCloseTo(x + 1)
  },
  'Move it 10 mm': () => {
    pickedInDesign()
    const y = frame('s1f1').rect.y
    expect(press({ key: 'ArrowDown', shiftKey: true })).toBe(true)
    expect(frame('s1f1').rect.y).toBeCloseTo(y + 10)
  },
  'Cut, copy, paste': () => {
    pickedInDesign()
    expect(press({ key: 'c', ctrlKey: true })).toBe(true)
    expect(press({ key: 'v', ctrlKey: true })).toBe(true)
    expect(framesOf()).toHaveLength(3)
    act(() => {
      choose('s1', ['s1f2'])
    })
    expect(press({ key: 'x', ctrlKey: true })).toBe(true)
    expect(framesOf().map((f) => f.id)).not.toContain('s1f2')
  },
  Duplicate: () => {
    pickedInDesign()
    expect(press({ key: 'd', ctrlKey: true })).toBe(true)
    expect(framesOf()).toHaveLength(3)
  },
  'Forward, backward': () => {
    pickedInDesign()
    const z = zOf('s1f1')
    expect(press({ key: ']', code: 'BracketRight', ctrlKey: true })).toBe(true)
    expect(zOf('s1f1')).toBeGreaterThan(z)
    expect(press({ key: '[', code: 'BracketLeft', ctrlKey: true })).toBe(true)
    expect(zOf('s1f1')).toBeLessThan(zOf('s1f2'))
  },
  'To front, to back': () => {
    pickedInDesign()
    const front = { key: '}', code: 'BracketRight', ctrlKey: true }
    expect(press({ ...front, shiftKey: true })).toBe(true)
    expect(zOf('s1f1')).toBeGreaterThan(zOf('s1f2'))
    const back = { key: '{', code: 'BracketLeft', ctrlKey: true }
    expect(press({ ...back, shiftKey: true })).toBe(true)
    expect(zOf('s1f1')).toBeLessThan(zOf('s1f2'))
  },
  Lock: () => {
    pickedInDesign()
    expect(press({ key: 'l', ctrlKey: true })).toBe(true)
    expect(frame('s1f1').locked).toBe(true)
  },
  'Delete the frame': () => {
    pickedInDesign()
    expect(press({ key: 'Delete' })).toBe(true)
    expect(framesOf().map((f) => f.id)).toEqual(['s1f2'])
  },
  'Crop or type in the frame': () => {
    pickedInDesign()
    expect(press({ key: 'Enter' }, document.body)).toBe(true)
    expect(getCrop()).toBe('s1f1')
  },
  'Let go of the frame': () => {
    pickedInDesign()
    expect(press({ key: 'Escape' })).toBe(true)
    expect(getFrameSelection()).toBeNull()
  },
  "The frame's menu": () => {
    pickedInDesign()
    expect(press({ key: 'F10', shiftKey: true }, document.body)).toBe(true)
    expect(screen.getByRole('menu', { name: 'Frame' })).toBeTruthy()
  },
}

const kitRows = SHORTCUT_COLUMNS.flatMap((groups) =>
  groups.flatMap((g) => g.rows.map((r) => r.what)),
)

describe('the sheet’s rows', () => {
  it('are the kit’s rows without those the product has no key for, in its order', () => {
    expect(SHORTCUT_ROWS).toEqual(kitRows.filter((what) => !NO_KEY.has(what)))
    expect(SHORTCUT_ROWS).toHaveLength(34)
    for (const what of NO_KEY) expect(kitRows, what).toContain(what)
    expect([...NO_KEY]).toEqual(['Shuffle the spread'])
  })

  it('are read from the kit at the module’s load', async () => {
    vi.resetModules()
    const fresh = await import('./rows')
    expect(fresh.SHORTCUT_ROWS).toHaveLength(34)
    expect(fresh.SHORTCUT_ROWS).toEqual(
      kitRows.filter((what) => !fresh.NO_KEY.has(what)),
    )
    expect(fresh.SHORTCUT_ROWS[0]).toBe('Undo')
    expect(fresh.NO_KEY.size).toBe(1)
  })

  it('every shown row has its key pressed below', () => {
    expect(Object.keys(PROBES).sort()).toEqual([...SHORTCUT_ROWS].sort())
  })

  it.each(SHORTCUT_ROWS.map((what) => [what]))(
    '%s: its key does what the row says in the editor',
    (what) => {
      need(PROBES[what])()
    },
  )
})
