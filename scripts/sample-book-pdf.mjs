/* The kit's sample book `Thailand, summer 2026` (`uikit/next/src/sample`) as a print PDF, painted by the product's own
   painter (`src/core/pdf`): `node scripts/sample-book-pdf.mjs [outDir]` writes `demo-book-thailand.pdf` (the pages)
   and `demo-book-thailand-cover.pdf` (the cover sheet, a file of its own as Print makes it), with bleed and crop
   marks. Photographs come from the sample host at 3840 px, re-encoded as JPEG by Chromium (the painter embeds JPEG
   and PNG only), and are kept under `<outDir>/photos`. `--preview` makes the same pages from the host's 1600 px
   files at a lower JPEG quality, a file small enough to send (`demo-book-thailand-preview*.pdf`, `photos-1600`).
   `--view` makes one reading file from those photos, `demo-book-thailand-view.pdf`: the front cover alone, then the
   kit's 55 spreads, each two pages side by side, trimmed (no bleed, no marks). */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Print quality, the default: the sample's largest file width (its long side, never enlarged). */
export const PRINT = {
  pdf: 'demo-book-thailand.pdf',
  cover: 'demo-book-thailand-cover.pdf',
  photoWidth: 3840,
  jpegQuality: 0.9,
  photosDir: 'photos',
}
/** `--preview`: the same pages from the host's 1600 px files, small enough to send by messenger. */
export const PREVIEW = {
  pdf: 'demo-book-thailand-preview.pdf',
  cover: 'demo-book-thailand-preview-cover.pdf',
  photoWidth: 1600,
  jpegQuality: 0.75,
  photosDir: 'photos-1600',
}
/** `--view` (alone or with `--preview`): the preview's photos as one file to read, spread by spread. */
export const VIEW = {
  ...PREVIEW,
  pdf: 'demo-book-thailand-view.pdf',
  cover: undefined,
  view: true,
}
export const PDF_FILE = PRINT.pdf
export const COVER_FILE = PRINT.cover
export const PHOTO_WIDTH = PRINT.photoWidth

const OPTIONS = ['--preview', '--view']

/** The CLI arguments `[outDir] [--preview] [--view]` as `{ outDir, output }`; `outDir` is undefined when not given. */
export function cliOptions(args) {
  const unknown = args.filter(
    (arg) => arg.startsWith('--') && !OPTIONS.includes(arg),
  )
  if (unknown.length > 0) throw new Error(`unknown option ${unknown[0]}`)
  const output = args.includes('--view')
    ? VIEW
    : args.includes('--preview')
      ? PREVIEW
      : PRINT
  return { outDir: args.find((arg) => !arg.startsWith('--')), output }
}

const PARENT_A = 'master-a'
const PARENT_B = 'master-b'
const CENTRE = { zoom: 1, center: { x: 0.5, y: 0.5 } }

/** The modules the run reads, from the repository root: the kit's sample, then the core it paints with. */
export const SOURCES = {
  kit: ['uikit/next/src/sample/book.ts'],
  data: ['uikit/next/src/sample/thailand.data.ts'],
  core: [
    'src/core/schema.ts',
    'src/core/pageNumbers.ts',
    'src/core/parse.ts',
    'src/core/printProfile.ts',
    'src/core/pdf/paintPdf.ts',
    'src/core/pdf/paintCoverPdf.ts',
    'src/core/print/coverGeometry.ts',
  ],
}

/** `{ kit, data, core }` through `importFile(path from the root)`; `core` is the core modules' exports together. */
export async function loadSample(importFile) {
  const load = async (files) =>
    Object.assign({}, ...(await Promise.all(files.map(importFile))))
  const [kit, data, core] = await Promise.all([
    load(SOURCES.kit),
    load(SOURCES.data),
    load(SOURCES.core),
  ])
  return { kit, data, core }
}

