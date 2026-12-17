import { afterEach, describe, expect, it, vi } from 'vitest'
import { sampleSiteInput } from '../site/sampleSite'
import type { SitePageInput } from '../site/siteInput'
import type { Reading, ReadingOptions, Shelf, ShelfOptions } from './kit'
import { sampleShelf } from './model/sampleShelf'
import { mountSite } from './mountSite'
import type { AddressPart } from './slots/address'
import type { SlotContext } from './slots/context'
import type { ReaderPart } from './slots/reader'

const slots = vi.hoisted(() => ({
  reader: vi.fn<(ctx: SlotContext) => ReaderPart>(() => ({})),
  address: vi.fn<(ctx: SlotContext) => AddressPart>(() => ({})),
  head: vi.fn<(ctx: SlotContext) => void>(),
}))
vi.mock('./slots/reader', () => ({ readerSlot: slots.reader }))
vi.mock('./slots/address', () => ({ addressSlot: slots.address }))
vi.mock('./slots/head', () => ({ headSlot: slots.head }))
// the kit's own reading and shelf, their options and the mounted objects kept
const mounted = vi.hoisted(() => ({
  readings: [] as { opts: ReadingOptions; reading: Reading }[],
  shelves: [] as { opts: ShelfOptions; shelf: Shelf }[],
}))
vi.mock('./kit', async (original) => {
  const kit = await original<typeof import('./kit')>()
  return {
    ...kit,
    mountReading: (host: HTMLElement, opts: ReadingOptions) => {
      const reading = kit.mountReading(host, opts)
      mounted.readings.push({ opts, reading })
      return reading
    },
    mountShelf: (host: HTMLElement, opts: ShelfOptions) => {
      const shelf = kit.mountShelf(host, opts)
      mounted.shelves.push({ opts, shelf })
      return shelf
    },
  }
})
const last = <T>(list: T[]) => need(list.at(-1), 'mount')

function host(): HTMLElement {
  const el = document.createElement('div')
  document.body.append(el)
  return el
}

function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

afterEach(() => {
  document.body.replaceChildren()
  vi.clearAllMocks()
})

describe('mountSite', () => {
  it('mounts the shelf of a catalog with no photo credits', () => {
    const el = host()
    const input = sampleShelf(3, 'https://app.example')
    const site = mountSite(el, input)
    expect(el.querySelectorAll('.ps-app')).toHaveLength(1)
    // absent, not merely hidden: no button, no sheet, no sample's sentence
    expect(el.querySelector('.ps-credits-btn')).toBeNull()
    expect(el.querySelector('.ps-sheet')).toBeNull()
    expect(el.querySelector('#ps-credits-h')).toBeNull()
    // (the sample shelf's owner is named Nora Vale too: the sheet's sentence is what must be gone)
    expect(el.textContent).not.toContain('is not a real person')
    expect(el.textContent).not.toContain('Photo credits')
    expect(el.querySelector('.ps-make')?.getAttribute('href')).toBe(
      'https://app.example',
    )
    site.destroy()
  })

  it('draws no Make your own without a public origin', () => {
    const el = host()
    mountSite(el, sampleSiteInput(''))
    expect(el.querySelector('.ps-make')).toBeNull()
    expect(el.querySelector('.ps-foot')?.textContent).toContain('Made with')
  })

  it('gives every slot the page, the root, the data and the shelf made of it', () => {
    const el = host()
    const input = sampleShelf(2, '')
    mountSite(el, input)
    for (const slot of [slots.head, slots.reader, slots.address]) {
      expect(slot).toHaveBeenCalledTimes(1)
      const [ctx] = need(slot.mock.calls[0], 'call')
      expect(ctx.doc).toBe(document)
      expect(ctx.host).toBe(el)
      expect(ctx.input).toBe(input)
      expect(ctx.data.books.map((b) => b.title)).toEqual([
        'Ruby',
        'The garden year',
      ])
    }
  })

  it("passes the slots' parts to the reading and the shelf, and stops them on destroy", () => {
    const onOpen = vi.fn()
    const open = vi.fn(() => onOpen)
    const onAt = vi.fn()
    const stop = vi.fn()
    const attach = vi.fn(() => stop)
    const start = { link: 'the-garden-year' }
    slots.reader.mockReturnValueOnce({ open })
    slots.address.mockReturnValueOnce({ attach, start, reading: { onAt } })
    const el = host()
    const site = mountSite(el, sampleShelf(2, ''))
    const { opts: readingOpts, reading } = last(mounted.readings)
    const { opts: shelfOpts, shelf } = last(mounted.shelves)
    expect(open).toHaveBeenCalledWith(reading)
    expect(readingOpts.onAt).toBe(onAt)
    expect(shelfOpts.onOpen).toBe(onOpen)
    expect(shelfOpts.start).toBe(start)
    expect(attach).toHaveBeenCalledWith({ shelf, reading })
    expect(stop).not.toHaveBeenCalled()
    const destroyReading = vi.spyOn(reading, 'destroy')
    site.destroy()
    expect(stop).toHaveBeenCalledTimes(1)
    expect(destroyReading).toHaveBeenCalledTimes(1)
    expect(el.querySelector('.ps-app')).toBeNull()
  })

  it('stand-ins: the shelf has no onOpen and no start; no credits; the reading names the owner', () => {
    mountSite(host(), sampleShelf(2, ''))
    const { opts } = last(mounted.shelves)
    expect('onOpen' in opts).toBe(false)
    expect('start' in opts).toBe(false)
    expect(opts.credits).toBe(false)
    expect(opts.creditOf(need(opts.books[0], 'book'))).toBe('')
    expect(last(mounted.readings).opts.author).toBe('Nora Vale')
  })

  it("the reader's next book comes to hand on the shelf at once", () => {
    mountSite(host(), sampleShelf(3, ''))
    const { shelf } = last(mounted.shelves)
    const select = vi.spyOn(shelf, 'select')
    last(mounted.readings).opts.select(2)
    expect(select).toHaveBeenCalledWith(2, { instant: true })
    expect(shelf.sel).toBe(2)
  })

  it("shows a book page's own entry on the shelf until the address reads it", () => {
    const el = host()
    const input: SitePageInput = sampleSiteInput('?book=crop')
    expect(input.kind).toBe('book')
    mountSite(el, input)
    const [ctx] = need(slots.reader.mock.calls[0], 'call')
    expect(ctx.data.books).toHaveLength(1)
  })
})
