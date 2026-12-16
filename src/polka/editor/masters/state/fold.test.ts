import { afterEach, describe, expect, it } from 'vitest'
import { foldKey, readFolded, writeFolded } from './fold'

/** A storage whose every call throws (blocked or full). */
const blocked = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('full')
  },
  removeItem: () => {
    throw new Error('blocked')
  },
} as unknown as Storage

afterEach(() => {
  localStorage.clear()
})

describe('masters fold', () => {
  it('keys the fold by book', () => {
    expect(foldKey('book-7')).toBe('polka.mastersFolded.book-7')
  })

  it('reads open when nothing is kept', () => {
    expect(readFolded('book-1')).toBe(false)
  })

  it('keeps a fold per book and forgets it when opened', () => {
    writeFolded('book-1', true)
    expect(readFolded('book-1')).toBe(true)
    expect(readFolded('book-2')).toBe(false)
    expect(localStorage.getItem('polka.mastersFolded.book-1')).toBe('1')
    writeFolded('book-1', false)
    expect(readFolded('book-1')).toBe(false)
    expect(localStorage.getItem('polka.mastersFolded.book-1')).toBeNull()
  })

  it('reads open and keeps nothing when the storage throws', () => {
    expect(readFolded('book-1', blocked)).toBe(false)
    expect(() => {
      writeFolded('book-1', true, blocked)
    }).not.toThrow()
    expect(() => {
      writeFolded('book-1', false, blocked)
    }).not.toThrow()
  })
})
