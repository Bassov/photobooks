import { describe, expect, it } from 'vitest'
import { resolveTextContent, type Frame } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import { fromPhotos } from './fromPhoto'

// Spec rd-prod-w3 §10 P27d: `From photo` names the spread's photo frames in reading order; the words a live text
// prints follow today's rules (an empty value drops with its separator, an empty anchor prints `—`).

const at = (id: string, x: number, y: number, more: Partial<Frame> = {}) =>
  makeFrame({ id, rect: { x, y, width: 40, height: 30 }, ...more })

function bookOf(frames: Frame[], spreads = 3, index = 1) {
  const all = Array.from({ length: spreads }, (_, i) =>
    makeSpread({ id: `s${String(i)}`, frames: i === index ? frames : [] }),
  )
  const book = makeBook({
    settings: { trim: { widthMm: 200, heightMm: 200 } },
    spreads: all,
  })
  const spread = book.spreads[index]
  if (spread === undefined) throw new Error('no spread')
  return { book, spread }
}

describe('fromPhotos', () => {
  it('reads the left page first, then top to bottom, then left to right', () => {
    const { book, spread } = bookOf([
      at('right', 250, 10),
      at('low', 10, 120),
      at('text', 0, 0, { kind: 'text' }),
      at('b', 90, 11),
      at('a', 10, 10),
    ])
    expect(fromPhotos(book, spread)).toEqual([
      { id: 'a', label: 'Photo on page 2' },
      { id: 'b', label: 'Photo 2 on page 2' },
      { id: 'low', label: 'Photo 3 on page 2' },
      { id: 'right', label: 'Photo on page 3' },
    ])
  })

  it('takes a row as 1 % of the page height: 2 mm apart is one row, 2.1 mm is not', () => {
    const one = bookOf([at('r', 90, 10), at('l', 10, 12)])
    expect(fromPhotos(one.book, one.spread).map((p) => p.id)).toEqual([
      'l',
      'r',
    ])
    const two = bookOf([at('r', 90, 10), at('l', 10, 12.1)])
    expect(fromPhotos(two.book, two.spread).map((p) => p.id)).toEqual([
      'r',
      'l',
    ])
  })

  it('puts a frame starting on the fold on the right page; empty frames count', () => {
    const { book, spread } = bookOf([at('fold', 200, 10), at('left', 199, 10)])
    expect(fromPhotos(book, spread)).toEqual([
      { id: 'left', label: 'Photo on page 2' },
      { id: 'fold', label: 'Photo on page 3' },
    ])
  })

  it('names a single first and last page by its own number', () => {
    const first = bookOf([at('p', 250, 10)], 3, 0)
    expect(fromPhotos(first.book, first.spread)).toEqual([
      { id: 'p', label: 'Photo on page 1' },
    ])
    const last = bookOf([at('p', 10, 10)], 3, 2)
    expect(fromPhotos(last.book, last.spread)).toEqual([
      { id: 'p', label: 'Photo on page 4' },
    ])
  })

  it('has no rows with no photo frame, or for a spread not in the book', () => {
    const { book, spread } = bookOf([at('t', 10, 10, { kind: 'text' })])
    expect(fromPhotos(book, spread)).toEqual([])
    const other = makeSpread({ id: 'gone', frames: [at('p', 10, 10)] })
    expect(fromPhotos(book, other)).toEqual([])
  })
})

describe('a live text’s words, as today', () => {
  const text = (anchor: Frame, template: string) => {
    const words = at('w', 10, 100, {
      kind: 'text',
      content: { type: 'template', template },
      anchorFrameId: anchor.id,
    })
    const book = makeBook({
      assets: { a: { meta: { caption: 'Sea' } } },
      spreads: [makeSpread({ id: 's', frames: [anchor, words] })],
    })
    const spread = book.spreads[0]
    if (spread === undefined) throw new Error('no spread')
    return resolveTextContent(book, spread, words).text
  }

  it('drops an empty value with its separator', () => {
    expect(text(at('p', 10, 10, { assetId: 'a' }), '{date} · {caption}')).toBe(
      'Sea',
    )
  })

  it('prints — for each photo part of an empty anchor', () => {
    expect(text(at('p', 10, 10), '{caption} · {camera}')).toBe('— · —')
  })
})
