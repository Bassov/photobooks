import { describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import { bookSideOf } from './bookSide'

describe('bookSideOf', () => {
  it('says the title, the size, the pages and the shop', () => {
    const book = makeBook({
      title: 'Summer by the sea',
      spreads: [makeSpread({ id: 'a' }), makeSpread({ id: 'b' })],
    })
    const side = bookSideOf(book, { name: 'Lulu' })
    expect(side.lede).toBe('Summer by the sea')
    expect(side.facts).toEqual([
      expect.stringMatching(/^\d+(\.\d+)? × \d+(\.\d+)? cm$/),
      '2 pages',
      'Lulu print shop',
    ])
    expect(Object.keys(side)).toEqual(['lede', 'facts'])
  })

  it('reads an empty title as Untitled book', () => {
    expect(bookSideOf(makeBook({ title: '' }), { name: 'Lulu' }).lede).toBe(
      'Untitled book',
    )
  })
})
