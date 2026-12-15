import { afterEach, describe, expect, it, vi } from 'vitest'
import { sampleSiteInput } from '../site/sampleSite'
import type { SitePageInput } from '../site/siteInput'
import type { ReadingOptions } from './kit'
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
// the kit's own reading, its options kept to ask what the shelf does at its `select`
const readings = vi.hoisted(() => [] as ReadingOptions[])
vi.mock('./kit', async (original) => {
  const kit = await original<typeof import('./kit')>()
  return {
    ...kit,
    mountReading: (host: HTMLElement, opts: ReadingOptions) => {
      readings.push(opts)
      return kit.mountReading(host, opts)
    },
  }
})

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
    expect(
      need(el.querySelector<HTMLElement>('.ps-credits-btn'), 'credits').hidden,
    ).toBe(true)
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
    slots.reader.mockReturnValueOnce({ open })
    slots.address.mockReturnValueOnce({ attach, reading: { onAt } })
    const el = host()
    const site = mountSite(el, sampleShelf(2, ''))
    const [reading] = need(open.mock.calls[0] as unknown[], 'open')
    expect(reading).toEqual(
      expect.objectContaining({
        open: expect.any(Function),
        close: expect.any(Function),
      }),
    )
    const [both] = need(attach.mock.calls[0] as unknown[], 'attach')
    expect(both).toEqual({
      shelf: expect.objectContaining({ select: expect.any(Function) }),
      reading,
    })
    expect(stop).not.toHaveBeenCalled()
    site.destroy()
    expect(stop).toHaveBeenCalledTimes(1)
    expect(el.querySelector('.ps-app')).toBeNull()
  })

  it("the reader's next book comes to hand on the shelf", () => {
    const attach = vi.fn(() => () => undefined)
    slots.address.mockReturnValueOnce({ attach })
    mountSite(host(), sampleShelf(3, ''))
    const [both] = need(attach.mock.calls[0] as unknown[], 'attach') as [
      { shelf: { sel: number } },
    ]
    need(readings.at(-1), 'reading').select(2)
    expect(both.shelf.sel).toBe(2)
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
