import { describe, expect, it, vi } from 'vitest'
import { sampleSiteInput } from '../../site/sampleSite'
import type { Book } from '../kit'
import { shelfDataOf } from '../model/bookOf'
import { sampleShelf } from '../model/sampleShelf'
import { DID_NOT_OPEN } from '../reader/openBook'
import { addressSlot } from './address'
import type { SlotContext } from './context'
import { headSlot } from './head'
import { readerSlot } from './reader'

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

function bookContext(id: string): SlotContext {
  const input = sampleSiteInput(`?book=${id}`)
  if (input.kind !== 'book') throw new Error('not a book')
  return {
    doc: document,
    host: document.createElement('div'),
    input,
    data: shelfDataOf(input.site, [input.entry], ''),
  }
}

const fakeReading = () => ({
  open: vi.fn(),
  say: vi.fn(),
  close: vi.fn(),
  destroy: vi.fn(),
})

function context(): SlotContext {
  const input = sampleShelf(1, '')
  if (input.kind !== 'catalog') throw new Error('not a catalog')
  return {
    doc: document,
    host: document.createElement('div'),
    input,
    data: shelfDataOf(input.site, input.books, ''),
  }
}

describe('the stand-in slots (rd-prod-w8 §4)', () => {
  it('reader (P48a): the product’s faces in the reader, and an opening made from it', () => {
    const part = readerSlot(context())
    expect(typeof part.reading?.face).toBe('function')
    expect(typeof part.open).toBe('function')
  })

  it('reader: a book page opens with its own data, read from no file', async () => {
    Object.defineProperty(HTMLImageElement.prototype, 'decode', {
      configurable: true,
      value: () => Promise.resolve(),
    })
    const get = vi.spyOn(globalThis, 'fetch')
    const ctx = bookContext('lake')
    const reading = fakeReading()
    const book = need((ctx.data.books as Book[])[0])
    readerSlot(ctx).open?.(reading)?.(book, 0)
    await vi.waitFor(() => {
      expect(reading.open).toHaveBeenCalledWith(book, 0)
    })
    expect(get).not.toHaveBeenCalled()
    get.mockRestore()
    Reflect.deleteProperty(HTMLImageElement.prototype, 'decode')
  })

  it('reader: a book the catalog has no entry for does not open', async () => {
    const ctx = context()
    const books = ctx.data.books as Book[]
    // the shelf's books and the catalog's entries go by index: one past the catalog has none
    books.push({ ...need(books[0]), slug: 'elsewhere' })
    const reading = fakeReading()
    readerSlot(ctx).open?.(reading)?.(need(books[1]), 0)
    await vi.waitFor(() => {
      expect(reading.say).toHaveBeenCalledWith(DID_NOT_OPEN)
    })
    expect(reading.open).not.toHaveBeenCalled()
  })

  it('address: no start, no reading options, nothing attached until P48b', () => {
    expect(addressSlot(context())).toEqual({})
  })

  it('head: writes nothing until P47b', () => {
    const before = document.head.innerHTML
    const title = document.title
    headSlot(context())
    expect([document.head.innerHTML, document.title]).toEqual([before, title])
  })
})
