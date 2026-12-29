import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../../core'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'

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
vi.mock('../../../../editor/projectSession', () => project)
// The bar's own tests cover it.
vi.mock('../../frame/Bar', () => ({
  Bar: () => <header className="pk-topbar" />,
}))

const { EditorScreen } = await import('../../EditorScreen')
const { dispatchBookOp, getBookStoreSnapshot, resetBookStore } =
  await import('../../../../editor/bookStore')
const { getEditorTool, resetEditorToolForTests, setEditorTool } =
  await import('../../../../editor/editorToolStore')
const { getMode, resetMode, setMode } = await import('../../state/mode')
const { open, resetView } = await import('../../state/view')
const { closeMaster, getMasterEdit, holdSameOff, openMaster } =
  await import('../state/edit')
const { masterGrid } = await import('./gridValues')
const { MasterEditHost } = await import('./MasterEditHost')

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)
const book = () => getBookStoreSnapshot().book
const parent = (id: string) => book().parents?.find((p) => p.id === id)
/** Master A's grid as the engine resolves it. */
const grid = () => masterGrid(book(), 'parent-1')?.panel.values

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
    book: run(
      makeBook({
        settings: { trim: { widthMm: 280, heightMm: 210 } },
        spreads: [makeSpread({ id: 's0' }), makeSpread({ id: 's1' })],
      }),
      { type: 'addParent', id: 'parent-1', letter: true },
      { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
      { type: 'setDefaultParent', parentId: 'parent-1' },
      { type: 'setSpreadParent', spreadId: 's0', parentId: 'parent-1' },
      { type: 'setSpreadParent', spreadId: 's1', parentId: 'parent-1' },
    ),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  closeMaster()
  holdSameOff('parent-1', false)
  resetMode()
  resetView()
  resetBookStore()
  resetEditorToolForTests()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  project.setBook('b1')
})

function showMaster(
  parentId = 'parent-1',
  opts: { picked?: boolean; opener?: string } = {},
) {
  act(() => {
    open('s1')
    setMode('design')
    openMaster(parentId, opts)
  })
  return render(<EditorScreen />)
}

const band = () => document.querySelector('.pk-band')
const panel = () =>
  screen.getByRole('heading', { name: /^Master [AB]$/ }).closest('aside') ??
  document.body
const switchOf = (name: string) => screen.getByRole('switch', { name })
const field = (name: string) => within(panel()).getByRole('textbox', { name })

