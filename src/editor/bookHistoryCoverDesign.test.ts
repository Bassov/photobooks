import { describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../core'
import { makeBook } from '../core/testing/fixtures'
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

describe('setCoverStyle { design } (P35a)', () => {
  it('stores the design and colour as one undo step', () => {
    const start: Doc = { book: makeBook(), history: EMPTY_HISTORY }
    const picked = dispatch(start, {
      type: 'setCoverStyle',
      patch: { design: 'cloth-photo', backFill: '#1f5a73' },
    })
    expect(picked.book.cover.style).toEqual({
      ...start.book.cover.style,
      design: 'cloth-photo',
      backFill: '#1f5a73',
    })
    expect(undoLabel(picked.history)).toBe('Cover style')

    const move = undoStep(picked.history, snapshotOf(picked.book))
    expect(move).not.toBeNull()
    const undone = { ...picked.book, ...move?.snapshot }
    expect(undone.cover).toEqual(start.book.cover)
    expect('design' in undone.cover.style).toBe(false)
    expect(
      undoStep(move?.history ?? EMPTY_HISTORY, snapshotOf(undone)),
    ).toBeNull()
  })

  it('records nothing when the design is already that one', () => {
    const book = applyBookOp(makeBook(), {
      type: 'setCoverStyle',
      patch: { design: 'type' },
    })
    const doc = dispatch(
      { book, history: EMPTY_HISTORY },
      { type: 'setCoverStyle', patch: { design: 'type' } },
    )
    expect(doc.book).toBe(book)
    expect(doc.history).toBe(EMPTY_HISTORY)
  })
})
