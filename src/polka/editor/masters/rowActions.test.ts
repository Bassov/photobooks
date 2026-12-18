import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  applyBookOp,
  pageNumberPosition,
  type Book,
  type BookOp,
} from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { clearToasts, editorToasts } from '../state/toasts'
import {
  defaultMaster,
  deleteMaster,
  newMaster,
  photosOut,
  renameMaster,
} from './rowActions'

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)
const book = () => getBookStoreSnapshot().book
const names = () => book().parents?.map((p) => [p.letter, p.name])

function seed(...ops: BookOp[]): void {
  resetBookStore({
    book: run(
      makeBook({
        spreads: ['s1', 's2', 's3', 's4'].map((id) =>
          makeSpread({ id, frames: [] }),
        ),
      }),
      { type: 'addParent', id: 'parent-1', letter: true },
      { type: 'setDefaultParent', parentId: 'parent-1' },
      ...ops,
    ),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const toast = () => editorToasts.visible[0]

beforeEach(() => {
  seed()
})

afterEach(() => {
  clearToasts()
})

describe('rowActions', () => {
  it('makes an Untitled master that stores its letter, and says which', () => {
    expect(newMaster()).toBe('B')
    expect(names()).toEqual([
      ['A', 'Master A'],
      ['B', 'Untitled'],
    ])
    expect(newMaster()).toBe('C')
  })

  it('a new master starts with page numbers on at the book’s place, in the same step (M330)', () => {
    seed({
      type: 'setParentPageNumbers',
      parentId: 'parent-1',
      position: 'inner',
    })
    const before = book()
    newMaster()
    const made = book().parents?.at(-1)
    expect(made?.name).toBe('Untitled')
    expect(made && pageNumberPosition(made)).toBe('inner')
    expect(getHistorySnapshot().undoLabel).toBe('New master')
    undoBook()
    expect(book()).toStrictEqual(before)
    expect(getHistorySnapshot().canUndo).toBe(false)
  })

  it('with no numbers anywhere a new master’s go in the outer corners', () => {
    newMaster()
    const made = book().parents?.at(-1)
    expect(made && pageNumberPosition(made)).toBe('outer')
  })

  it('renames trimmed; an empty or unchanged name keeps the master’s', () => {
    seed({ type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true })
    const before = book()
    renameMaster('B', '   ')
    renameMaster('B', ' Chapter ')
    renameMaster('Z', 'Nobody')
    expect(book()).toBe(before)
    renameMaster('A', ' Untitled ')
    expect(book()).toBe(before)
    renameMaster('B', '  Openers ')
    expect(names()).toEqual([
      ['A', 'Master A'],
      ['B', 'Openers'],
    ])
  })

  it('moves the default only to another master', () => {
    seed({ type: 'addParent', id: 'parent-2', letter: true })
    expect(defaultMaster('A')).toBe(false)
    expect(defaultMaster('Q')).toBe(false)
    expect(book().defaultParentId).toBe('parent-1')
    expect(defaultMaster('B')).toBe(true)
    expect(book().defaultParentId).toBe('parent-2')
  })

  it('deletes a master: its spreads take the default, the toast says so with Undo', () => {
    seed(
      { type: 'addParent', id: 'parent-2', letter: true },
      { type: 'addParent', id: 'parent-3', letter: true },
      { type: 'setSpreadParent', spreadId: 's2', parentId: 'parent-2' },
      { type: 'setSpreadParent', spreadId: 's3', parentId: 'parent-2' },
    )
    deleteMaster('B')
    expect(names()).toEqual([
      ['A', 'Master A'],
      ['C', 'Master C'],
    ])
    expect(book().spreads.map((s) => s.parentId)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ])
    expect(toast()?.text).toBe(
      'Master B deleted. Its 2 spreads use master A now',
    )
    toast()?.action?.onAction?.()
    expect(book().parents?.map((p) => p.id)).toEqual([
      'parent-1',
      'parent-2',
      'parent-3',
    ])
    expect(book().spreads[1]?.parentId).toBe('parent-2')
  })

  it('says a master no spread took is deleted, and keeps the default', () => {
    seed({ type: 'addParent', id: 'parent-2', letter: true })
    deleteMaster('A')
    deleteMaster('Q')
    expect(book().parents).toHaveLength(2)
    expect(toast()).toBeUndefined()
    deleteMaster('B')
    expect(toast()?.text).toBe('Master B deleted')
  })

  it('names no master when the book has no default', () => {
    resetBookStore({
      book: run(
        makeBook({ spreads: [makeSpread({ id: 's1', frames: [] })] }),
        { type: 'addParent', id: 'parent-1', letter: true },
        { type: 'setSpreadParent', spreadId: 's1', parentId: 'parent-1' },
      ),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    deleteMaster('A')
    expect(toast()?.text).toBe('Master A deleted')
  })

  it('gives a master’s photo frames to its spreads, once', () => {
    seed()
    photosOut()
    const none = book()
    expect(none.parents?.[0]?.frames).toEqual([])
    resetBookStore({
      book: {
        ...none,
        parents: none.parents?.map((p) => ({
          ...p,
          frames: [makeFrame({ id: 'logo' })],
        })),
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    photosOut()
    expect(book().parents?.[0]?.frames).toEqual([])
    expect(book().spreads.every((s) => s.frames.length === 1)).toBe(true)
    const after = book()
    photosOut()
    expect(book()).toBe(after)
  })
})