/**
 * The sample book as a core `Book`. `kit` is `sample/book.ts`, `data` is `sample/thailand.data.ts`; `core` brings
 * `CURRENT_SCHEMA_VERSION` and `setParentPageNumbers`. The kit's 55 spreads keep their pairs between a blank page 1
 * and a blank last page (a printed book's page 1 is a single right page), so the PDF has the kit's 110 pages plus
 * those two; numbering starts at 0, so each kit page prints its own kit number.
 */
export function sampleCoreBook(kit, data, core) {
  const { w: spreadW, h: spreadH } = kit.SPREAD_MM
  const rectOfBox = ([x, y, w, h]) => ({
    x: x * spreadW,
    y: y * spreadH,
    width: w * spreadW,
    height: h * spreadH,
  })
  const rectOfMm = ([x, y, width, height]) => ({ x, y, width, height })

  const base = {
    schemaVersion: core.CURRENT_SCHEMA_VERSION,
    id: 'sample-thailand-summer-2026',
    title: kit.TITLE,
    settings: {
      trim: { widthMm: spreadW / 2, heightMm: spreadH },
      bleedMm: 3,
      safeMarginMm: 5,
      endpapers: { enabled: false, same: true },
    },
    cover: {
      front: { assetId: kit.COVER_DESIGN.photo, crop: CENTRE, text: kit.TITLE },
      spine: { text: kit.TITLE },
      back: { text: kit.COVER_DESIGN.back },
      style: {
        titleFont: 'serif',
        spineWidthMm: 30,
        spineDirection: 'top-to-bottom',
        backFill: kit.COVER_DESIGN.coverColor,
        material: 'printed',
        finish: 'matte',
      },
      print: { spineWidthSource: 'profile' },
    },
    endpapers: { front: {}, back: {} },
    // Master A's grid (kit `GRID_A`); B is A under a 76 mm top margin, three rows.
    layoutGrid: {
      columns: 6,
      rows: 4,
      columnGutterMm: 5,
      rowGutterMm: 5,
      margins: { top: 18, bottom: 18, inside: 18, outside: 18 },
    },
    guides: [],
    frameStyles: {},
    assets: Object.fromEntries(
      data.PHOTOS.map((photo) => [
        photo.id,
        { widthPx: photo.w, heightPx: photo.h, mime: 'image/jpeg' },
      ]),
    ),
    gallery: data.PHOTOS.map((photo) => photo.id),
    spreads: [{ id: 'page-first', parentId: null, frames: [] }],
    parents: [
      { id: PARENT_A, name: 'Default', frames: [], guides: [] },
      {
        id: PARENT_B,
        name: 'Chapter opener',
        frames: [],
        guides: [],
        layoutGrid: { rows: 3, margins: { top: 76 } },
      },
    ],
    defaultParentId: PARENT_A,
    pageNumbering: { start: 0, skipFirst: false, format: 'decimal' },
  }
  // Outer folios on A only (kit: B has its numbers switched off, the last spread has no master).
  const numbered = core.setParentPageNumbers(base, PARENT_A, 'outer')
  const [leftFolio, rightFolio] = numbered.parents.find(
    (parent) => parent.id === PARENT_A,
  ).pageNumbers
  const folioIds = { left: leftFolio.id, right: rightFolio.id }

  const spreadOf = (spread) => {
    const captionOf = new Map(
      spread.captions.map((caption) => [caption.photo, caption.text]),
    )
    const photos = spread.frames.map((frame, k) => ({
      id: `s${String(spread.i)}-photo-${String(k)}`,
      rect: rectOfBox(frame.box),
      z: k,
      assetId: frame.photo,
      crop: CENTRE,
      fit: 'fill',
      ...(captionOf.has(frame.photo)
        ? { caption: captionOf.get(frame.photo) }
        : {}),
    }))
    const texts = spread.texts.map((text, k) => ({
      id: `s${String(spread.i)}-text-${String(k)}`,
      rect: rectOfMm(text.mm),
      z: photos.length + k,
      kind: 'text',
      content: { type: 'static', text: text.lines.join('\n') },
      styleId: text.style,
      align: 'left',
    }))
    const parentId =
      spread.master === 'A' ? PARENT_A : spread.master === 'B' ? PARENT_B : null
    const hiddenIds =
      parentId === PARENT_A
        ? spread.hiddenNumbers.map((side) => folioIds[side])
        : []
    return {
      id: `spread-${String(spread.i + 1)}`,
      parentId,
      ...(hiddenIds.length > 0 ? { parentOverrides: { hiddenIds } } : {}),
      backgroundColor: spread.ground,
      frames: [...photos, ...texts],
    }
  }

  return {
    ...numbered,
    spreads: [
      ...numbered.spreads,
      ...kit.SPREADS.map(spreadOf),
      { id: 'page-last', parentId: null, frames: [] },
    ],
  }
}

