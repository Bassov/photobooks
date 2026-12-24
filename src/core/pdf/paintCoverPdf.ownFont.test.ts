import { PDFArray, PDFDict, PDFDocument, PDFName } from '@cantoo/pdf-lib'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { defaultCover, defaultCoverStyle } from '../cover'
import { finishRows } from '../print/finishCheck'
import { genericPrintProfile } from '../print/genericProfile'
import type { Book, CoverStyle } from '../schema'
import { makeBook, makeSpread } from '../testing/fixtures'
import { paintCoverPdf } from './paintCoverPdf'
import { pdfChunks } from './pdfChunks.test-helpers'
import type { BookFileRead, BookFileSource } from './pdfFonts'
import { bookFontFiles, pageContent, pageLines } from './pdfText.test-helpers'

/** P38b (rd-prod-w5 §4): a person's own title font, beside the book, in the cover PDF. */

const LATO_FILE = 'Lato-Regular.ttf'
const LATO = new Uint8Array(
  readFileSync(resolve(process.cwd(), 'uikit/public/fonts/sample', LATO_FILE)),
)
const OWN = { name: 'Lato', file: LATO_FILE }

function book(style: Partial<CoverStyle> = {}): Book {
  return makeBook({
    title: 'Lisbon',
    settings: { trim: { widthMm: 148, heightMm: 210 } },
    spreads: Array.from({ length: 11 }, (_, index) =>
      makeSpread({ id: `s${String(index)}`, frames: [] }),
    ),
    cover: {
      ...defaultCover('Lisbon'),
      front: { text: 'Lisbon, Wave & Tide' },
      spine: { text: 'Lisbon 2026' },
      back: { text: 'Printed in Riga' },
      style: { ...defaultCoverStyle(), ...style },
    },
  })
}

/** The store's reader as a double: what `books/<id>/<file>` gives, and the files asked for. */
function beside(read: BookFileRead | Error) {
  const asked: string[] = []
  const source: BookFileSource = (file) => {
    asked.push(file)
    return read instanceof Error ? Promise.reject(read) : Promise.resolve(read)
  }
  return { asked, source }
}

async function paint(painted: Book, readBookFile?: BookFileSource) {
  const sink = pdfChunks()
  const result = await paintCoverPdf({
    book: painted,
    profile: genericPrintProfile(),
    photos: () => Promise.resolve(undefined),
    fonts: bookFontFiles,
    marks: false,
    onChunk: sink.onChunk,
    ...(readBookFile === undefined ? {} : { readBookFile }),
  })
  const bytes = sink.bytes()
  const doc = await PDFDocument.load(bytes)
  const [page] = doc.getPages()
  if (page === undefined) throw new Error('no page')
  return { result, bytes, doc, page }
}

/** Each page font: its resource name, `BaseFont` and font file key. */
function pageFonts(
  doc: PDFDocument,
  page: ReturnType<PDFDocument['getPages']>[number],
) {
  const fonts = page.node.Resources()?.lookup(PDFName.of('Font'), PDFDict)
  return (fonts?.entries() ?? []).map(([key, ref]) => {
    const type0 = doc.context.lookup(ref, PDFDict)
    const cid = type0
      .lookup(PDFName.of('DescendantFonts'), PDFArray)
      .lookup(0, PDFDict)
    const descriptor = cid.lookup(PDFName.of('FontDescriptor'), PDFDict)
    return {
      key: key.asString(),
      base: type0.lookup(PDFName.of('BaseFont'), PDFName).asString(),
      file: ['FontFile2', 'FontFile3'].find(
        (name) => descriptor.get(PDFName.of(name)) !== undefined,
      ),
    }
  })
}

/** How many runs the page sets in the font named `key` (`/F1 12 Tf`). */
function runsIn(content: string, key: string): number {
  return content.split(`${key} `).length - 1
}

