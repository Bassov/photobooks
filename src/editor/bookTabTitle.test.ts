import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { makeBook } from '../core/testing/fixtures'
import { resetBookStore } from './bookStore'
import { APP_TAB_TITLE, bookTabTitle, useBookTabTitle } from './bookTabTitle'

const open = (title: string) => {
  resetBookStore({
    book: makeBook({ title }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

afterEach(() => {
  cleanup()
  resetBookStore()
  document.title = ''
})

describe('bookTabTitle', () => {
  it('names the book, then Polka, with no middle dot', () => {
    expect(bookTabTitle('Alps & Sea')).toBe('Alps & Sea, Polka')
  })

  it('names an untitled book the way the top bar does', () => {
    expect(bookTabTitle('')).toBe('Untitled book, Polka')
    expect(bookTabTitle(undefined)).toBe('Untitled book, Polka')
  })
})

describe('useBookTabTitle', () => {
  it('follows the open book and restores Polka on unmount', () => {
    document.title = APP_TAB_TITLE
    open('Alps')
    const { unmount } = renderHook(() => {
      useBookTabTitle()
    })
    expect(document.title).toBe('Alps, Polka')

    act(() => {
      open('Sea')
    })
    expect(document.title).toBe('Sea, Polka')

    unmount()
    expect(document.title).toBe('Polka')
    open('Later')
    expect(document.title).toBe('Polka')
  })
})
