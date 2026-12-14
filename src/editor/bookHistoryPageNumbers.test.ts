import { describe, expect, it } from 'vitest'
import {
  applyBookOp,
  pageNumberPosition,
  setParentPageNumbers,
  type Book,
  type BookOp,
} from '../core'
import { makeBook, makeSpread } from '../core/testing/fixtures'
import {
  coalesceKey,
  EMPTY_HISTORY,
  opLabel,
  recordStep,
  snapshotOf,
  undoLabel,
  undoStep,
  type History,
} from './bookHistory'

interface Doc {
  book: Book
  history: History
}

/** What `dispatchBookOp` does: apply, record the pre-op snapshot under the op's key and word. */
function dispatch(doc: Doc, op: BookOp): Doc {
  const next = applyBookOp(doc.book, op)
  if (next === doc.book) {
    return doc
  }
  return {
    book: next,
    history: recordStep(
      doc.history,
      snapshotOf(doc.book),
      coalesceKey(op),
      undefined,
      opLabel(op),
    ),
  }
}

function threeMasters(): Book {
  const master = (id: string) => ({ id, name: id, frames: [], guides: [] })
  let book = makeBook({
    settings: { trim: { widthMm: 148, heightMm: 210 }, safeMarginMm: 5 },
    parents: [master('pA'), master('pB'), master('pC')],
    defaultParentId: 'pA',
    spreads: [makeSpread({ id: 's0' })],
  })
  book = setParentPageNumbers(book, 'pA', 'outer')
  return setParentPageNumbers(book, 'pC', 'inner')
}

describe('setBookPageNumbers (P37a)', () => {
  it.each<[string, BookOp]>([
    ['a place', { type: 'setBookPageNumbers', position: 'centre' }],
    ['show off', { type: 'setBookPageNumbers', show: false }],
    [
      'show on at a place',
      { type: 'setBookPageNumbers', show: true, position: 'inner' },
    ],
  ])(
    '%s is one Page numbers step; one undo restores book and masters',
    (_, op) => {
      const start: Doc = { book: threeMasters(), history: EMPTY_HISTORY }
      const done = dispatch(start, op)
      expect(done.book).not.toBe(start.book)
      expect(undoLabel(done.history)).toBe('Page numbers')
      expect(done.history.past).toHaveLength(1)

      const move = undoStep(done.history, snapshotOf(done.book))
      const undone = { ...done.book, ...move?.snapshot }
      expect(undone.parents).toBe(start.book.parents)
      expect(undone.pageNumbering).toBeUndefined()
      expect(undone.parents?.map(pageNumberPosition)).toEqual([
        'outer',
        null,
        'inner',
      ])
      expect(
        undoStep(move?.history ?? EMPTY_HISTORY, snapshotOf(undone)),
      ).toBeNull()
    },
  )

  it('has no coalesce key: two edits are two steps', () => {
    const op: BookOp = { type: 'setBookPageNumbers', position: 'centre' }
    expect(coalesceKey(op)).toBeUndefined()
    const once = dispatch({ book: threeMasters(), history: EMPTY_HISTORY }, op)
    const twice = dispatch(once, { type: 'setBookPageNumbers', show: false })
    expect(twice.history.past).toHaveLength(2)
  })
})
