import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import {
  getSpreadIdsSnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import { moveBy, pagesWords } from './planKeys'

const ids = () => [...getSpreadIdsSnapshot()]

describe('moveBy (Alt ↑ ↓)', () => {
  beforeEach(() => {
    resetBookStore({
      book: makeBook({
        spreads: ['a', 'b', 'c', 'd'].map((id) =>
          makeSpread({ id, frames: [] }),
        ),
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })
  afterEach(() => {
    resetBookStore()
  })

  it('Alt ↓ moves the spread one place later and says it with the pages as they were', () => {
    expect(moveBy(1, 1)).toBe('Pages 2–3 moved after 4–5')
    expect(ids()).toEqual(['a', 'c', 'b', 'd'])
  })

  it('Alt ↑ moves it one place earlier; a single page says Page', () => {
    expect(moveBy(3, -1)).toBe('Page 6 moved before 4–5')
    expect(ids()).toEqual(['a', 'b', 'd', 'c'])
    expect(moveBy(1, -1)).toBe('Pages 2–3 moved before 1')
    expect(ids()).toEqual(['b', 'a', 'd', 'c'])
  })

  it('one move is one Undo step', () => {
    moveBy(0, 1)
    undoBook()
    expect(ids()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('the first spread does not go up, the last does not go down, an unknown place does nothing', () => {
    expect(moveBy(0, -1)).toBeNull()
    expect(moveBy(3, 1)).toBeNull()
    expect(moveBy(7, -1)).toBeNull()
    // one past the last spread: its place above is a spread, but there is none to move
    expect(moveBy(4, -1)).toBeNull()
    expect(ids()).toEqual(['a', 'b', 'c', 'd'])
  })
})

describe('pagesWords', () => {
  it('Pages for a pair, Page for a single page', () => {
    expect(pagesWords('6–7')).toBe('Pages 6–7')
    expect(pagesWords('1')).toBe('Page 1')
  })
})
