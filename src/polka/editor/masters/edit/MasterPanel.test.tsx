import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../../core'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { TYPING_IDLE_MS } from '../../../../editor/typingDraft'
import {
  closeMaster,
  getMasterEdit,
  holdSameOff,
  openMaster,
} from '../state/edit'
import { masterGrid } from './gridValues'
import { MasterPanel } from './MasterPanel'

/** Renders of the kit's NumberField, by its label. */
const renders = vi.hoisted(() => new Map<string, number>())
vi.mock('../../../kit', async (importOriginal) => {
  const kit = await importOriginal<typeof import('../../../kit')>()
  function NumberField(props: ComponentProps<typeof kit.NumberField>) {
    const label = typeof props.label === 'string' ? props.label : ''
    renders.set(label, (renders.get(label) ?? 0) + 1)
    return <kit.NumberField {...props} />
  }
  return { ...kit, NumberField }
})

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)
const book = () => getBookStoreSnapshot().book
const name = () => book().parents?.find((p) => p.id === 'parent-2')?.name
const values = () => masterGrid(book(), 'parent-1')?.panel.values

function seed(...ops: BookOp[]) {
  resetBookStore({
    book: run(
      makeBook({
        settings: { trim: { widthMm: 280, heightMm: 210 } },
        spreads: [makeSpread({ id: 's0' }), makeSpread({ id: 's1' })],
      }),
      { type: 'addParent', id: 'parent-1', letter: true },
      { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
      ...ops,
    ),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

beforeEach(() => {
  seed()
})

afterEach(() => {
  cleanup()
  closeMaster()
  holdSameOff('parent-1', false)
  resetBookStore()
})

const field = (label: string) =>
  screen.getByRole<HTMLInputElement>('textbox', { name: label })
const group = (label: string) => field(label).closest('.pk-insp-grid > div')
const sameSwitch = () =>
  screen.getByRole('switch', { name: 'Same on all sides' })

describe('MasterPanel', () => {
  it('draws nothing for a master the book does not have', () => {
    const { container } = render(
      <MasterPanel parentId="parent-9" picked={false} />,
    )
    expect(container.innerHTML).toBe('')
  })

  it('the grid numbers, then the margins, counts whole and millimetres with their unit', () => {
    seed({
      type: 'setSpreadGrid',
      spreadId: 'parent-1',
      patch: { columns: 3, rows: 2, columnGutterMm: 4.5, rowGutterMm: 2.5 },
    })
    render(<MasterPanel parentId="parent-1" picked={false} />)
    const labels = [...document.querySelectorAll('.pk-insp-grid label')].map(
      (l) => l.textContent,
    )
    expect(labels).toEqual([
      'Columns',
      'Rows',
      'Gutter',
      'Row gap',
      'Top',
      'Bottom',
      'Inside',
      'Outside',
    ])
    expect(field('Columns').value).toBe('3')
    expect(field('Rows').value).toBe('2')
    expect(field('Gutter').value).toBe('4.5')
    expect(field('Row gap').value).toBe('2.5')
    expect(group('Columns')?.textContent).not.toContain('mm')
    expect(group('Rows')?.textContent).not.toContain('mm')
    for (const label of [
      'Gutter',
      'Row gap',
      'Top',
      'Bottom',
      'Inside',
      'Outside',
    ]) {
      expect(group(label)?.textContent).toContain('mm')
    }
  })

  it('a typed gutter stores on the master', () => {
    render(<MasterPanel parentId="parent-1" picked={false} />)
    fireEvent.change(field('Gutter'), { target: { value: '7.5' } })
    fireEvent.blur(field('Gutter'))
    expect(values()?.gutter).toBe(7.5)
  })

  it('a typed number renders its own field again, not the other seven', () => {
    render(<MasterPanel parentId="parent-1" picked={false} />)
    renders.clear()
    fireEvent.change(field('Columns'), { target: { value: '5' } })
    fireEvent.blur(field('Columns'))
    expect(values()?.cols).toBe(5)
    expect(field('Columns').value).toBe('5')
    expect(renders.get('Columns')).toBeGreaterThan(0)
    for (const label of [
      'Rows',
      'Gutter',
      'Row gap',
      'Top',
      'Bottom',
      'Inside',
      'Outside',
    ])
      expect(renders.get(label) ?? 0).toBe(0)
  })

  it('a margin typed with Same on all sides on stores all four; off, only its own', () => {
    render(<MasterPanel parentId="parent-1" picked={false} />)
    expect(sameSwitch()).toHaveProperty('checked', true)
    fireEvent.change(field('Top'), { target: { value: '21' } })
    fireEvent.blur(field('Top'))
    expect(values()).toMatchObject({
      top: 21,
      bottom: 21,
      inside: 21,
      outside: 21,
    })
    fireEvent.click(sameSwitch())
    fireEvent.change(field('Bottom'), { target: { value: '9' } })
    fireEvent.blur(field('Bottom'))
    expect(values()).toMatchObject({
      top: 21,
      bottom: 9,
      inside: 21,
      outside: 21,
    })
  })

  it('Same on all sides starts off when held off this session', () => {
    holdSameOff('parent-1', true)
    render(<MasterPanel parentId="parent-1" picked={false} />)
    expect(sameSwitch()).toHaveProperty('checked', false)
  })

  it('switched off it stays off when the panel comes back; on with equal margins stores nothing', () => {
    const { unmount } = render(
      <MasterPanel parentId="parent-1" picked={false} />,
    )
    fireEvent.click(sameSwitch())
    unmount()
    render(<MasterPanel parentId="parent-1" picked={false} />)
    expect(sameSwitch()).toHaveProperty('checked', false)
    const before = book()
    fireEvent.click(sameSwitch())
    expect(sameSwitch()).toHaveProperty('checked', true)
    expect(book()).toBe(before)
  })

  it('a name not picked takes no focus', () => {
    render(<MasterPanel parentId="parent-2" picked={false} />)
    expect(document.activeElement).not.toBe(field('Name'))
  })

  it('a name picked takes the focus with all its text selected', () => {
    render(<MasterPanel parentId="parent-2" picked />)
    const input = field('Name')
    expect(document.activeElement).toBe(input)
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 7])
  })

  it('leaving with the same name keeps it picked: no rename', () => {
    openMaster('parent-2', { picked: true })
    render(<MasterPanel parentId="parent-2" picked />)
    fireEvent.change(field('Name'), { target: { value: ' Chapter ' } })
    fireEvent.blur(field('Name'))
    expect(getMasterEdit()?.picked).toBe(true)
    expect(field('Name').value).toBe('Chapter')
  })

  it('Esc in the focused field puts the old name back and stores nothing', () => {
    render(<MasterPanel parentId="parent-2" picked />)
    const input = field('Name')
    fireEvent.change(input, { target: { value: 'Other' } })
    const kept = fireEvent.keyDown(input, { key: 'Escape' })
    expect(kept).toBe(false)
    expect(name()).toBe('Chapter')
    expect(input.value).toBe('Chapter')
    expect(document.activeElement).not.toBe(input)
  })

  it('a name typed reaches the book a moment after the last key, its letters stay, one step; Esc takes it back', async () => {
    render(<MasterPanel parentId="parent-2" picked={false} />)
    const input = field('Name')
    const wait = () =>
      act(() => new Promise((r) => setTimeout(r, TYPING_IDLE_MS + 20)))
    fireEvent.change(input, { target: { value: 'Open ' } })
    expect(name()).toBe('Chapter')
    await wait()
    expect(name()).toBe('Open')
    expect(input.value).toBe('Open ')
    fireEvent.change(input, { target: { value: 'Openers' } })
    fireEvent.blur(input)
    expect(name()).toBe('Openers')
    act(() => {
      undoBook()
    })
    expect(name()).toBe('Chapter')
    expect(getHistorySnapshot().canUndo).toBe(false)

    fireEvent.change(input, { target: { value: 'Gone' } })
    await wait()
    expect(name()).toBe('Gone')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(name()).toBe('Chapter')
    expect(input.value).toBe('Chapter')
    expect(getHistorySnapshot().redoLabel).toBeNull()
  })

  it('other keys type on', () => {
    render(<MasterPanel parentId="parent-2" picked={false} />)
    const input = field('Name')
    fireEvent.change(input, { target: { value: 'Other' } })
    expect(fireEvent.keyDown(input, { key: 'a' })).toBe(true)
    expect(input.value).toBe('Other')
  })

  it('a name changed elsewhere shows at once', () => {
    render(<MasterPanel parentId="parent-2" picked={false} />)
    act(() => {
      dispatchBookOp({
        type: 'renameParent',
        parentId: 'parent-2',
        name: 'Openers',
      })
    })
    expect(field('Name').value).toBe('Openers')
  })
})
