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

  it('head: writes nothing when it starts (the page wrote its head)', () => {
    const before = document.head.innerHTML
    const title = document.title
    headSlot(context())
    expect([document.head.innerHTML, document.title]).toEqual([before, title])
  })
})

describe('head: the tab while a book is open (rd-prod-w8 §6 P47b)', () => {
  /** The slot started, then the shelf mounted in the root: `.ps-app` with the label of the book in hand. */
  function site(title: string, siteTitle = 'Nora Vale') {
    const ctx = context()
    ctx.input.site.title = siteTitle
    headSlot(ctx)
    ctx.host.insertAdjacentHTML(
      'beforeend',
      `<div class="ps-app is-ready"><h2 class="ps-label-title">${title}</h2></div>`,
    )
    const app = () => need(ctx.host.querySelector('.ps-app'))
    const label = () => need(ctx.host.querySelector('.ps-label-title'))
    return { ctx, app, label }
  }
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

  it("reads the open book page's title, then the home's, and leaves the page's own title until then", async () => {
    document.title = 'Ruby · Nora Vale'
    const { app, label } = site('Ruby')

    label().textContent = 'Lisbon, four days'
    await settle()
    expect(document.title).toBe('Ruby · Nora Vale')

    app().classList.add('is-reading')
    await settle()
    expect(document.title).toBe('Lisbon, four days · Nora Vale')

    // from the last page into the next book: the label changes under the open reader
    label().textContent = 'The garden year'
    await settle()
    expect(document.title).toBe('The garden year · Nora Vale')

    app().classList.remove('is-reading')
    await settle()
    expect(document.title).toBe('Nora Vale')
  })

  it('names the site Polka when it has no title; a book that stays open changes nothing', async () => {
    const { app } = site('Ruby', '')
    app().classList.add('is-reading')
    await settle()
    expect(document.title).toBe('Ruby · Polka')

    document.title = 'kept'
    app().classList.add('is-seen')
    await settle()
    expect(document.title).toBe('kept')

    app().classList.remove('is-reading')
    await settle()
    expect(document.title).toBe('Polka')
  })

  it("takes the written page's shelf markup out of the root before the shelf mounts its own", () => {
    const ctx = context()
    ctx.host.innerHTML =
      '<div class="ps-app"><h1 class="ps-who-name">Nora Vale</h1></div><div class="ps-reader"></div>'

    headSlot(ctx)

    expect(ctx.host.querySelector('.ps-app')).toBeNull()
    expect(ctx.host.querySelector('.ps-reader')).not.toBeNull()
  })

  it('does nothing in a document without a window', () => {
    const ctx = context()
    const doc = document.implementation.createHTMLDocument('x')
    doc.title = 'x'
    headSlot({ ...ctx, doc })
    expect(doc.title).toBe('x')
  })
})
