import fs from 'node:fs/promises'
import path from 'node:path'
import { expect, test, type Browser } from '@playwright/test'
import { createServer, type ViteDevServer } from 'vite'

/* The product's print PDF of the kit's sample book (`scripts/sample-book-pdf.mjs`, the path demo-book-pdf used),
   rendered page by page with pdf.js (`scripts/pdf-pages.mjs`): every photo frame of the model (inset 1 mm) is
   painted over ≥90 % of its box, and no page with frames is blank. Photos are small solid JPEGs made in Chromium,
   one colour per photo, so the run needs no network. Owner-found 2026-12-12 (P-20261217-0348-2). */

const ROOT = path.resolve(import.meta.dirname, '..')
const SAMPLE = path.join(ROOT, 'scripts/sample-book-pdf.mjs')
const PAGES = path.join(ROOT, 'scripts/pdf-pages.mjs')
const TOLERANCE_MM = 1
const FRAME_MIN = 0.9
/** A page with only a title still paints more than this share of its trim. */
const PAGE_MIN = 0.0005
const SCALE = 1

interface Rect {
  x: number
  y: number
  width: number
  height: number
}
interface Frame {
  id: string
  rect: Rect
  assetId?: string
}
interface Spread {
  frames: Frame[]
  backgroundColor?: string
}
interface Book {
  spreads: Spread[]
  settings: { bleedMm: number; trim: { widthMm: number; heightMm: number } }
}
interface Sheet {
  spreadIndex: number
  trim: Rect
}
/** The parts of `scripts/sample-book-pdf.mjs`, its core modules and `scripts/pdf-pages.mjs` the test uses. */
interface Core {
  parseBook(input: unknown): { ok: boolean; book?: unknown }
  bookPrintProfile(book: Book): { output: string }
}
interface SampleScript {
  PRINT: { pdf: string }
  loadSample(importFile: (file: string) => Promise<unknown>): Promise<{
    kit: unknown
    data: { PHOTOS: { id: string; w: number; h: number }[] }
    core: Core
  }>
  sampleCoreBook(kit: unknown, data: unknown, core: Core): unknown
  makeSampleBookPdf(input: object): Promise<unknown>
}
interface Geometry {
  printBleedMm(bookBleedMm: number, profile: unknown): number
  sheetBoxes(
    widthMm: number,
    heightMm: number,
    bleedMm: number,
    cropMarks: boolean,
  ): { slugMm: number }
  pdfSheets(spreadCount: number, trim: unknown, output: string): Sheet[]
}
interface PagesScript {
  pdfjsDir: () => string
  renderPdfPages: (input: object) => Promise<{
    count: number
    pages: { coverage: number[] }[]
  }>
}
/** What one PDF page must show: its trim (mm on the page) and its photo frames' boxes. */
interface PageWant {
  hasFrames: boolean
  trim: Rect
  photos: { id: string; rect: Rect }[]
  background: [number, number, number]
}

/** `#rrggbb` as `[r, g, b]`. */
function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** `rect` clipped to `trim` and inset by `inset`, in mm from the page's top-left media corner, or undefined. */
function onPage(rect: Rect, trim: Rect, slugMm: number, inset: number) {
  const left = Math.max(rect.x, trim.x) + inset
  const top = Math.max(rect.y, trim.y) + inset
  const right = Math.min(rect.x + rect.width, trim.x + trim.width) - inset
  const bottom = Math.min(rect.y + rect.height, trim.y + trim.height) - inset
  if (right <= left || bottom <= top) return undefined
  return {
    x: left - trim.x + slugMm,
    y: top - trim.y + slugMm,
    width: right - left,
    height: bottom - top,
  }
}

/** One small JPEG per photo at its aspect, each a solid colour far from white and near-black. */
async function solidPhotos(
  browser: Browser,
  photos: readonly { id: string; w: number; h: number }[],
) {
  const page = await browser.newPage()
  try {
    const encoded = await page.evaluate(async (list) => {
      const out: [string, string][] = []
      for (const [k, photo] of list.entries()) {
        const long = Math.max(photo.w, photo.h)
        const canvas = new OffscreenCanvas(
          Math.max(8, Math.round((160 * photo.w) / long)),
          Math.max(8, Math.round((160 * photo.h) / long)),
        )
        const context = canvas.getContext('2d')
        if (context === null) throw new Error('no 2d context')
        context.fillStyle = `hsl(${String((k * 47) % 360)} 70% 45%)`
        context.fillRect(0, 0, canvas.width, canvas.height)
        const blob = await canvas.convertToBlob({ type: 'image/jpeg' })
        const bytes = new Uint8Array(await blob.arrayBuffer())
        out.push([photo.id, btoa(String.fromCharCode(...bytes))])
      }
      return out
    }, photos)
    return new Map(
      encoded.map(([id, b64]) => [
        id,
        new Uint8Array(Buffer.from(b64, 'base64')),
      ]),
    )
  } finally {
    await page.close()
  }
}

