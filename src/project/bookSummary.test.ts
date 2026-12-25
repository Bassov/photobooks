import { describe, expect, it } from 'vitest'

import { makeBook, makeSpread } from '../core/testing/fixtures'
import { bookSummaryFromBook } from './bookSummary'

describe('bookSummaryFromBook', () => {
  it('copies id, title, spread count, and page trim', () => {
    const book = makeBook({
      id: 'b1',
      title: 'Fog',
      settings: { trim: { widthMm: 200, heightMm: 250 } },
      spreads: [makeSpread({ id: 's1' }), makeSpread({ id: 's2' })],
    })
    expect(bookSummaryFromBook(book)).toEqual({
      id: 'b1',
      title: 'Fog',
      spreadCount: 2,
      pageWidthMm: 200,
      pageHeightMm: 250,
      coverBackFill: '#3e3c3b',
      coverTitleFont: 'serif-italic',
      coverDesign: 'type',
      coverTitle: 'Fog',
    })
    expect(bookSummaryFromBook(book, { editedAtMs: 42 })).toEqual({
      id: 'b1',
      title: 'Fog',
      spreadCount: 2,
      pageWidthMm: 200,
      pageHeightMm: 250,
      coverBackFill: '#3e3c3b',
      coverTitleFont: 'serif-italic',
      coverDesign: 'type',
      coverTitle: 'Fog',
      editedAtMs: 42,
    })
  })

  it('carries the cover’s design and the front’s typed title', () => {
    const base = makeBook({ id: 'b3', title: 'Trip' })
    const book = {
      ...base,
      cover: {
        ...base.cover,
        front: { ...base.cover.front, text: 'Summer in the mountains' },
        style: { ...base.cover.style, design: 'cloth-photo' as const },
      },
    }
    expect(bookSummaryFromBook(book)).toMatchObject({
      title: 'Trip',
      coverDesign: 'cloth-photo',
      coverTitle: 'Summer in the mountains',
    })
    // no picked design reads R4: Type only with no front photo
    expect(bookSummaryFromBook(base).coverDesign).toBe('type')
  })

  it('uses empty title when the document omits title', () => {
    const book = makeBook({ id: 'b2' })
    expect(bookSummaryFromBook(book).title).toBe('')
  })
})
