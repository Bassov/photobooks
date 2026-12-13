import { afterEach, describe, expect, it } from 'vitest'
import { makeBook } from '../core/testing/fixtures'
import { resetBookStore } from './bookStore'
import {
  APP_TAB_TITLE,
  bookTabTitle,
  installBookTabTitle,
} from './bookTabTitle'

const open = (title: string) => {
  resetBookStore({
    book: makeBook({ title }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

afterEach(() => {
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

describe('installBookTabTitle', () => {
  it('follows the open book and restores Polka on cleanup', () => {
    document.title = APP_TAB_TITLE
    open('Alps')
    const uninstall = installBookTabTitle()
    expect(document.title).toBe('Alps, Polka')

    open('Sea')
    expect(document.title).toBe('Sea, Polka')

    uninstall()
    expect(document.title).toBe('Polka')
    open('Later')
    expect(document.title).toBe('Polka')
  })
})
