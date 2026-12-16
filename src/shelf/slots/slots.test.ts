import { describe, expect, it } from 'vitest'
import { shelfDataOf } from '../model/bookOf'
import { sampleShelf } from '../model/sampleShelf'
import { addressSlot } from './address'
import type { SlotContext } from './context'
import { headSlot } from './head'
import { readerSlot } from './reader'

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
  it('reader: no onOpen and no reading options until P48a', () => {
    expect(readerSlot(context())).toEqual({})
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

function need<T>(value: T | null): T {
  if (value === null) throw new Error('missing element')
  return value
}
