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
    expect(Object.keys(side)).toEqual(['lede', 'facts', 'trim'])
  })

  it('passes the book trim in mm (M292: the kit draws the book in its proportion)', () => {
    const book = makeBook({})
    const side = bookSideOf(
      {
        ...book,
        settings: { ...book.settings, trim: { widthMm: 148, heightMm: 210 } },
      },
      { name: 'Lulu' },
    )
    expect(side.trim).toEqual({ w: 148, h: 210 })
    expect(side.facts[0]).toBe('14.8 × 21 cm')
  })

  it('reads an empty title as Untitled book', () => {
    expect(bookSideOf(makeBook({ title: '' }), { name: 'Lulu' }).lede).toBe(
      'Untitled book',
    )
  })
})
