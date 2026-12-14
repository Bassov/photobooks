import { assert, describe, expect, it } from 'vitest'
import { resolveSpread } from '../geometry/resolveSpread'
import type { Book, Frame, Spread } from '../schema'
import { makeBook, makeFrame, makeSpread } from '../testing/fixtures'
import { resolveTextContent } from './resolveText'

const live = (template: string, anchorFrameId?: string): Frame =>
  makeFrame({
    id: 't1',
    z: 2,
    kind: 'text',
    content: { type: 'template', template },
    ...(anchorFrameId === undefined ? {} : { anchorFrameId }),
  })

/** `count` spreads `s0…`, each holding a photo `p` and `frame`. */
function bookOf(count: number, frame: Frame): Book {
  return makeBook({
    title: 'Trip',
    assets: { a: { meta: { caption: 'Beach' } } },
    spreads: Array.from({ length: count }, (_, i) =>
      makeSpread({
        id: `s${String(i)}`,
        frames: [makeFrame({ id: 'p', assetId: 'a' }), frame],
      }),
    ),
  })
}

function spreadAt(book: Book, index: number): Spread {
  const spread = book.spreads[index]
  assert(spread)
  return spread
}

function textOn(book: Book, index: number, frame: Frame): string {
  return resolveTextContent(book, spreadAt(book, index), frame).text
}

describe('resolveTextContent {spread}', () => {
  const frame = live('{spread}')
  const book = bookOf(6, frame)

  it('prints the pager pages of the first, a middle and the last spread', () => {
    expect(textOn(book, 0, frame)).toBe('1')
    expect(textOn(book, 3, frame)).toBe('6–7')
    expect(textOn(book, 5, frame)).toBe('10')
  })

  it('prints 1 on the single spread of a one-spread book', () => {
    expect(textOn(bookOf(1, frame), 0, frame)).toBe('1')
  })

  it('prints the same pages when anchored to a photo or to an empty frame', () => {
    const anchored = live('{caption} · {spread}', 'p')
    expect(textOn(bookOf(6, anchored), 3, anchored)).toBe('Beach · 6–7')
    const empty = bookOf(6, anchored)
    const bare: Spread = {
      ...spreadAt(empty, 3),
      frames: [makeFrame({ id: 'p' }), anchored],
    }
    expect(resolveTextContent(empty, bare, anchored).text).toBe('— · 6–7')
  })

  it('finds the spread by id, and prints nothing for a spread not in the book', () => {
    const copy = { ...spreadAt(book, 2) }
    expect(resolveTextContent(book, copy, frame).text).toBe('4–5')
    const stray = makeSpread({ id: 'elsewhere', frames: [frame] })
    expect(resolveTextContent(book, stray, frame).text).toBe('')
  })

  it('leaves text without {spread} as before', () => {
    const plain = live('{title} · {x}')
    expect(textOn(bookOf(6, plain), 3, plain)).toBe('Trip · {x}')
  })

  it('gives the screen (resolveSpread) the same text', () => {
    const item = resolveSpread(book, 's3')?.items.find(
      (candidate) => candidate.frameId === 't1',
    )
    expect(item?.text?.text).toBe(textOn(book, 3, frame))
  })
})
