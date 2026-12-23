import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp, type BookOp } from '../../../../core'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import { masterGrid } from './gridValues'
import { typeGridNumber } from './typeGridNumber'

const book = () => getBookStoreSnapshot().book
const values = () => masterGrid(book(), 'parent-1')?.panel.values

beforeEach(() => {
  const ops: BookOp[] = [{ type: 'addParent', id: 'parent-1', letter: true }]
  resetBookStore({
    book: ops.reduce(
      applyBookOp,
      makeBook({
        settings: { trim: { widthMm: 280, heightMm: 210 } },
        spreads: [makeSpread({ id: 's0' })],
      }),
    ),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  resetBookStore()
})

describe('typeGridNumber', () => {
  it('stores the number on the master, one field', () => {
    const before = values()
    typeGridNumber('parent-1', 'cols', 5, false)
    expect(values()).toEqual({ ...before, cols: 5 })
  })

  it('a number out of range stores nothing', () => {
    const before = book()
    typeGridNumber('parent-1', 'cols', 0, false)
    expect(book()).toBe(before)
  })

  it('a master the book no longer has stores nothing', () => {
    const before = book()
    typeGridNumber('parent-9', 'cols', 5, false)
    expect(book()).toBe(before)
  })

  it('a margin sets all four with Same on all sides shown; held off, only its own', () => {
    typeGridNumber('parent-1', 'top', 21, false)
    expect(values()).toMatchObject({
      top: 21,
      bottom: 21,
      inside: 21,
      outside: 21,
    })
    typeGridNumber('parent-1', 'bottom', 9, true)
    expect(values()).toMatchObject({
      top: 21,
      bottom: 9,
      inside: 21,
      outside: 21,
    })
  })
})
