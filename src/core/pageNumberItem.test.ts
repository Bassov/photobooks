import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fc } from '@fast-check/vitest'
import { assertProperty } from '../testFixtures/assertProperty.test-helpers'
import { assert, describe, expect, it } from 'vitest'
import {
  applyBookOp,
  folioText,
  hideParentItem,
  overrideParentFrame,
  resetParentItem,
  resolveSpread,
  setPageNumbering,
  setParentPageNumbers,
  spreadFolios,
  type Book,
  type BookOp,
  type Frame,
  type ParentSpread,
} from './index'
import { makeBook, makeFrame, makeSpread } from './testing/fixtures'
import { resolveTextContent } from './text/resolveText'

const gates = JSON.parse(
  readFileSync(resolve(process.cwd(), 'quality/gates.json'), 'utf8'),
) as { pbt: { seed: number } }

const runs = { seed: gates.pbt.seed, numRuns: 300 }

const A5 = { trim: { widthMm: 148, heightMm: 210 }, safeMarginMm: 5 }

const logo = makeFrame({
  id: 'logo',
  rect: { x: 20, y: 20, width: 30, height: 10 },
})

/** `count` spreads `s0…` on Master A (outer folios, a logo, a guide). */
function numbered(count = 5): Book {
  const parent: ParentSpread = {
    id: 'pA',
    name: 'Master A',
    frames: [logo],
    guides: [{ id: 'g1', orientation: 'horizontal', offsetMm: 30 }],
  }
  const book = makeBook({
    settings: A5,
    parents: [parent],
    defaultParentId: 'pA',
    spreads: Array.from({ length: count }, (_, i) =>
      makeSpread({ id: `s${String(i)}`, frames: [] }),
    ),
  })
  return setParentPageNumbers(book, 'pA', 'outer')
}

function indexOf(book: Book, spreadId: string): number {
  return book.spreads.findIndex((s) => s.id === spreadId)
}

function folioIds(book: Book, spreadId: string): string[] {
  return spreadFolios(book, indexOf(book, spreadId)).map((f) => f.id)
}

function copies(
  book: Book,
  spreadId: string,
): (Frame & { overridesId: string })[] {
  return (
    book.spreads.find((s) => s.id === spreadId)?.parentOverrides?.frames ?? []
  )
}

/** Printed text of each copy on the spread, through `resolveSpread`. */
function copyTexts(book: Book, spreadId: string): string[] {
  const ids = new Set(copies(book, spreadId).map((c) => c.id))
  return (resolveSpread(book, spreadId)?.items ?? [])
    .filter((item) => ids.has(item.frameId))
    .map((item) => item.text?.text ?? '')
}

describe('C5: hide and reset a page number', () => {
  it('a hidden page number is not drawn; Reset brings it back', () => {
    const book = numbered()
    expect(folioIds(book, 's3')).toEqual(['pA-pn-l', 'pA-pn-r'])

    const hidden = applyBookOp(book, {
      type: 'hideParentItem',
      spreadId: 's3',
      parentItemId: 'pA-pn-r',
    })
    expect(hidden.spreads[3]?.parentOverrides).toEqual({
      hiddenIds: ['pA-pn-r'],
    })
    expect(folioIds(hidden, 's3')).toEqual(['pA-pn-l'])
    expect(resolveSpread(hidden, 's3')?.folios?.map((f) => f.text)).toEqual([
      '6',
    ])
    expect(folioText(hidden, 7)).toBeUndefined()
    // Other spreads keep theirs.
    expect(folioIds(hidden, 's2')).toEqual(['pA-pn-l', 'pA-pn-r'])

    const reset = applyBookOp(hidden, {
      type: 'resetParentItem',
      spreadId: 's3',
      parentItemId: 'pA-pn-r',
    })
    expect(reset).toEqual(book)
    expect(folioText(reset, 7)).toBe('7')
  })

  it('hiding twice, an unknown id or another master’s item leaves the book', () => {
    const book = numbered()
    const hidden = hideParentItem(book, 's3', 'pA-pn-l')
    expect(hideParentItem(hidden, 's3', 'pA-pn-l')).toBe(hidden)
    expect(hideParentItem(book, 's3', 'pB-pn-l')).toBe(book)
    expect(hideParentItem(book, 's3', 'pA-pn-x')).toBe(book)
    expect(resetParentItem(book, 's3', 'pA-pn-l')).toBe(book)
  })

  it('a master without page numbers takes no page-number id', () => {
    const bare = setParentPageNumbers(numbered(), 'pA', null)
    expect(hideParentItem(bare, 's3', 'pA-pn-l')).toBe(bare)
    expect(overrideParentFrame(bare, 's3', 'pA-pn-l')).toBe(bare)
  })
})

