import { afterEach, describe, expect, it } from 'vitest'
import { makeBook } from '../../core/testing/fixtures'
import { clearLeaveCopy, readLeaveCopy, writeLeaveCopy } from './leaveCopy'

const KEY = 'photobooks:leave-copy:b1'

/** A store whose every call throws (blocked storage). */
const blocked = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('quota')
  },
  removeItem: () => {
    throw new Error('blocked')
  },
} as unknown as Storage

describe('leaveCopy', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('keeps a book until it is cleared', () => {
    const store = window.localStorage
    const book = makeBook({ id: 'b1', title: 'Lake' })
    expect(readLeaveCopy(store, 'b1')).toBeNull()
    expect(writeLeaveCopy(store, book)).toBe(true)
    expect(readLeaveCopy(store, 'b1')).toMatchObject({
      id: 'b1',
      title: 'Lake',
    })
    expect(readLeaveCopy(store, 'b2')).toBeNull()
    clearLeaveCopy(store, 'b1')
    expect(readLeaveCopy(store, 'b1')).toBeNull()
  })

  it('drops an unreadable or foreign copy', () => {
    const store = window.localStorage
    store.setItem(KEY, '{')
    expect(readLeaveCopy(store, 'b1')).toBeNull()
    expect(store.getItem(KEY)).toBeNull()
    writeLeaveCopy(store, makeBook({ id: 'b2' }))
    store.setItem(KEY, store.getItem('photobooks:leave-copy:b2') ?? '')
    expect(readLeaveCopy(store, 'b1')).toBeNull()
    expect(store.getItem(KEY)).toBeNull()
  })

  it('a blocked store keeps nothing and never throws', () => {
    const book = makeBook({ id: 'b1' })
    expect(writeLeaveCopy(blocked, book)).toBe(false)
    expect(readLeaveCopy(blocked, 'b1')).toBeNull()
    expect(() => {
      clearLeaveCopy(blocked, 'b1')
    }).not.toThrow()
  })
})
