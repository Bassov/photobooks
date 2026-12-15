import { describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import { bookSideOf, FACE_W } from './bookSide'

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
    expect(side.summary).toMatchObject({
      id: book.id,
      title: 'Summer by the sea',
    })
  })

  it('reads an empty title as Untitled book', () => {
    expect(bookSideOf(makeBook({ title: '' }), { name: 'Lulu' }).lede).toBe(
      'Untitled book',
    )
  })

  it('takes the face’s width at 160 tall for a 4 : 3 book', () => {
    expect(FACE_W).toBe(213)
  })
})