/** Per PDF page (index = page − 1), what it must show, from the model and the print geometry. */
function pageWants(book: Book, sheets: Sheet[], slugMm: number): PageWant[] {
  return sheets.map((sheet) => {
    const spread = book.spreads[sheet.spreadIndex]
    if (spread === undefined) throw new Error('sheet past the spreads')
    const placed = spread.frames.filter(
      (frame) => onPage(frame.rect, sheet.trim, slugMm, 0) !== undefined,
    )
    const photos = placed
      .filter((frame) => frame.assetId !== undefined)
      .map((frame) => ({
        id: frame.id,
        rect: onPage(frame.rect, sheet.trim, slugMm, TOLERANCE_MM),
      }))
      .filter(
        (one): one is { id: string; rect: Rect } => one.rect !== undefined,
      )
    const trim = onPage(sheet.trim, sheet.trim, slugMm, 0)
    if (trim === undefined) throw new Error('empty sheet trim')
    return {
      hasFrames: placed.length > 0,
      trim,
      photos,
      background: rgb(spread.backgroundColor ?? '#ffffff'),
    }
  })
}

/** Lines naming each blank page with frames and each photo frame painted under `FRAME_MIN`. */
function paintFailures(wants: PageWant[], coverage: number[][]): string[] {
  const pct = (share: number) => `${(share * 100).toFixed(1)} %`
  return wants.flatMap((want, k) => {
    const [whole = 0, ...frames] = coverage[k] ?? []
    const page = `page ${String(k + 1)}`
    const blank =
      want.hasFrames && whole < PAGE_MIN
        ? [`${page}: blank (${pct(whole)} painted)`]
        : []
    const unpainted = want.photos.flatMap((one, j) => {
      const share = frames[j] ?? 0
      return share < FRAME_MIN
        ? [`${page}: frame ${one.id} ${pct(share)} painted`]
        : []
    })
    return [...blank, ...unpainted]
  })
}

/** The sample book's print PDF made by `scripts/sample-book-pdf.mjs`, then each page's painted shares. */
async function samplePdfFailures(
  browser: Browser,
  server: ViteDevServer,
): Promise<{ failures: string[]; pages: number; sheets: number }> {
  const importFile = (file: string) =>
    server.ssrLoadModule(path.join(ROOT, file))
  const sample = (await import(SAMPLE)) as SampleScript
  const { renderPdfPages, pdfjsDir } = (await import(PAGES)) as PagesScript
  const geometry = (await importFile('src/core/pdf/pdfGeometry.ts')) as Geometry
  const { kit, data, core } = await sample.loadSample(importFile)
  const parsed = core.parseBook(sample.sampleCoreBook(kit, data, core))
  if (!parsed.ok) throw new Error('sample book does not parse')
  const book = parsed.book as Book

  const photos = await solidPhotos(browser, data.PHOTOS)
  const written = new Map<string, Uint8Array>()
  await sample.makeSampleBookPdf({
    outDir: '',
    importFile,
    photos: (id: string) => Promise.resolve(photos.get(id)),
    readFont: async (file: string) =>
      new Uint8Array(await fs.readFile(path.join(ROOT, 'public/fonts', file))),
    writeFile: (file: string, bytes: Uint8Array) => {
      written.set(file, bytes)
      return Promise.resolve()
    },
    output: sample.PRINT,
  })
  const pdf = written.get(sample.PRINT.pdf)
  if (pdf === undefined) throw new Error('no pages PDF written')

  const profile = core.bookPrintProfile(book)
  const bleedMm = geometry.printBleedMm(book.settings.bleedMm, profile)
  const { slugMm } = geometry.sheetBoxes(1, 1, bleedMm, true)
  const sheets = geometry.pdfSheets(
    book.spreads.length,
    book.settings.trim,
    profile.output,
  )
  const wants = pageWants(book, sheets, slugMm)
  const probes = Object.fromEntries(
    wants.map((want, k) => [
      k + 1,
      {
        background: want.background,
        rects: [want.trim, ...want.photos.map((one) => one.rect)],
      },
    ]),
  )
  const rendered = await renderPdfPages({
    browser,
    bytes: pdf,
    libDir: pdfjsDir(),
    scale: SCALE,
    probes,
  })
  const coverage = rendered.pages.map((page) => page.coverage)
  return {
    failures: paintFailures(wants, coverage),
    pages: rendered.count,
    sheets: sheets.length,
  }
}

test('sample book print PDF: photo frames painted, no page with frames blank', async ({
  browser,
}) => {
  test.setTimeout(180_000)
  const server = await createServer({
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const { failures, pages, sheets } = await samplePdfFailures(browser, server)
    expect(pages).toBeGreaterThanOrEqual(sheets)
    expect(failures).toEqual([])
  } finally {
    await server.close()
  }
})
