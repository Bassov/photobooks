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

  it('head: writes nothing until P47b', () => {
    const before = document.head.innerHTML
    const title = document.title
    headSlot(context())
    expect([document.head.innerHTML, document.title]).toEqual([before, title])
  })
})