describe('overrideParentFrame on a page number', () => {
  it('makes a live {page} caption at the folio’s box and align, and the folio goes', () => {
    const book = numbered()
    const [left, right] = spreadFolios(book, 3)
    assert(left && right)
    const copied = overrideParentFrame(book, 's3', 'pA-pn-r')
    expect(copies(copied, 's3')).toEqual([
      {
        id: 'copy-1',
        overridesId: 'pA-pn-r',
        rect: right.rectMm,
        z: 0,
        kind: 'text',
        content: { type: 'template', template: '{page}' },
        styleId: 'caption',
        align: 'right',
      },
    ])
    expect(folioIds(copied, 's3')).toEqual(['pA-pn-l'])
    expect(copyTexts(copied, 's3')).toEqual(['7'])

    const both = overrideParentFrame(copied, 's3', 'pA-pn-l', 'mine')
    expect(copies(both, 's3').map((c) => [c.id, c.align, c.rect.x])).toEqual([
      ['copy-1', 'right', right.rectMm.x],
      ['mine', 'left', left.rectMm.x],
    ])
    expect(spreadFolios(both, 3)).toEqual([])
    expect(copyTexts(both, 's3')).toEqual(['7', '6'])
  })

  it('on page 1 and the single last page the copy sits where the folio prints', () => {
    const book = numbered()
    const first = overrideParentFrame(book, 's0', 'pA-pn-r')
    expect(copies(first, 's0')[0]?.rect).toEqual(
      spreadFolios(book, 0)[0]?.rectMm,
    )
    expect(copyTexts(first, 's0')).toEqual(['1'])
    const last = overrideParentFrame(book, 's4', 'pA-pn-l')
    expect(copies(last, 's4')[0]?.rect).toEqual(
      spreadFolios(book, 4)[0]?.rectMm,
    )
    expect(copyTexts(last, 's4')).toEqual(['8'])
  })

  it('an item on no page of the spread, a hidden or a copied one leaves the book', () => {
    const book = numbered()
    expect(overrideParentFrame(book, 's0', 'pA-pn-l')).toBe(book)
    expect(overrideParentFrame(book, 's4', 'pA-pn-r')).toBe(book)
    const hidden = hideParentItem(book, 's3', 'pA-pn-r')
    expect(overrideParentFrame(hidden, 's3', 'pA-pn-r')).toBe(hidden)
    const copied = overrideParentFrame(book, 's3', 'pA-pn-r')
    expect(overrideParentFrame(copied, 's3', 'pA-pn-r')).toBe(copied)
    expect(overrideParentFrame(book, 'nope', 'pA-pn-r')).toBe(book)
  })

  it('a one-spread book copies only the right item, in single-page mm', () => {
    const book = numbered(1)
    expect(overrideParentFrame(book, 's0', 'pA-pn-l')).toBe(book)
    const copied = overrideParentFrame(book, 's0', 'pA-pn-r')
    expect(copies(copied, 's0')[0]?.rect).toEqual(
      spreadFolios(book, 0)[0]?.rectMm,
    )
    expect(copyTexts(copied, 's0')).toEqual(['1'])
  })

  it('an item starting at the page edge is on the right page; a spread without a master copies none', () => {
    const book = numbered()
    const rect = { x: 148, y: 190, width: 20, height: 4.34 }
    const edge: Book = {
      ...book,
      parents: [
        {
          id: 'pA',
          name: 'Master A',
          frames: [],
          guides: [],
          pageNumbers: [{ id: 'pA-pn-r', rect }],
        },
      ],
    }
    expect(
      copies(overrideParentFrame(edge, 's0', 'pA-pn-r'), 's0')[0]?.rect,
    ).toEqual({
      ...rect,
      x: 0,
    })
    const loose: Book = {
      ...book,
      spreads: book.spreads.map((s) => ({ ...s, parentId: null })),
    }
    expect(overrideParentFrame(loose, 's2', 'pA-pn-r')).toBe(loose)
    expect(hideParentItem(loose, 's2', 'pA-pn-r')).toBe(loose)
  })

  it('hide drops the copy, reset brings the folio back', () => {
    const copied = overrideParentFrame(numbered(), 's3', 'pA-pn-r')
    const hidden = hideParentItem(copied, 's3', 'pA-pn-r')
    expect(copies(hidden, 's3')).toEqual([])
    expect(folioIds(hidden, 's3')).toEqual(['pA-pn-l'])
    expect(resetParentItem(copied, 's3', 'pA-pn-r')).toEqual(numbered())
  })
})

