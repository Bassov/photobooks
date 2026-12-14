import { PDFDocument } from '@cantoo/pdf-lib'
import { assert, describe, expect, it } from 'vitest'
import { genericPrintProfile } from '../print/genericProfile'
import type { Book } from '../schema'
import { makeBook, makeFrame, makeSpread } from '../testing/fixtures'
import { resolveTextContent } from '../text/resolveText'
import { paintBookPdf } from './paintPdf'
import { pdfChunks } from './pdfChunks.test-helpers'
import { bookFontFiles, pageLines } from './pdfText.test-helpers'

const tag = makeFrame({
  id: 'tag',
  kind: 'text',
  styleId: 'caption',
  rect: { x: 20, y: 20, width: 60, height: 10 },
  content: { type: 'template', template: '{spread}' },
})

/** Three spreads (pages 1, 2–3, 4); the tag sits on the left page of `s1`. */
function tagBook(): Book {
  return makeBook({
    settings: { trim: { widthMm: 300, heightMm: 300 } },
    spreads: [
      makeSpread({ id: 's0', frames: [] }),
      makeSpread({ id: 's1', frames: [tag] }),
      makeSpread({ id: 's2', frames: [] }),
    ],
  })
}

describe('paintBookPdf {spread}', () => {
  it('prints the resolver text of the spread pages on its PDF page', async () => {
    const book = tagBook()
    const file = pdfChunks()
    await paintBookPdf({
      book,
      profile: genericPrintProfile(),
      photos: () => Promise.resolve(undefined),
      fonts: bookFontFiles,
      marks: false,
      onChunk: file.onChunk,
    })
    const doc = await PDFDocument.load(file.bytes())

    const spread = book.spreads[1]
    assert(spread)
    const resolved = resolveTextContent(book, spread, tag)
    expect(resolved.text).toBe('2–3')
    expect(pageLines(doc, doc.getPage(1))).toEqual([resolved.text])
  })
})
