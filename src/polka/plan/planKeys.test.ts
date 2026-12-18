import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import {
  getSpreadIdsSnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import { moveBy, pagesWords } from './planKeys'

const ids = () => [...getSpreadIdsSnapshot()]

function seed(names: readonly string[]): void {
  resetBookStore({
    book: makeBook({
      spreads: names.map((id) => makeSpread({ id, frames: [] })),
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

describe('moveBy (Alt ↑ ↓)', () => {
  beforeEach(() => {
    // page 1, pages 2–3, 4–5, 6–7, page 8
    seed(['a', 'b', 'c', 'd', 'e'])
  })
  afterEach(() => {
    resetBookStore()
  })

  it('Alt ↓ moves the spread one place later and says it with the pages as they were', () => {
    expect(moveBy(1, 1)).toBe('Pages 2–3 moved after 4–5')
    expect(ids()).toEqual(['a', 'c', 'b', 'd', 'e'])
  })

  it('Alt ↑ moves it one place earlier', () => {
    expect(moveBy(3, -1)).toBe('Pages 6–7 moved before 4–5')
    expect(ids()).toEqual(['a', 'b', 'd', 'c', 'e'])
  })

  it('one move is one Undo step', () => {
    moveBy(2, 1)
    undoBook()
    expect(ids()).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('the ends keep their places: page 1 and the last page do not move, no pair moves onto them', () => {
    expect(moveBy(0, 1)).toBeNull()
    expect(moveBy(4, -1)).toBeNull()
    expect(moveBy(1, -1)).toBeNull()
    expect(moveBy(3, 1)).toBeNull()
    expect(ids()).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('the first spread does not go up, the last does not go down, an unknown place does nothing', () => {
    expect(moveBy(0, -1)).toBeNull()
    expect(moveBy(4, 1)).toBeNull()
    expect(moveBy(7, -1)).toBeNull()
    // one past the last spread: its place above is a spread, but there is none to move
    expect(moveBy(5, -1)).toBeNull()
    expect(ids()).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('a place between the spreads is no spread: nothing moves', () => {
    expect(moveBy(1.5, 1)).toBeNull()
    expect(ids()).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('a book of one spread moves nothing', () => {
    seed(['a'])
    expect(moveBy(0, 1)).toBeNull()
    expect(moveBy(0, -1)).toBeNull()
    expect(ids()).toEqual(['a'])
  })

  it('a book of two single pages moves nothing', () => {
    seed(['a', 'b'])
    expect(moveBy(0, 1)).toBeNull()
    expect(moveBy(1, -1)).toBeNull()
    expect(ids()).toEqual(['a', 'b'])
  })
})

describe('pagesWords', () => {
  it('Pages for a pair, Page for a single page', () => {
    expect(pagesWords('6–7')).toBe('Pages 6–7')
    expect(pagesWords('1')).toBe('Page 1')
  })
})
