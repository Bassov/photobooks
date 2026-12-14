import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  type PDFPage,
  PDFRawStream,
  PDFRef,
} from '@cantoo/pdf-lib'
import fontkit, { type Font } from '@pdf-lib/fontkit'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadOwnPdfFont } from './pdfFonts'
import { pageContent, pageLines } from './pdfText.test-helpers'

/** Gate P38a (rd-prod-w5 §4): a person's own title font in the cover PDF. */

const LATO = 'uikit/public/fonts/sample/Lato-Regular.ttf'
/** OFL 1.1 (licence beside it): a static CFF `.otf`. */
const SOURCE_SANS = 'e2e/fixtures/fonts/SourceSans3-Regular.otf'
/** Kerned pairs (`Wa`, `Ti`, `Ta`) and a space, as a cover title has. */
const TITLE = 'Lisbon, Wave & Tide'
/** The rule's tolerance on the board: 0.5 mm. */
const BOX_MM = 0.5

function fileBytes(path: string): Uint8Array {
  return new Uint8Array(readFileSync(resolve(process.cwd(), path)))
}

function lookup(doc: PDFDocument, value: unknown): unknown {
  return value instanceof PDFRef ? doc.context.lookup(value) : value
}

function dict(doc: PDFDocument, parent: PDFDict, key: string): PDFDict {
  const value = lookup(doc, parent.get(PDFName.of(key)))
  if (value instanceof PDFArray) return dict1(doc, value)
  if (!(value instanceof PDFDict)) throw new Error(`no ${key}`)
  return value
}

function dict1(doc: PDFDocument, array: PDFArray): PDFDict {
  const value = lookup(doc, array.get(0))
  if (!(value instanceof PDFDict)) throw new Error('no dict')
  return value
}

function num(doc: PDFDocument, parent: PDFDict, key: string): number {
  const value = lookup(doc, parent.get(PDFName.of(key)))
  if (!(value instanceof PDFNumber)) throw new Error(`no ${key}`)
  return value.asNumber()
}

/** The CID font a PDF viewer reads: widths, vertical metrics, font file. */
interface EmbeddedFont {
  subtype: string
  fileKey: string
  file: Uint8Array
  widths: Map<number, number>
  ascent: number
  descent: number
}

function embeddedFont(doc: PDFDocument, page: PDFPage): EmbeddedFont {
  const fonts = dict(
    doc,
    page.node.Resources() ?? PDFDict.withContext(doc.context),
    'Font',
  )
  const [[, ref] = []] = fonts.entries()
  const type0 = lookup(doc, ref) as PDFDict
  const cid = dict(doc, type0, 'DescendantFonts')
  const descriptor = dict(doc, cid, 'FontDescriptor')
  const fileKey = ['FontFile2', 'FontFile3'].find(
    (key) => descriptor.get(PDFName.of(key)) !== undefined,
  )
  const stream = lookup(doc, descriptor.get(PDFName.of(fileKey ?? '')))
  if (fileKey === undefined || !(stream instanceof PDFRawStream))
    throw new Error('no font file')
  // `W`: [first [w1 w2 …]] runs, in thousandths of the size.
  const widths = new Map<number, number>()
  const w = lookup(doc, cid.get(PDFName.of('W'))) as PDFArray
  for (let i = 0; i < w.size(); i += 2) {
    const first = (lookup(doc, w.get(i)) as PDFNumber).asNumber()
    const run = lookup(doc, w.get(i + 1)) as PDFArray
    run.asArray().forEach((value, at) => {
      widths.set(first + at, (lookup(doc, value) as PDFNumber).asNumber())
    })
  }
  return {
    subtype: (
      lookup(doc, cid.get(PDFName.of('Subtype'))) as PDFName
    ).asString(),
    fileKey,
    file: decodePDFRawStream(stream).decode(),
    widths,
    ascent: num(doc, descriptor, 'Ascent'),
    descent: num(doc, descriptor, 'Descent'),
  }
}

