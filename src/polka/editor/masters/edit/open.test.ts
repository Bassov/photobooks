import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../../core'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../editor/bookStore'
import { closeMaster, getMasterEdit } from '../state/edit'
import { editMaster } from './open'

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)

beforeEach(() => {
  resetBookStore({
    book: run(
      makeBook({ spreads: [makeSpread({ id: 's1', frames: [] })] }),
      { type: 'addParent', id: 'parent-1', letter: true },
      { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
    ),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  closeMaster()
})

describe('editMaster', () => {
  it('opens the master with this letter', () => {
    editMaster('B', { opener: '#x' })
    expect(getMasterEdit()).toEqual({
      parentId: 'parent-2',
      picked: false,
      opener: '#x',
    })
  })

  it('opens without options', () => {
    editMaster('A')
    expect(getMasterEdit()?.parentId).toBe('parent-1')
  })

  it('nothing for no letter or a letter the book does not have', () => {
    editMaster(null)
    expect(getMasterEdit()).toBeNull()
    editMaster('Q')
    expect(getMasterEdit()).toBeNull()
  })
})
