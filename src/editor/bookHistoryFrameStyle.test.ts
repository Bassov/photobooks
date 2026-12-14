import { describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../core'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import {
  coalesceKey,
  EMPTY_HISTORY,
  opLabel,
  recordStep,
  redoStep,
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

describe('newFrameStyle { name } in history (S2)', () => {
  it('undo drops the named style, redo brings the name back', () => {
    const start: Doc = {
      book: makeBook({
        assets: { a: {} },
        gallery: ['a'],
        spreads: [makeSpread({ frames: [makeFrame({ assetId: 'a' })] })],
      }),
      history: EMPTY_HISTORY,
    }
    const made = dispatch(start, {
      type: 'newFrameStyle',
      spreadId: 'spread-1',
      frameId: 'frame-1',
      name: ' Warm ',
    })
    expect(made.book.frameStyles['style-1']).toEqual({ name: 'Warm' })
    expect(undoLabel(made.history)).toBe('New frame style')

    const back = undoStep(made.history, snapshotOf(made.book))
    const undone = { ...made.book, ...back?.snapshot }
    expect(undone.frameStyles).toEqual(start.book.frameStyles)
    expect(undone.spreads).toEqual(start.book.spreads)

    const again = redoStep(back?.history ?? EMPTY_HISTORY, snapshotOf(undone))
    const redone = { ...undone, ...again?.snapshot }
    expect(redone.frameStyles['style-1']).toEqual({ name: 'Warm' })
    expect(redone.spreads[0]?.frames[0]?.frameStyleId).toBe('style-1')
  })
})
