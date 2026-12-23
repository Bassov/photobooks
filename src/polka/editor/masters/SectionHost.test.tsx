import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { clearToasts, editorToasts } from '../state/toasts'
import { useShownChange } from './items/changes'
import { masterOf } from './mastersModel'
import { SectionHost } from './SectionHost'
import { closeMaster, getMasterEdit } from './state/edit'

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)
const letterOf = (id: string) => {
  const { book } = getBookStoreSnapshot()
  const spread = book.spreads.find((s) => s.id === id)
  return spread === undefined ? 'gone' : masterOf(book, spread)
}
const toasts = () => editorToasts.visible.map((t) => t.text)

/** Masters A (default) and B `Chapter`; s3 (pages 4–5) has none, s4 keeps two copies of A's items. */
function seed(): void {
  const book = run(
    makeBook({
      spreads: ['s1', 's2', 's3', 's4', 's5'].map((id) =>
        makeSpread({ id, frames: [] }),
      ),
    }),
    { type: 'addParent', id: 'parent-1', letter: true },
    { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
    { type: 'setDefaultParent', parentId: 'parent-1' },
    { type: 'setSpreadParent', spreadId: 's3', parentId: null },
  )
  resetBookStore({
    book: {
      ...book,
      spreads: book.spreads.map((s) =>
        s.id === 's4'
          ? {
              ...s,
              parentOverrides: {
                frames: [
                  { ...makeFrame({ id: 'c1' }), overridesId: 'm1' },
                  { ...makeFrame({ id: 'c2' }), overridesId: 'm2' },
                ],
              },
            }
          : s,
      ),
    },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

/** An element's words, the kit's spaces as plain ones. */
const words = (el: Element) => el.textContent.replace(/\s+/g, ' ').trim()
const select = () => screen.getByRole('button', { name: /Master/ })
const shown = () => words(select())
const edit = () => screen.getByRole('button', { name: 'Edit master' })

async function pick(name: string) {
  fireEvent.click(select())
  const options = await screen.findAllByRole('option')
  const option = options.find((o) => words(o) === name)
  if (option === undefined) throw new Error(`no option ${name}`)
  fireEvent.click(option)
}

beforeEach(() => {
  seed()
})

afterEach(() => {
  cleanup()
  clearToasts()
  closeMaster()
})

describe('SectionHost', () => {
  it("lists the book's masters then None, the spread's own shown; Edit master on", async () => {
    render(<SectionHost spreadId="s1" />)
    expect(screen.getByRole('heading', { name: 'Master' })).toBeTruthy()
    expect(shown()).toContain('A Untitled')
    expect(edit().hasAttribute('disabled')).toBe(false)
    // the changed items' list is P33b's: none drawn under a master
    expect(screen.queryByText('Changed on this spread')).toBeNull()
    expect(screen.queryAllByRole('listitem')).toEqual([])
    fireEvent.click(select())
    const options = await screen.findAllByRole('option')
    expect(options.map(words)).toEqual(['A Untitled', 'B Chapter', 'None'])
  })

  it('Edit master opens the spread’s master, back to the spread', () => {
    render(<SectionHost spreadId="s2" />)
    fireEvent.click(edit())
    expect(getMasterEdit()).toEqual({
      parentId: 'parent-1',
      picked: false,
      opener: null,
    })
  })

  it('Edit master opens the master the spread follows after an edit made elsewhere', () => {
    render(<SectionHost spreadId="s4" />)
    act(() => {
      dispatchBookOp({
        type: 'addGuide',
        spreadId: 's4',
        orientation: 'vertical',
        offsetMm: 20,
      })
      dispatchBookOp({
        type: 'setSpreadParent',
        spreadId: 's4',
        parentId: 'parent-2',
      })
    })
    fireEvent.click(edit())
    expect(getMasterEdit()?.parentId).toBe('parent-2')
  })

  it('Reset to master names the pages the spread stands on after an edit made elsewhere', () => {
    render(<SectionHost spreadId="s4" />)
    act(() => {
      dispatchBookOp({ type: 'moveSpread', spreadId: 's4', toIndex: 1 })
    })
    act(() => {
      fireEvent.click(screen.getByText('Reset to master'))
    })
    expect(toasts()).toEqual(['Pages 2–3 follow master A again'])
  })

  it('a spread with no master reads None and Edit master is off', () => {
    render(<SectionHost spreadId="s3" />)
    expect(shown()).toContain('None')
    expect(edit().hasAttribute('disabled')).toBe(true)
    expect(screen.queryByText('Changed on this spread')).toBeNull()
  })

  it('a pick is one step that applies the master and says nothing; None takes it away', async () => {
    render(<SectionHost spreadId="s2" />)
    await pick('B Chapter')
    expect(letterOf('s2')).toBe('B')
    expect(shown()).toContain('B Chapter')
    expect(toasts()).toEqual([])
    act(() => {
      undoBook()
    })
    expect(letterOf('s2')).toBe('A')
    expect(shown()).toContain('A Untitled')
    await pick('None')
    expect(letterOf('s2')).toBeNull()
    expect(edit().hasAttribute('disabled')).toBe(true)
  })

  it('with changed items the kept sentence stands with Undo', async () => {
    render(<SectionHost spreadId="s4" />)
    await pick('B Chapter')
    expect(letterOf('s4')).toBe('B')
    expect(toasts()).toEqual([
      'Pages 6–7 use master B. 2 changed items stay as the spread’s own',
    ])
    expect(editorToasts.visible[0]?.action?.label).toBe('Undo')
  })

  it('lists the spread’s changes; a row’s reset is one step, focus to the next row', () => {
    render(<SectionHost spreadId="s4" />)
    expect(screen.getByText('Changed on this spread')).toBeTruthy()
    const rows = () => screen.getAllByRole('listitem').map(words)
    expect(rows()).toEqual(['Text, leftchanged', 'Text, leftchanged'])
    const [first] = screen.getAllByRole('button', {
      name: /^Reset .* to master$/,
    })
    act(() => {
      fireEvent.click(need(first))
    })
    const copies = () =>
      getBookStoreSnapshot()
        .book.spreads.find((s) => s.id === 's4')
        ?.parentOverrides?.frames?.map((f) => f.overridesId)
    expect(copies()).toEqual(['m2'])
    expect(rows()).toEqual(['Text, leftchanged'])
    expect(document.activeElement?.getAttribute('data-id')).toBe('m2')
    act(() => {
      undoBook()
    })
    expect(copies()).toEqual(['m1', 'm2'])
  })

  it('a row under the pointer shows its item; none once the section goes', () => {
    const { unmount } = render(<SectionHost spreadId="s4" />)
    const { result } = renderHook(() => useShownChange('s4'))
    const row = screen.getAllByRole('listitem')[1]
    act(() => {
      fireEvent.pointerEnter(need(row))
    })
    expect(result.current).toBe('m2')
    act(() => {
      unmount()
    })
    expect(result.current).toBeNull()
  })

  it('another spread’s section tells its own spread, and the one it left shows none', () => {
    const { rerender } = render(<SectionHost spreadId="s2" />)
    const { result } = renderHook(() => useShownChange('s4'))
    rerender(<SectionHost spreadId="s4" />)
    act(() => {
      fireEvent.pointerEnter(need(screen.getAllByRole('listitem')[0]))
    })
    expect(result.current).toBe('m1')
    rerender(<SectionHost spreadId="s2" />)
    expect(result.current).toBeNull()
  })

  it('Reset to master resets the spread, says so with Undo', () => {
    render(<SectionHost spreadId="s4" />)
    act(() => {
      fireEvent.click(screen.getByText('Reset to master'))
    })
    const spread = () =>
      getBookStoreSnapshot().book.spreads.find((s) => s.id === 's4')
    expect(spread()?.parentOverrides).toBeUndefined()
    expect(screen.queryByText('Changed on this spread')).toBeNull()
    expect(toasts()).toEqual(['Pages 6–7 follow master A again'])
    act(() => {
      editorToasts.visible[0]?.action?.onAction?.()
    })
    expect(spread()?.parentOverrides?.frames).toHaveLength(2)
  })

  it('a book with no masters lists None alone', async () => {
    resetBookStore({
      book: makeBook({ spreads: [makeSpread({ id: 's1', frames: [] })] }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    render(<SectionHost spreadId="s1" />)
    expect(shown()).toBe('None')
    fireEvent.click(select())
    const options = await screen.findAllByRole('option')
    expect(options.map(words)).toEqual(['None'])
  })

  it('draws nothing for a spread that is gone', () => {
    const { container } = render(<SectionHost spreadId="gone" />)
    expect(container.childElementCount).toBe(0)
  })
})