/** The `TJ` array of the one set line: glyph ids and kerning shifts. */
function setLine(doc: PDFDocument, page: PDFPage) {
  const [, size = '0', array = ''] =
    /\/\S+ ([\d.]+) Tf[\s\S]*?\[([^\]]*)\] TJ/.exec(pageContent(doc, page)) ??
    []
  const parts = [...array.matchAll(/<([0-9a-fA-F]*)>|(-?[\d.]+)/g)]
  return {
    size: Number(size),
    cids: parts.flatMap(([, hex]) =>
      (hex?.match(/.{4}/g) ?? []).map((code) => parseInt(code, 16)),
    ),
    shifts: parts.flatMap(([, , n]) => (n === undefined ? [] : [Number(n)])),
  }
}

/**
 * A cover-sized page with `TITLE` set in the file's face at 12 mm (an A5
 * front's title size), its baseline's left end at (20, 40), saved and
 * opened again as a viewer opens it.
 */
async function coverWith(bytes: Uint8Array) {
  const lib = await import('@cantoo/pdf-lib')
  const doc = await PDFDocument.create()
  const page = doc.addPage([300, 216])
  const own = await loadOwnPdfFont(lib, doc, bytes)
  page.pushOperators(...own.show(page, TITLE, 12, 20, 40))
  await own.embed()
  const saved = await PDFDocument.load(await doc.save())
  const [opened] = saved.getPages()
  if (opened === undefined) throw new Error('no page')
  return { own, doc: saved, page: opened }
}

/** The title's box by the font file's own metrics (as the browser sets it). */
function expectedBox(font: Font, size: number) {
  const scale = size / font.unitsPerEm
  const advance = font
    .layout(TITLE)
    .positions.reduce((sum, p) => sum + p.xAdvance, 0)
  return {
    left: 20,
    right: 20 + advance * scale,
    top: 40 - font.ascent * scale,
    bottom: 40 - font.descent * scale,
  }
}

/** The title's box as a PDF viewer places it: `W` widths, `TJ` shifts. */
function pdfBox(embedded: EmbeddedFont, line: ReturnType<typeof setLine>) {
  const advance =
    line.cids.reduce((sum, cid) => sum + (embedded.widths.get(cid) ?? 0), 0) -
    line.shifts.reduce((sum, shift) => sum + shift, 0)
  return {
    left: 20,
    right: 20 + (advance * line.size) / 1000,
    top: 40 - (embedded.ascent * line.size) / 1000,
    bottom: 40 - (embedded.descent * line.size) / 1000,
  }
}