/** Photo ids the book prints: its frames' in order, then the cover's; each once. */
export function placedPhotoIds(book) {
  const ids = book.spreads.flatMap((spread) =>
    spread.frames.map((frame) => frame.assetId),
  )
  return [
    ...new Set(
      [...ids, book.cover.front.assetId].filter((id) => id !== undefined),
    ),
  ]
}

/**
 * A photo source that keeps each JPEG as `<dir>/<id>.jpg`: a kept file is read back, else `fetchJpeg(id)` makes it
 * and it is written for the next run.
 */
export function cachedPhotos({ dir, readFile, writeFile, fetchJpeg }) {
  return async (id) => {
    const file = path.join(dir, `${id}.jpg`)
    const kept = await readFile(file).catch(() => undefined)
    if (kept !== undefined) return new Uint8Array(kept)
    const bytes = await fetchJpeg(id)
    await writeFile(file, bytes)
    return bytes
  }
}

/** Paints one PDF with `paint` and returns its bytes, every chunk together. */
async function paintFile(paint, input) {
  const chunks = []
  const result = await paint({
    ...input,
    onChunk: (chunk) => void chunks.push(chunk),
  })
  return { result, bytes: Buffer.concat(chunks) }
}

/**
 * Builds the sample book, paints its pages and cover with bleed and crop marks and writes both files to `outDir`
 * (with `output.view`: one reading file, `viewPdf`).
 * `importFile` loads a module (`loadSample`); `photos(id)` gives a photo's JPEG bytes; `readFont(file)` a book font.
 * A photo the painter leaves as paper fails the run: the file is for the Owner, with every picture in it.
 */
export async function makeSampleBookPdf({
  outDir,
  importFile,
  photos,
  readFont,
  writeFile,
  output = PRINT,
}) {
  const { kit, data, core } = await loadSample(importFile)
  const parsed = core.parseBook(sampleCoreBook(kit, data, core))
  if (!parsed.ok)
    throw new Error(`sample book does not parse: ${JSON.stringify(parsed)}`)
  const { book } = parsed
  const view = output.view === true
  const profile = core.bookPrintProfile(book)
  const input = {
    book,
    // The view: the product's own "spreads" output, at trim size (no bleed, no marks).
    profile: view ? { ...profile, output: 'spreads' } : profile,
    photos,
    fonts: readFont,
    marks: !view,
  }
  const pages = await paintFile(core.paintBookPdf, input)
  const cover = await paintFile(core.paintCoverPdf, input)
  const skipped = [...pages.result.skipped, ...cover.result.skipped]
  if (skipped.length > 0)
    throw new Error(`photos left as paper: ${JSON.stringify(skipped)}`)
  const pdf = path.join(outDir, output.pdf)
  const placed = placedPhotoIds(book).length
  if (view) {
    const { bytes, sheets } = await viewPdf(
      pages.bytes,
      cover.bytes,
      core.coverGeometry(input.profile, book),
    )
    await writeFile(pdf, bytes)
    return {
      pdf,
      sheets,
      photos: placed,
      bytes: bytes.length,
    }
  }
  const coverPdf = path.join(outDir, output.cover)
  await writeFile(pdf, pages.bytes)
  await writeFile(coverPdf, cover.bytes)
  return {
    pdf,
    coverPdf,
    sheets: pages.result.sheets,
    photos: placed,
    bytes: pages.bytes.length,
    coverBytes: cover.bytes.length,
  }
}