describe('paintCoverPdf: the title in a person’s own font (P38b)', () => {
  it('embeds the file beside the book and sets the title and spine in it (M1)', async () => {
    const { asked, source } = beside({ kind: 'read', bytes: LATO })
    const { result, doc, page } = await paint(
      book({ titleFontFile: OWN }),
      source,
    )

    expect(asked).toEqual([LATO_FILE])
    expect(result).not.toHaveProperty('titleFont')
    const fonts = pageFonts(doc, page)
    // The back keeps Inter; no Lora is embedded: the title face is Lato's.
    expect(fonts.map(({ base }) => base.replace(/-\d+$/, ''))).toEqual([
      '/Inter-Regular',
      '/Lato-Regular',
    ])
    const lato = fonts.find(({ base }) => base.startsWith('/Lato-Regular'))
    expect(lato?.file).toBe('FontFile2')
    const content = pageContent(doc, page)
    expect(runsIn(content, lato?.key ?? '?')).toBe(2)
    expect(pageLines(doc, page)).toEqual(
      expect.arrayContaining(['Lisbon, Wave & Tide', 'Lisbon 2026']),
    )
    // Upright: no shear is set for the person's face.
    expect(content).not.toMatch(/-0\.25 1 /)
  })

  it('sets a designed title in the file too', async () => {
    const { source } = beside({ kind: 'read', bytes: LATO })
    const { result, doc, page } = await paint(
      book({ titleFontFile: OWN, design: 'type' }),
      source,
    )
    expect(result).not.toHaveProperty('titleFont')
    const fonts = pageFonts(doc, page)
    const bases = fonts.map(({ base }) => base)
    expect(bases.some((base) => base.startsWith('/Lato-Regular'))).toBe(true)
    expect(bases.some((base) => base.includes('Lora'))).toBe(false)
    expect(pageLines(doc, page).join(' ')).toContain('Lisbon')
    // The design's back italic leaves Lora's slot to the file: the back is set in Inter, the title's lines and the
    // spine in Lato.
    const content = pageContent(doc, page)
    const keyOf = (prefix: string) =>
      fonts.find(({ base }) => base.startsWith(prefix))?.key ?? '?'
    expect(runsIn(content, keyOf('/Inter'))).toBe(1)
    expect(runsIn(content, keyOf('/Lato-Regular'))).toBeGreaterThanOrEqual(2)
  })

  it('reads no Lora file beside a file of its own: the file takes Lora’s slot', async () => {
    const { source } = beside({ kind: 'read', bytes: LATO })
    const read: string[] = []
    await paintCoverPdf({
      book: book({ titleFontFile: OWN, design: 'band' }),
      profile: genericPrintProfile(),
      photos: () => Promise.resolve(undefined),
      fonts: (file) => {
        read.push(file)
        return bookFontFiles(file)
      },
      marks: false,
      onChunk: pdfChunks().onChunk,
      readBookFile: source,
    })
    expect(read.length).toBeGreaterThan(0)
    expect(read.filter((file) => file.startsWith('lora'))).toEqual([])
  })

  it('sets a designed back in Lora italic with no file of its own, as the screen’s book face', async () => {
    const { doc, page } = await paint(book({ design: 'band' }))
    const bases = pageFonts(doc, page).map(({ base }) =>
      base.replace(/^\/[A-Z]{6}\+/, '/'),
    )
    expect(bases.some((base) => base.includes('Inter'))).toBe(false)
    expect(bases.some((base) => base.includes('Lora'))).toBe(true)
    expect(pageLines(doc, page)).toContain('Printed in Riga')
  })

  it.each<[string, BookFileRead | Error | undefined, 'gone' | 'unread']>([
    ['the file is not there', { kind: 'gone' }, 'gone'],
    ['the read fails', { kind: 'unread' }, 'unread'],
    [
      'the bytes are no font',
      { kind: 'read', bytes: new TextEncoder().encode('not a font') },
      'unread',
    ],
    ['the reader throws', new DOMException('no', 'NotReadableError'), 'unread'],
    ['there is no reader', undefined, 'unread'],
  ])(
    'builds in the built-in face and says why when %s (M2)',
    async (_, read, lost) => {
      const source = read === undefined ? undefined : beside(read).source
      const { result, doc, page } = await paint(
        book({ titleFontFile: OWN }),
        source,
      )
      expect(result.titleFont).toEqual({ file: LATO_FILE, lost })
      const bases = pageFonts(doc, page).map(({ base }) => base)
      expect(bases.some((base) => base.includes('Lato'))).toBe(false)
      expect(bases.some((base) => base.includes('Lora'))).toBe(true)
      expect(pageLines(doc, page)).toEqual(
        expect.arrayContaining(['Lisbon, Wave & Tide']),
      )
      const [row] = finishRows({
        issues: [],
        colors: [],
        profile: { ...genericPrintProfile(), name: 'Generic' },
        pageCount: 20,
        titleFont: result.titleFont,
      }).filter(({ shows }) => shows === 'font')
      expect(row?.text).toBe(
        `The title font did not load: ${LATO_FILE} ${
          lost === 'gone' ? 'was not found' : 'could not be read'
        }`,
      )
    },
  )

  it('paints a book with no own font as before and reads no file (M3)', async () => {
    // The file's dates and the font subset tags: fixed, so bytes compare (F4 pins main's).
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-14T00:00:00Z'))
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    onTestFinished(() => {
      vi.useRealTimers()
      vi.restoreAllMocks()
    })
    const { asked, source } = beside({ kind: 'read', bytes: LATO })
    const withReader = await paint(book(), source)
    const without = await paint(book())
    expect(asked).toEqual([])
    expect(withReader.result).not.toHaveProperty('titleFont')
    expect(withReader.bytes).toEqual(without.bytes)
  })
})