describe('gate G1: a static .ttf and .otf embedded as the screen sets them', () => {
  it.each([
    { file: LATO, family: 'Lato', subtype: '/CIDFontType2', key: 'FontFile2' },
    {
      file: SOURCE_SANS,
      family: 'Source Sans 3',
      subtype: '/CIDFontType0',
      key: 'FontFile3',
    },
  ])(
    '$family: the PDF opens with the font embedded, the title box within 0.5 mm',
    async ({ file, family, subtype, key }) => {
      const bytes = fileBytes(file)
      const { own, doc, page } = await coverWith(bytes)
      const font = fontkit.create(bytes)
      const embedded = embeddedFont(doc, page)
      const line = setLine(doc, page)
      const pdf = pdfBox(embedded, line)
      const screen = expectedBox(font, 12)

      expect(own.family).toBe(family)
      expect(embedded.subtype).toBe(subtype)
      expect(embedded.fileKey).toBe(key)
      expect(embedded.file.length).toBeGreaterThan(1000)
      expect(embedded.file.length).toBeLessThan(bytes.length / 4)
      expect(pageLines(doc, page)).toEqual([TITLE])
      // Kerned as the browser kerns: the pairs are in the TJ shifts.
      expect(line.shifts.length).toBeGreaterThan(0)
      expect(own.width(TITLE, 12)).toBeCloseTo(screen.right - 20, 9)
      expect(40 - own.ascent(12)).toBeCloseTo(screen.top, 9)
      expect(40 + own.descent(12)).toBeCloseTo(screen.bottom, 9)
      // Baseline at (20, 40) in the y-down mm space: the text flipped up.
      expect(pageContent(doc, page)).toContain('1 0 0 -1 20 40 Tm')
      for (const side of ['left', 'right', 'top', 'bottom'] as const) {
        expect(Math.abs(pdf[side] - screen[side])).toBeLessThanOrEqual(BOX_MM)
      }
      // Measured (2026-12-14): Δ 0.000 mm on every side, both files.
      for (const side of ['right', 'top', 'bottom'] as const) {
        expect(pdf[side]).toBeCloseTo(screen[side], 6)
      }
    },
  )

  it('writes the face at embed(), before the document is saved', async () => {
    const lib = await import('@cantoo/pdf-lib')
    const doc = await PDFDocument.create()
    const page = doc.addPage([300, 216])
    const own = await loadOwnPdfFont(lib, doc, fileBytes(LATO))
    page.pushOperators(...own.show(page, TITLE, 12, 20, 40))
    const before = doc.context.enumerateIndirectObjects().length

    await own.embed()

    expect(doc.context.enumerateIndirectObjects().length).toBeGreaterThan(
      before,
    )
  })

  it('Lato: every glyph outline and advance in the PDF is the file’s', async () => {
    const bytes = fileBytes(LATO)
    const { doc, page } = await coverWith(bytes)
    const font = fontkit.create(bytes)
    const embedded = embeddedFont(doc, page)
    const subset = fontkit.create(embedded.file)
    const line = setLine(doc, page)
    const glyphs = font.layout(TITLE).glyphs

    expect(line.cids).toHaveLength(glyphs.length)
    line.cids.forEach((cid, at) => {
      const original = glyphs[at]
      const copied = subset.getGlyph(cid)
      expect(copied.path.toSVG()).toBe(original?.path.toSVG())
      expect(copied.advanceWidth).toBe(original?.advanceWidth)
      expect(embedded.widths.get(cid)).toBeCloseTo(
        ((original?.advanceWidth ?? 0) * 1000) / font.unitsPerEm,
        2,
      )
    })
  })

  it('Source Sans 3: every glyph charstring in the PDF is the file’s', async () => {
    const bytes = fileBytes(SOURCE_SANS)
    const { doc, page } = await coverWith(bytes)
    const font = fontkit.create(bytes) as Font & { 'CFF ': CffTable }
    const embedded = embeddedFont(doc, page)
    const cff = font['CFF ']
    // The embedded `CIDFontType0C` is a bare CFF table: decode it as one.
    const { stream } = font as unknown as { stream: FontkitStream }
    const subset = (cff.constructor as unknown as CffClass).decode(
      new stream.constructor(stream.buffer.constructor.from(embedded.file)),
    )
    const line = setLine(doc, page)
    const glyphs = font.layout(TITLE).glyphs

    expect(line.cids).toHaveLength(glyphs.length)
    line.cids.forEach((cid, at) => {
      const original = glyphs[at]
      expect([...subset.getCharString(cid)]).toEqual([
        ...cff.getCharString(original?.id ?? -1),
      ])
      expect(embedded.widths.get(cid)).toBeCloseTo(
        ((original?.advanceWidth ?? 0) * 1000) / font.unitsPerEm,
        2,
      )
    })
  })
})

interface CffTable {
  getCharString: (glyph: number) => Uint8Array
}
interface CffClass {
  decode: (stream: unknown) => CffTable
}
/** fontkit's own stream and `Buffer` types (it reads only those). */
interface FontkitStream {
  constructor: new (buffer: Uint8Array) => unknown
  buffer: { constructor: { from: (bytes: Uint8Array) => Uint8Array } }
}

/**
 * A browser-shaped book folder (the File System Access calls the store's
 * `fromFileSystemDirectoryHandle` and `layout.ts` make): `books/<id>/…`.
 * `unreadable` files fail their read as Chromium does when the file changed
 * after its snapshot (`NotReadableError`).
 */
interface FolderDouble {
  getDirectoryHandle: (name: string) => Promise<FolderDouble>
  getFileHandle: (name: string) => Promise<{ getFile: () => Promise<File> }>
}

function folder(
  files: Record<string, Uint8Array>,
  dirs: Record<string, FolderDouble> = {},
  unreadable: readonly string[] = [],
): FolderDouble {
  const notFound = (name: string) =>
    Promise.reject(new DOMException(`${name} not found`, 'NotFoundError'))
  return {
    getDirectoryHandle: (name) => {
      const dir = dirs[name]
      return dir === undefined ? notFound(name) : Promise.resolve(dir)
    },
    getFileHandle: (name) => {
      const bytes = files[name]
      if (bytes === undefined) return notFound(name)
      return Promise.resolve({
        getFile: () => {
          const file = new File([bytes.slice()], name)
          if (unreadable.includes(name))
            Object.assign(file, {
              arrayBuffer: () =>
                Promise.reject(
                  new DOMException(
                    'The requested file could not be read',
                    'NotReadableError',
                  ),
                ),
            })
          return Promise.resolve(file)
        },
      })
    },
  }
}

