import { PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import {
  hideParentItem,
  overrideParentFrame,
  resetParentItem,
  setParentPageNumbers,
} from '../index'
import { genericPrintProfile } from '../print/genericProfile'
import type { Book } from '../schema'
import { makeBook, makeSpread } from '../testing/fixtures'
import { paintBookPdf } from './paintPdf'
import { pdfChunks } from './pdfChunks.test-helpers'
import { bookFontFiles, pageContent, pageLines } from './pdfText.test-helpers'

const MM_TO_PT = 72 / 25.4

/** Five spreads on Master A with folios at `position`; page 7 is the right page of `s3`. */
function numbered(position: 'outer' | 'centre' | 'inner'): Book {
  const book = makeBook({
    settings: { trim: { widthMm: 148, heightMm: 210 }, safeMarginMm: 5 },
    parents: [{ id: 'pA', name: 'Master A', frames: [], guides: [] }],
    defaultParentId: 'pA',
    spreads: Array.from({ length: 5 }, (_, i) =>
      makeSpread({ id: `s${String(i)}`, frames: [] }),
    ),
  })
  return setParentPageNumbers(book, 'pA', position)
}

async function paint(book: Book) {
  const file = pdfChunks()
  await paintBookPdf({
    book,
    profile: genericPrintProfile(),
    photos: () => Promise.resolve(undefined),
    fonts: bookFontFiles,
    marks: false,
    onChunk: file.onChunk,
  })
  return PDFDocument.load(file.bytes())
}

type Matrix = [number, number, number, number, number, number]

/** `m` applied first, then `c` (PDF `cm` order). */
function times(m: Matrix, c: Matrix): Matrix {
  return [
    m[0] * c[0] + m[1] * c[2],
    m[0] * c[1] + m[1] * c[3],
    m[2] * c[0] + m[3] * c[2],
    m[2] * c[1] + m[3] * c[3],
    m[4] * c[0] + m[5] * c[2] + c[4],
    m[4] * c[1] + m[5] * c[3] + c[5],
  ]
}

interface SetLine {
  /** Glyph origin on the page, in pt. */
  x: number
  y: number
  font: string
  size: number
  glyphs: string
}

/** Every `TJ` the page sets: page-space origin, font, size and glyph codes. */
function setLines(content: string): SetLine[] {
  const stack: Matrix[] = []
  let ctm: Matrix = [1, 0, 0, 1, 0, 0]
  let tm: Matrix = [1, 0, 0, 1, 0, 0]
  let font = ''
  let size = 0
  const lines: SetLine[] = []
  const ops =
    /((?:-?[\d.]+\s+){6})(cm|Tm)\b|\/(\S+)\s+(-?[\d.]+)\s+Tf\b|\[([^\]]*)\]\s*TJ\b|(?:^|\s)([qQ])(?=\s|$)/g
  for (const [, nums, op, f, s, tj, qq] of content.matchAll(ops)) {
    if (op !== undefined && nums !== undefined) {
      const m = nums.trim().split(/\s+/).map(Number) as Matrix
      if (op === 'cm') ctm = times(m, ctm)
      else tm = m
    } else if (f !== undefined) {
      font = f
      size = Number(s)
    } else if (tj !== undefined) {
      const [x, y] = [times(tm, ctm)[4], times(tm, ctm)[5]]
      lines.push({ x, y, font, size, glyphs: tj })
    } else if (qq === 'q') {
      stack.push(ctm)
    } else if (qq === 'Q') {
      ctm = stack.pop() ?? ctm
    }
  }
  return lines
}

describe('a copied page number prints equal to its folio', () => {
  it.each(['outer', 'centre', 'inner'] as const)(
    '%s: same glyphs and font, origin within 0.1 mm',
    async (position) => {
      const book = numbered(position)
      const copied = overrideParentFrame(
        overrideParentFrame(book, 's3', 'pA-pn-r'),
        's3',
        'pA-pn-l',
      )
      const [before, after] = await Promise.all([paint(book), paint(copied)])
      for (const index of [5, 6]) {
        const was = setLines(pageContent(before, before.getPage(index)))
        const now = setLines(pageContent(after, after.getPage(index)))
        expect(pageLines(after, after.getPage(index))).toEqual(
          pageLines(before, before.getPage(index)),
        )
        expect(now).toHaveLength(1)
        expect(was).toHaveLength(1)
        const [a, b] = [was[0], now[0]]
        // The parser read a real origin (not the identity's 0, 0).
        expect(a?.x).toBeGreaterThan(40)
        expect(a?.y).toBeGreaterThan(10)
        expect(b?.glyphs).toBe(a?.glyphs)
        expect(b?.size).toBe(a?.size)
        expect(b?.font).toBe(a?.font)
        expect(Math.abs((b?.x ?? 0) - (a?.x ?? 0)) / MM_TO_PT).toBeLessThan(0.1)
        expect(Math.abs((b?.y ?? 0) - (a?.y ?? 0)) / MM_TO_PT).toBeLessThan(0.1)
      }
    },
  )
})

describe('C5 in the PDF', () => {
  it('a hidden page number is not printed; Reset prints it again', async () => {
    const book = numbered('outer')
    const hidden = hideParentItem(book, 's3', 'pA-pn-r')
    const reset = resetParentItem(hidden, 's3', 'pA-pn-r')
    const [doc, hid, back] = await Promise.all([
      paint(book),
      paint(hidden),
      paint(reset),
    ])
    expect(pageLines(doc, doc.getPage(6))).toEqual(['7'])
    expect(pageLines(hid, hid.getPage(6))).toEqual([])
    expect(pageLines(hid, hid.getPage(5))).toEqual(['6'])
    expect(pageLines(back, back.getPage(6))).toEqual(['7'])
  })
})