describe('C6: a copied page number follows its page', () => {
  it('reads 7 on page 7 and what the folio would print after a spread is added before it', () => {
    const copied = applyBookOp(numbered(), {
      type: 'overrideParentFrame',
      spreadId: 's3',
      parentFrameId: 'pA-pn-r',
    })
    const both = applyBookOp(copied, {
      type: 'overrideParentFrame',
      spreadId: 's3',
      parentFrameId: 'pA-pn-l',
    })
    expect(copyTexts(both, 's3')).toEqual(['7', '6'])

    const inserted = applyBookOp(both, {
      type: 'addSpread',
      index: 1,
      id: 'new',
    })
    // A spread is two pages: the left copy reads 8 (page 6 → 8), the right 9.
    expect(copyTexts(inserted, 's3')).toEqual(['9', '8'])
    expect(copyTexts(inserted, 's3')).toEqual(
      [9, 8].map((page) => folioText(numbered(6), page)),
    )
  })

  it('reads the book’s format and start; a roman zero and a spread not in the book read empty', () => {
    const copied = overrideParentFrame(numbered(), 's3', 'pA-pn-r')
    const roman = setPageNumbering(copied, { format: 'upper-roman' })
    expect(copyTexts(roman, 's3')).toEqual(['VII'])
    const later = setPageNumbering(copied, { start: 11, format: 'lower-roman' })
    expect(copyTexts(later, 's3')).toEqual(['xvii'])
    // skipFirst is the folio's: the tag on page 1 still reads 1.
    const first = setPageNumbering(
      overrideParentFrame(numbered(), 's0', 'pA-pn-r'),
      {
        skipFirst: true,
      },
    )
    expect(copyTexts(first, 's0')).toEqual(['1'])

    const frame = copies(copied, 's3')[0]
    assert(frame)
    const zero: Book = {
      ...copied,
      pageNumbering: { start: 0, skipFirst: false, format: 'upper-roman' },
    }
    const onFirst = overrideParentFrame(zero, 's0', 'pA-pn-r')
    expect(copyTexts(onFirst, 's0')).toEqual([''])
    expect(
      resolveTextContent(copied, makeSpread({ id: 'away' }), frame).text,
    ).toBe('')
  })

  it('reads the page under the frame’s middle', () => {
    const book = numbered()
    const spread = book.spreads[2]
    assert(spread)
    const at = (x: number, width: number) =>
      resolveTextContent(
        book,
        spread,
        makeFrame({
          kind: 'text',
          rect: { x, y: 10, width, height: 5 },
          content: { type: 'template', template: 'p. {page} of {spread}' },
        }),
      ).text
    expect(at(100, 96)).toBe('p. 5 of 4–5')
    expect(at(100, 95.98)).toBe('p. 4 of 4–5')
    expect(at(0, 10)).toBe('p. 4 of 4–5')
  })
})

describe('books without hidden or copied page numbers', () => {
  const ids = ['logo', 'g1', 'nope', 'copy-1']
  const opArb: fc.Arbitrary<BookOp> = fc.oneof(
    fc.record({
      type: fc.constant('hideParentItem' as const),
      spreadId: fc.constantFrom('s0', 's2', 's4'),
      parentItemId: fc.constantFrom(...ids),
    }),
    fc.record({
      type: fc.constant('resetParentItem' as const),
      spreadId: fc.constantFrom('s0', 's2', 's4'),
      parentItemId: fc.constantFrom(...ids),
    }),
    fc.record({
      type: fc.constant('overrideParentFrame' as const),
      spreadId: fc.constantFrom('s0', 's2', 's4'),
      parentFrameId: fc.constantFrom(...ids),
    }),
    fc.record({
      type: fc.constant('addSpread' as const),
      index: fc.integer({ min: 0, max: 6 }),
    }),
  )

  it('come out byte-identical: ops and folios ignore the page-number items', () => {
    return assertProperty(
      fc.property(fc.array(opArb, { maxLength: 8 }), (ops) => {
        const run = (start: Book) => ops.reduce(applyBookOp, start)
        const withFolios = run(numbered())
        const without = run(setParentPageNumbers(numbered(), 'pA', null))
        // The same spreads as a book whose master shows no page numbers.
        expect(JSON.stringify(withFolios.spreads)).toBe(
          JSON.stringify(without.spreads),
        )
        // Every page shows its folio as before (no hidden or copied id).
        withFolios.spreads.forEach((_, i) => {
          const texts = spreadFolios(withFolios, i).map((f) => f.text)
          const count = withFolios.spreads.length
          const pages =
            i === 0 ? [1] : i === count - 1 ? [2 * i] : [2 * i, 2 * i + 1]
          expect(texts).toEqual(pages.map(String))
        })
      }),
      runs,
    )
  })
})