const PT_PER_MM = 72 / 25.4

/**
 * The reading file: the trim-size spreads PDF without its two single blank pages (the first and last, which only
 * keep the kit's pairs together in print), the front board of the trim-size cover sheet (`geometry`, mm from the
 * sheet's top-left) in front. Returns the file's `bytes` and its page count, `sheets`.
 */
export async function viewPdf(pagesBytes, coverBytes, geometry) {
  const lib = await import('@cantoo/pdf-lib')
  const doc = await lib.PDFDocument.load(pagesBytes)
  doc.removePage(doc.getPageCount() - 1)
  doc.removePage(0)
  const coverDoc = await lib.PDFDocument.load(coverBytes)
  const { x, y, width, height } = geometry.rects.front
  const bottom = geometry.sheetH - y - height
  const front = await doc.embedPage(coverDoc.getPage(0), {
    left: x * PT_PER_MM,
    bottom: bottom * PT_PER_MM,
    right: (x + width) * PT_PER_MM,
    top: (bottom + height) * PT_PER_MM,
  })
  doc
    .insertPage(0, [width * PT_PER_MM, height * PT_PER_MM])
    .drawPage(front, { x: 0, y: 0 })
  return { bytes: await doc.save(), sheets: doc.getPageCount() }
}

/** In a Chromium page: the WebP at `url` re-encoded as JPEG at `quality`, as base64. */
async function webpToJpegInPage({ url, quality }) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: HTTP ${String(response.status)}`)
  const bitmap = await createImageBitmap(await response.blob())
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  canvas.getContext('2d').drawImage(bitmap, 0, 0)
  const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality })
  const bytes = new Uint8Array(await jpeg.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

/**
 * The CLI: vite's `createServer` loads the TypeScript, `chromium` (Playwright) decodes the WebP files, `fs` keeps the
 * photos and writes the PDFs; returns `makeSampleBookPdf`'s summary.
 */
export async function runCli({
  outDir,
  root,
  createServer,
  chromium,
  fs,
  log,
  output = PRINT,
}) {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
  })
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    const importFile = (file) => server.ssrLoadModule(path.join(root, file))
    const { BASE } = await importFile(SOURCES.data[0])
    const dir = path.join(outDir, output.photosDir)
    await fs.mkdir(dir, { recursive: true })
    const fetchJpeg = async (id) => {
      const url = `${BASE}${id}-${String(output.photoWidth)}.webp`
      const bytes = Buffer.from(
        await page.evaluate(webpToJpegInPage, {
          url,
          quality: output.jpegQuality,
        }),
        'base64',
      )
      log(`photo ${id}: ${String(Math.round(bytes.length / 1024))} KB`)
      return new Uint8Array(bytes)
    }
    const made = await makeSampleBookPdf({
      outDir,
      importFile,
      photos: cachedPhotos({
        dir,
        readFile: fs.readFile,
        writeFile: fs.writeFile,
        fetchJpeg,
      }),
      readFont: async (file) =>
        new Uint8Array(
          await fs.readFile(path.join(root, 'public/fonts', file)),
        ),
      writeFile: fs.writeFile,
      output,
    })
    log(JSON.stringify(made, null, 2))
    return made
  } finally {
    await browser.close()
    await server.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { createServer } = await import('vite')
  const { chromium } = await import('@playwright/test')
  const { outDir, output } = cliOptions(process.argv.slice(2))
  await runCli({
    outDir: path.resolve(outDir ?? '.cache/agent/sample-book-pdf'),
    output,
    root: path.resolve(import.meta.dirname, '..'),
    createServer,
    chromium,
    fs,
    log: console.log,
  })
}
