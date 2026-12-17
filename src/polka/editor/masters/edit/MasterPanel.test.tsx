import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../../core'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import {
  closeMaster,
  getMasterEdit,
  holdSameOff,
  openMaster,
} from '../state/edit'
import { masterGrid } from './gridValues'
import { MasterPanel } from './MasterPanel'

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
