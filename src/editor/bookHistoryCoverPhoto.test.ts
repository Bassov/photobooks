import { describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../core'
import { setCoverPhoto, setEndpaperPhoto } from '../core/cover'
import { makeBookWithAsset } from '../core/testing/fixtures'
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

function undo(doc: Doc): Doc {
  const move = undoStep(doc.history, snapshotOf(doc.book))
  if (move === null) {
    throw new Error('nothing to undo')
  }
  return { book: { ...doc.book, ...move.snapshot }, history: move.history }
}

function redo(doc: Doc): Doc {
  const move = redoStep(doc.history, snapshotOf(doc.book))
  if (move === null) {
    throw new Error('nothing to redo')
  }
  return { book: { ...doc.book, ...move.snapshot }, history: move.history }
}

function start(): Doc {
  const book = setEndpaperPhoto(
    setCoverPhoto(makeBookWithAsset('a1', { place: false }), 'a1'),
    'front',
    'a1',
  )
  return { book, history: EMPTY_HISTORY }
}

const at = (x: number) => ({ zoom: 1.2, center: { x, y: 0.5 } })

function drag(doc: Doc, gesture: string, xs: readonly number[]): Doc {
  return xs.reduce(
    (acc, x) => dispatch(acc, { type: 'setCoverCrop', crop: at(x), gesture }),
    doc,
  )
}

describe('cover photo history', () => {
  it('one crop gesture is one Crop photo step; undo and redo restore it', () => {
    const before = start()
    const dragged = drag(before, 'g1', [0.4, 0.3, 0.2])
    expect(dragged.history.past).toHaveLength(1)
    expect(undoLabel(dragged.history)).toBe('Crop photo')
    const undone = undo(dragged)
    expect(undone.book.cover).toEqual(before.book.cover)
    const redone = redo(undone)
    expect(redone.book.cover.front.crop).toEqual(at(0.2))
  })

  it('two gestures are two steps; an op with no gesture is its own step', () => {
    const doc = drag(drag(start(), 'g1', [0.4, 0.3]), 'g2', [0.2, 0.1])
    expect(doc.history.past).toHaveLength(2)
    const single = dispatch(
      dispatch(doc, { type: 'setCoverCrop', crop: at(0.6) }),
      { type: 'setCoverCrop', crop: at(0.7) },
    )
    expect(single.history.past).toHaveLength(4)
    expect(undo(undo(undo(single))).book.cover.front.crop).toEqual(at(0.3))
  })

  it('each quarter turn is a Rotate photo step, even inside one gesture', () => {
    let doc = start()
    for (let turns = 1; turns <= 4; turns += 1) {
      doc = dispatch(doc, {
        type: 'setCoverCrop',
        crop: { ...at(0.5), quarterTurns: turns },
        gesture: 'g1',
        turn: true,
      })
    }
    expect(doc.history.pastLabels).toEqual([
      'Rotate photo',
      'Rotate photo',
      'Rotate photo',
      'Rotate photo',
    ])
    expect(doc.book.cover.front.crop).toEqual(at(0.5))
    expect(undo(doc).book.cover.front.crop?.quarterTurns).toBe(3)
  })

  it('Remove photo is one step; undo brings the photo and its crop back', () => {
    const cropped = drag(start(), 'g1', [0.3])
    const removed = dispatch(cropped, { type: 'removeCoverPhoto' })
    expect(undoLabel(removed.history)).toBe('Remove photo')
    expect(removed.book.cover.front).not.toHaveProperty('assetId')
    expect(undo(removed).book.cover.front).toEqual(cropped.book.cover.front)
  })

  it('an endpaper crop gesture is one Crop photo step per side', () => {
    let doc = start()
    for (const x of [0.4, 0.3]) {
      doc = dispatch(doc, {
        type: 'setEndpaperCrop',
        side: 'front',
        crop: at(x),
        gesture: 'g1',
      })
    }
    expect(doc.history.past).toHaveLength(1)
    expect(undoLabel(doc.history)).toBe('Crop photo')
    expect(undo(doc).book.endpapers).toEqual(start().book.endpapers)
  })

  it('keys a crop by its gesture and side; a turn never coalesces', () => {
    const crop = at(0.5)
    expect(coalesceKey({ type: 'setCoverCrop', crop, gesture: 'g' })).toBe(
      'coverCrop:g',
    )
    expect(coalesceKey({ type: 'setCoverCrop', crop })).toBeUndefined()
    expect(
      coalesceKey({
        type: 'setEndpaperCrop',
        side: 'back',
        crop,
        gesture: 'g',
      }),
    ).toBe('endpaperCrop:back:g')
    expect(
      coalesceKey({ type: 'setEndpaperCrop', side: 'back', crop }),
    ).toBeUndefined()
    expect(
      coalesceKey({ type: 'setEndpaperCrop', side: 'back', crop, turn: true }),
    ).toBeUndefined()
    expect(
      opLabel({ type: 'setEndpaperCrop', side: 'front', crop, turn: true }),
    ).toBe('Rotate photo')
    expect(
      opLabel({ type: 'setCoverCrop', crop, gesture: 'g', turn: false }),
    ).toBe('Crop photo')
  })
})