function libraryWith(
  bookFiles: Record<string, Uint8Array>,
  unreadable: readonly string[] = [],
): FolderDouble {
  return folder(
    {},
    {
      books: folder({}, { b1: folder(bookFiles, {}, unreadable) }),
    },
  )
}

/** The font file beside the book, by the store's path: `books/<id>/<file>`. */
async function readBesideBook(
  root: FolderDouble,
  bookId: string,
  file: string,
): Promise<Uint8Array> {
  const books = await root.getDirectoryHandle('books')
  const book = await books.getDirectoryHandle(bookId)
  const handle = await book.getFileHandle(file)
  return new Uint8Array(await (await handle.getFile()).arrayBuffer())
}

/** rd-cover-1 4.9.5: why a book's font did not load. */
function whyNotLoaded(error: unknown): 'gone' | 'unread' {
  return error instanceof DOMException && error.name === 'NotFoundError'
    ? 'gone'
    : 'unread'
}

async function loadBesideBook(root: FolderDouble, file: string) {
  try {
    const bytes = await readBesideBook(root, 'b1', file)
    const lib = await import('@cantoo/pdf-lib')
    await loadOwnPdfFont(lib, await PDFDocument.create(), bytes)
    return 'loaded'
  } catch (error) {
    return whyNotLoaded(error)
  }
}

describe('gate G2: the font file beside the book', () => {
  it('reads the bytes from the book folder and the PDF embeds them', async () => {
    const lato = fileBytes(LATO)
    const root = libraryWith({
      'book.json': new Uint8Array([123, 125]),
      'Lato-Regular.ttf': lato,
    })

    const bytes = await readBesideBook(root, 'b1', 'Lato-Regular.ttf')
    const { own, doc, page } = await coverWith(bytes)

    expect(bytes).toEqual(lato)
    expect(own.family).toBe('Lato')
    expect(embeddedFont(doc, page).fileKey).toBe('FontFile2')
  })

  it('needs a bytes read: the store’s text read changes a font file', async () => {
    const lato = fileBytes(LATO)
    const root = libraryWith({ 'Lato-Regular.ttf': lato })
    const books = await root.getDirectoryHandle('books')
    const handle = await (
      await books.getDirectoryHandle('b1')
    ).getFileHandle('Lato-Regular.ttf')

    // `LibraryFileHandle.getText` is `File.text()`: UTF-8 replaces bytes.
    const viaText = new TextEncoder().encode(
      await (await handle.getFile()).text(),
    )

    expect(viaText).not.toEqual(lato)
    expect(viaText.length).not.toBe(lato.length)
  })
})

describe('gate G3: "not there" and "cannot be read" are told apart', () => {
  const lato = fileBytes(LATO)

  it('a file not in the book folder is gone (NotFoundError at the handle)', async () => {
    expect(await loadBesideBook(libraryWith({}), 'Lato-Regular.ttf')).toBe(
      'gone',
    )
  })

  it('a file whose read fails is unread (NotReadableError at the bytes)', async () => {
    const root = libraryWith({ 'Lato-Regular.ttf': lato }, ['Lato-Regular.ttf'])

    expect(await loadBesideBook(root, 'Lato-Regular.ttf')).toBe('unread')
  })

  it.each([
    { what: 'not a font', bytes: new TextEncoder().encode('{"not":"a font"}') },
    { what: 'empty', bytes: new Uint8Array(0) },
    { what: 'cut short', bytes: lato.slice(0, 2048) },
  ])(
    'a file that is $what is unread (the font refuses the bytes)',
    async ({ bytes }) => {
      const root = libraryWith({ 'Lato-Regular.ttf': bytes })

      expect(await loadBesideBook(root, 'Lato-Regular.ttf')).toBe('unread')
    },
  )

  it('the file there and whole loads', async () => {
    const root = libraryWith({ 'Lato-Regular.ttf': lato })

    expect(await loadBesideBook(root, 'Lato-Regular.ttf')).toBe('loaded')
  })
})