describe('MasterEditHost (Spec rd-prod-w4 §7 P32a)', () => {
  it('the master on the table: the band, the bar, the panel, no tray', () => {
    showMaster()
    expect(band()?.textContent).toContain('Editing master A')
    expect(band()?.textContent).toContain('2')
    expect(panel().textContent).toContain('Untitled, used on 2 spreads')
    expect(document.querySelector('.pk-frame-tray')?.children).toHaveLength(0)
    expect(
      screen.getByRole('toolbar', { name: 'Spread' }).textContent,
    ).toContain('Master A')
    expect(field('Name')).toHaveProperty('value', 'Untitled')
    expect(document.querySelector('.po-master-chips')).toBeNull()
  })

  it('nothing on the table with the mode not Design', () => {
    act(() => {
      openMaster('parent-1')
    })
    render(<EditorScreen />)
    expect(band()).toBeNull()
  })

  it('Done leaves the master and the opener takes the focus', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => {
      fn(0)
      return 0
    })
    showMaster('parent-1', { opener: '.pk-topbar' })
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(getMasterEdit()).toBeNull()
    expect(band()).toBeNull()
  })

  it('Esc leaves it; Arrange leaves it', () => {
    showMaster()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(getMasterEdit()).toBeNull()
    cleanup()
    showMaster()
    act(() => {
      setMode('arrange')
    })
    expect(getMasterEdit()).toBeNull()
  })

  it('the Frame tool picks nothing: back to Select at once', () => {
    setEditorTool('frame')
    showMaster()
    expect(getEditorTool()).toBe('select')
    act(() => {
      setEditorTool('frame')
    })
    expect(getEditorTool()).toBe('select')
  })

  it("the pager steps over the book's masters", () => {
    showMaster()
    const bar = screen.getByRole('toolbar', { name: 'Spread' })
    expect(
      within(bar).getByRole('button', { name: 'Previous spread' }),
    ).toHaveProperty('disabled', true)
    fireEvent.click(within(bar).getByRole('button', { name: 'Next spread' }))
    expect(getMasterEdit()?.parentId).toBe('parent-2')
    expect(band()?.textContent).toContain('Editing master B')
    fireEvent.click(
      within(screen.getByRole('toolbar', { name: 'Spread' })).getByRole(
        'button',
        { name: 'Previous spread' },
      ),
    )
    expect(getMasterEdit()?.parentId).toBe('parent-1')
  })

  it('page numbers on draw the # chips; off takes them away', () => {
    showMaster()
    expect(switchOf('Show on this master')).toHaveProperty('checked', false)
    expect(screen.getByText('Its spreads print no page numbers')).toBeTruthy()
    fireEvent.click(switchOf('Show on this master'))
    expect(parent('parent-1')?.pageNumbers?.length).toBeGreaterThan(0)
    expect(document.querySelectorAll('.po-master-chip').length).toBeGreaterThan(
      0,
    )
    expect(screen.getByText('In the outer corners, as 1, 2, 3')).toBeTruthy()
    fireEvent.click(switchOf('Show on this master'))
    expect(parent('parent-1')?.pageNumbers ?? []).toEqual([])
    expect(document.querySelector('.po-master-chips')).toBeNull()
  })

  it('a typed Columns stores on the master; out of range stores nothing', () => {
    showMaster()
    const cols = within(panel()).getByRole('textbox', { name: 'Columns' })
    fireEvent.change(cols, { target: { value: '5' } })
    fireEvent.blur(cols)
    expect(grid()?.cols).toBe(5)
    fireEvent.change(cols, { target: { value: '40' } })
    fireEvent.blur(cols)
    expect(grid()?.cols).not.toBe(40)
  })

  it('Same on all sides: a margin sets all four; off, one', () => {
    showMaster()
    const top = within(panel()).getByRole('textbox', { name: 'Top' })
    fireEvent.change(top, { target: { value: '20' } })
    fireEvent.blur(top)
    const g = grid()
    expect([g?.top, g?.bottom, g?.inside, g?.outside]).toEqual([20, 20, 20, 20])
    fireEvent.click(switchOf('Same on all sides'))
    expect(switchOf('Same on all sides')).toHaveProperty('checked', false)
    fireEvent.change(top, { target: { value: '12' } })
    fireEvent.blur(top)
    expect(grid()?.top).toBe(12)
    expect(grid()?.bottom).toBe(20)
    fireEvent.click(switchOf('Same on all sides'))
    expect(grid()?.bottom).toBe(12)
  })

  it('a new master opens with its name picked; Enter keeps the trimmed name', () => {
    showMaster('parent-2', { picked: true })
    const name = field('Name')
    expect(document.activeElement).toBe(name)
    fireEvent.change(name, { target: { value: '  Openers ' } })
    fireEvent.keyDown(name, { key: 'Enter' })
    expect(parent('parent-2')?.name).toBe('Openers')
    expect(getMasterEdit()?.picked).toBe(false)
  })

  it('an empty name or Esc keeps the old one', () => {
    showMaster('parent-2')
    const name = field('Name')
    fireEvent.change(name, { target: { value: '  ' } })
    fireEvent.blur(name)
    expect(parent('parent-2')?.name).toBe('Chapter')
    expect(name).toHaveProperty('value', 'Chapter')
    fireEvent.change(name, { target: { value: 'Other' } })
    fireEvent.keyDown(name, { key: 'Escape' })
    expect(parent('parent-2')?.name).toBe('Chapter')
    expect(name).toHaveProperty('value', 'Chapter')
    expect(getMasterEdit()).not.toBeNull()
  })

  it('the master taken away (an undo of its making) closes the page', () => {
    showMaster('parent-2')
    act(() => {
      dispatchBookOp({ type: 'removeParent', parentId: 'parent-2' })
    })
    expect(getMasterEdit()).toBeNull()
    expect(band()).toBeNull()
  })

  it('opened from the whole book the frame lays the master out as a spread', () => {
    act(() => {
      setMode('design')
      openMaster('parent-1')
    })
    render(<EditorScreen />)
    expect(document.querySelector<HTMLElement>('.pk-frame')?.dataset.view).toBe(
      'spread',
    )
    expect(band()).not.toBeNull()
  })

  it('another book closes the master', () => {
    showMaster()
    act(() => {
      project.setBook('b2')
    })
    expect(getMasterEdit()).toBeNull()
  })

  it('Design again keeps the master', () => {
    showMaster()
    act(() => {
      setMode('design')
    })
    expect(getMode()).toBe('design')
    expect(getMasterEdit()).not.toBeNull()
  })

  it('reads Esc before the table’s own keys stop it', () => {
    showMaster()
    const stop = (e: Event) => {
      e.stopPropagation()
    }
    document.body.addEventListener('keydown', stop)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    document.body.removeEventListener('keydown', stop)
    expect(getMasterEdit()).toBeNull()
  })

  it('gone from the table it hears no Esc, mode or tool', () => {
    act(() => {
      setMode('design')
      openMaster('parent-1')
    })
    // the host alone: the editor's own leaving starts it all again
    const { unmount } = render(
      <MasterEditHost parentId="parent-1" picked={false} />,
    )
    unmount()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(getMasterEdit()).not.toBeNull()
    act(() => {
      setEditorTool('frame')
    })
    expect(getEditorTool()).toBe('frame')
    act(() => {
      setMode('arrange')
    })
    expect(getMasterEdit()).not.toBeNull()
  })

  it('a book with no masters closes it', () => {
    resetBookStore({
      book: makeBook({ spreads: [makeSpread({ id: 's1' })] }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    showMaster()
    expect(getMasterEdit()).toBeNull()
    expect(band()).toBeNull()
  })

  it('the last master: Next is off', () => {
    showMaster('parent-2')
    const bar = screen.getByRole('toolbar', { name: 'Spread' })
    expect(
      within(bar).getByRole('button', { name: 'Next spread' }),
    ).toHaveProperty('disabled', true)
    expect(
      within(bar).getByRole('button', { name: 'Previous spread' }),
    ).toHaveProperty('disabled', false)
  })

  it('the bar shows Select, or Text while it is the tool', () => {
    showMaster()
    const picked = () =>
      [...document.querySelectorAll('.pk-tool[data-selected]')].map((t) =>
        t.getAttribute('aria-label'),
      )
    expect(picked()).toEqual(['Select'])
    act(() => {
      setEditorTool('text')
    })
    expect(picked()).toEqual(['Text'])
  })

  it('the table is named for the master (M329); a spread keeps its pages', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => {
      fn(0)
      return 0
    })
    showMaster()
    const table = () => screen.getByRole('application')
    expect(table().getAttribute('aria-label')).toBe('Master A')
    fireEvent.click(
      within(screen.getByRole('toolbar', { name: 'Spread' })).getByRole(
        'button',
        { name: 'Next spread' },
      ),
    )
    expect(table().getAttribute('aria-label')).toBe('Master B')
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(band()).toBeNull()
    expect(table().getAttribute('aria-label')).toMatch(/^Spread, pages \d/)
  })

  it('Rulers on: the rulers stand on the table the band is in (M328)', () => {
    showMaster()
    const rulers = () =>
      screen
        .getByRole('toolbar', { name: 'Spread' })
        .querySelector('button[aria-label="Rulers"]') ?? document.body
    fireEvent.click(rulers())
    const table = screen.getByRole('application')
    expect(table.querySelector(':scope > .pk-band')).not.toBeNull()
    expect(table.querySelector('.pk-ruler[data-ruler="h"]')).not.toBeNull()
    expect(table.querySelector('.pk-ruler[data-ruler="v"]')).not.toBeNull()
    fireEvent.click(rulers())
    expect(table.querySelector('.pk-ruler')).toBeNull()
  })

  it('the chips stand at the folio boxes in per cent of the pair', () => {
    showMaster()
    fireEvent.click(switchOf('Show on this master'))
    const p = parent('parent-1')
    const first = p?.pageNumbers?.[0]
    const chip = document.querySelector<HTMLElement>('.po-master-chip')
    const left =
      first?.align === 'right'
        ? (first.rect.x + first.rect.width) / 560
        : (first?.rect.x ?? 0) / 560
    expect(chip?.style.left).toBe(`${(left * 100).toFixed(3)}%`)
    const top = ((first?.rect.y ?? 0) + (first?.rect.height ?? 0) / 2) / 210
    expect(chip?.style.top).toBe(`${(top * 100).toFixed(3)}%`)
  })
})
