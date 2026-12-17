import { describe, expect, it } from 'vitest'
import type { Book, ParentSpread } from '../../../../core'
import { makeBook } from '../../../../core/testing/fixtures'
import { chipsOf } from './chips'

const book: Book = makeBook({ spreads: [] })
const { widthMm, heightMm } = book.settings.trim
const rect = { x: 20, y: 100, width: 10, height: 6 }

const parent = (pageNumbers?: ParentSpread['pageNumbers']): ParentSpread => ({
  id: 'parent-1',
  name: 'Master A',
  frames: [],
  guides: [],
  ...(pageNumbers !== undefined && { pageNumbers }),
})

describe('chipsOf', () => {
  it('none without page numbers', () => {
    expect(chipsOf(book, parent())).toEqual([])
    expect(chipsOf(book, parent([]))).toEqual([])
  })

  it('a chip at the aligned edge and the box middle, in fractions of the pair', () => {
    const chips = chipsOf(
      book,
      parent([
        { id: 'l', rect, align: 'left' },
        { id: 'r', rect, align: 'right' },
        { id: 'c', rect, align: 'center' },
        { id: 'n', rect },
      ]),
    )
    const top = 103 / heightMm
    expect(chips).toEqual([
      { id: 'l', left: 20 / (widthMm * 2), top, align: 'left' },
      { id: 'r', left: 30 / (widthMm * 2), top, align: 'right' },
      { id: 'c', left: 25 / (widthMm * 2), top, align: 'center' },
      { id: 'n', left: 20 / (widthMm * 2), top, align: 'left' },
    ])
  })
})
