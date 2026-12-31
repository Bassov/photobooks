import type {
  PDFDocument,
  PDFImage,
  PDFName,
  PDFOperator,
  PDFPage,
  PDFRef,
} from '@cantoo/pdf-lib'
import { type PdfChunkSink, type PdfStream, streamPdf } from './pdfStream'
import { resolveSpread } from '../geometry/resolveSpread'
import type {
  ResolvedFolio,
  ResolvedItem,
  ResolvedSpread,
} from '../geometry/types'
import { adjustFilter, isAdjusted } from '../ops/frameLook'
import type { PrintProfile } from '../print/profileSchema'
import type { Book } from '../schema'
import { type PhotoRasterizer, rasterizePhoto } from './rasterizePhoto'
import {
  type FrameLook,
  frameLook,
  insetPhotoMatrix,
  type RoundedRect,
  roundedRectPath,
} from './frameLookGeometry'
import { profileForImage, readSourceColor } from './iccProfile'
import { jpegExifOrientation } from './jpegOrientation'
import {
  type FontFileSource,
  type FontNeed,
  loadPdfFonts,
  type PdfFonts,
} from './pdfFonts'
import {
  layoutCaption,
  layoutFolio,
  layoutTextFrame,
  styleFont,
  type TextBlock,
  UI_FONT,
} from './textLayout'
import {
  blankSheets,
  compose,
  CROP_MARK_WIDTH_PT,
  cropMarkSegments,
  frameMatrix,
  frameTouches,
  imageMatrix,
  type Matrix,
  orientedAspect,
  pdfSheets,
  printBleedMm,
  PT_PER_MM,
  sheetBoxes,
  sheetMatrix,
  type PdfSheet,
} from './pdfGeometry'

/** Original file bytes of a photo; undefined when the source is gone. */
export type PhotoByteSource = (
  assetId: string,
) => Promise<Uint8Array | undefined>

export interface PaintPdfInput {
  book: Book
  /** The book's effective print profile (`bookPrintProfile`). */
  profile: PrintProfile
  photos: PhotoByteSource
  /**
   * Re-encodes an adjusted photo or a file pdf-lib cannot embed (WebP);
   * `rasterizePhoto` (OffscreenCanvas) when absent.
   */
  rasterize?: PhotoRasterizer
  /** The book font files; needed once the book prints any text. */
  fonts?: FontFileSource
  /**
   * The user's "bleed and crop marks" choice, over the profile's crop marks:
   * on = the profile bleed and crop marks, off = trim size, no marks.
   */
  marks: boolean
  /** The PDF file's bytes, in order: each photo once, then each page. */
  onChunk: PdfChunkSink
  /** Called after each PDF page, `painted` 1..`sheets`. */
  onSheet?: (painted: number, sheets: number) => void
}

export interface SkippedPhoto {
  assetId: string
  reason: 'missing' | 'unsupported'
}

export interface PaintPdfResult {
  /** Bytes of the PDF file, every chunk together. */
  bytes: number
  /** PDF pages written, blank padding pages included. */
  sheets: number
  /** Photos left as paper, each once. */
  skipped: SkippedPhoto[]
}

export type PdfLib = typeof import('@cantoo/pdf-lib')

/** A written photo XObject: its bytes are gone, its size stays. */
export interface Embedded {
  ref: PDFRef
  width: number
  height: number
  orientation: number | undefined
}

/**
 * Paints the book's interior (page backgrounds and photos) into a print PDF
 * per `profile`: one page per book page or per spread, blank pages after the
 * book up to the profile's minimum page count. With `marks`, bleed from the
 * book inside the profile's range and crop marks; without, trim size only.
 * JPEGs go in as their original bytes, each asset once. The file streams to
 * `onChunk`: each photo as soon as it is embedded (one photo's bytes held at
 * a time), each page once painted.
 */
export async function paintBookPdf(
  input: PaintPdfInput,
): Promise<PaintPdfResult> {
  // Loaded on export only: the library stays out of every other chunk.
  const lib: PdfLib = await import('@cantoo/pdf-lib')
  const { book, profile } = input
  const doc = await lib.PDFDocument.create()
  if (book.title !== undefined && book.title !== '') doc.setTitle(book.title)
  const stream = streamPdf(lib, doc.context, input.onChunk)

  const needs = resolveAll(book)
    .flatMap((spread) => spread.items)
    .map(photoNeed)
    .filter((need) => need !== undefined)
  const { embedded, skipped } = await embedPhotos(
    lib,
    doc,
    stream,
    needs,
    input,
  )
  // Every print of an asset is upright at the same size: the first sets it.
  const aspects = new Map<string, number>()
  for (const need of needs) {
    const photo = embedded.get(photoKey(need))
    if (photo === undefined || aspects.has(need.assetId)) continue
    aspects.set(
      need.assetId,
      orientedAspect(photo.width, photo.height, photo.orientation),
    )
  }
  const resolved = resolveAll(book, {
    getAspectRatio: (assetId) => aspects.get(assetId) ?? 1,
  })
  const fonts = await loadPdfFonts(lib, doc, fontNeeds(resolved), input.fonts)

  const { marks } = input
  const bleedMm = marks ? printBleedMm(book.settings.bleedMm, profile) : 0
  const sheets = pdfSheets(
    book.spreads.length,
    book.settings.trim,
    profile.output,
  )
  // A book below the profile minimum prints as the minimum (print issues).
  const blanks = blankSheets(
    book.spreads.length,
    profile.pageCount.min,
    book.settings.trim,
    profile.output,
  )
  const total = sheets.length + blanks.length
  let painted = 0
  const added = () => {
    stream.flush()
    painted += 1
    input.onSheet?.(painted, total)
  }
  for (const [index, spread] of resolved.entries()) {
    for (const sheet of sheets.filter((s) => s.spreadIndex === index)) {
      addSheetPage(lib, doc, sheet, marks, bleedMm, (page, slugMm) => {
        paintSheet(lib, page, sheet, spread, embedded, fonts, slugMm, bleedMm)
      })
      added()
    }
  }
  for (const sheet of blanks) {
    addSheetPage(lib, doc, sheet, marks, bleedMm)
    added()
  }
  // As pdf-lib's save: a PDF has at least one page.
  if (total === 0) doc.addPage()
  // Each font once, with every glyph the pages set.
  await fonts.embed()

  return { bytes: stream.finish(), sheets: total, skipped }
}

function resolveAll(
  book: Book,
  options?: Parameters<typeof resolveSpread>[2],
): ResolvedSpread[] {
  return book.spreads
    .map((spread) => resolveSpread(book, spread.id, options))
    .filter((spread) => spread !== undefined)
}

/**
 * Adds the PDF page of `sheet` with its trim, bleed and media boxes, runs
 * `paint` (nothing: blank paper), then crop marks with `marks`.
 */
function addSheetPage(
  lib: PdfLib,
  doc: PDFDocument,
  sheet: PdfSheet,
  marks: boolean,
  bleedMm: number,
  paint?: (page: PDFPage, slugMm: number) => void,
): void {
  const boxes = sheetBoxes(sheet.trim.width, sheet.trim.height, bleedMm, marks)
  const page = doc.addPage([boxes.media.width, boxes.media.height])
  page.setBleedBox(
    boxes.bleed.x,
    boxes.bleed.y,
    boxes.bleed.width,
    boxes.bleed.height,
  )
  page.setTrimBox(
    boxes.trim.x,
    boxes.trim.y,
    boxes.trim.width,
    boxes.trim.height,
  )
  paint?.(page, boxes.slugMm)
  if (marks) {
    paintCropMarks(lib, page, sheet, boxes.slugMm, bleedMm)
  }
}

/** A photo as a frame prints it: its file through the frame's Adjust filter. */
export interface PhotoNeed {
  assetId: string
  /** `adjustFilter` of an adjusted frame; undefined prints the file as is. */
  filter?: string | undefined
}

/** The photo a resolved frame prints; undefined for a frame without one. */
function photoNeed(item: {
  assetId?: string
  adjust?: ResolvedItem['adjust']
}): PhotoNeed | undefined {
  if (item.assetId === undefined) return undefined
  return {
    assetId: item.assetId,
    filter: isAdjusted(item.adjust) ? adjustFilter(item.adjust) : undefined,
  }
}

/** Key of a `PhotoNeed` in the embedded map: the asset id when unadjusted. */
function photoKey(need: PhotoNeed | undefined): string | undefined {
  if (need?.filter === undefined) return need?.assetId
  return `${need.assetId}\n${need.filter}`
}

/**
 * Embeds and writes each photo before the next one is read: each asset's
 * file is read once, then embedded once per distinct filter.
 */
export async function embedPhotos(
  lib: PdfLib,
  doc: PDFDocument,
  stream: PdfStream,
  needs: PhotoNeed[],
  input: Pick<PaintPdfInput, 'book' | 'photos' | 'rasterize'>,
): Promise<{
  embedded: Map<string | undefined, Embedded>
  skipped: SkippedPhoto[]
}> {
  const filtersOf = new Map<string, Set<string | undefined>>()
  for (const { assetId, filter } of needs) {
    filtersOf.set(assetId, (filtersOf.get(assetId) ?? new Set()).add(filter))
  }
  const embedded = new Map<string | undefined, Embedded>()
  const skipped: SkippedPhoto[] = []
  const iccRefs = new Map<string, PDFRef>()
  for (const [assetId, filters] of filtersOf) {
    const bytes = await input.photos(assetId)
    if (bytes === undefined) {
      skipped.push({ assetId, reason: 'missing' })
      continue
    }
    let unsupported = false
    for (const filter of filters) {
      const photo = await embedPhoto(lib, doc, bytes, filter, input, iccRefs)
      if (photo === undefined) {
        unsupported = true
        continue
      }
      stream.flush()
      embedded.set(photoKey({ assetId, filter }), {
        ...photo,
        // The raw JPEG keeps its EXIF orientation; PDF viewers ignore it. Its
        // own bytes say it (the folder read never writes it onto the asset).
        orientation: photo.raw
          ? (jpegExifOrientation(bytes) ??
            input.book.assets[assetId]?.orientation)
          : undefined,
      })
    }
    if (unsupported) skipped.push({ assetId, reason: 'unsupported' })
  }
  return { embedded, skipped }
}

/**
 * An unadjusted JPEG or PNG goes in as its own bytes (`raw`: a JPEG); an
 * adjusted photo or another format (WebP) as the rasterizer's upright JPEG.
 */
async function embedPhoto(
  lib: PdfLib,
  doc: PDFDocument,
  bytes: Uint8Array,
  filter: string | undefined,
  input: Pick<PaintPdfInput, 'rasterize'>,
  iccRefs: Map<string, PDFRef>,
): Promise<(Omit<Embedded, 'orientation'> & { raw: boolean }) | undefined> {
  const original =
    filter === undefined ? await embedImage(doc, bytes) : undefined
  if (original !== undefined) {
    await tagColor(lib, doc, original, bytes, iccRefs)
    return embeddedSize(original, bytes[0] === 0xff)
  }
  const raster = await (input.rasterize ?? rasterizePhoto)(bytes, filter)
  const image = raster === undefined ? undefined : await embedImage(doc, raster)
  if (raster === undefined || image === undefined) return undefined
  await tagColor(lib, doc, image, raster, iccRefs)
  return embeddedSize(image, false)
}

function embeddedSize(image: PDFImage, raw: boolean) {
  return { ref: image.ref, width: image.width, height: image.height, raw }
}

/**
 * JPEG (0xFF…) as its own bytes, anything else tried as PNG; undefined when
 * pdf-lib rejects the file (broken, or another format).
 */
async function embedImage(
  doc: PDFDocument,
  bytes: Uint8Array,
): Promise<PDFImage | undefined> {
  const embed = bytes[0] === 0xff ? doc.embedJpg(bytes) : doc.embedPng(bytes)
  return embed.catch(() => undefined)
}

const DEVICE_CHANNELS: Readonly<Record<string, number>> = {
  '/DeviceGray': 1,
  '/DeviceRGB': 3,
  '/DeviceCMYK': 4,
}

/**
 * Gives the image an ICCBased color space: the photo's own profile, sRGB for
 * an untagged RGB photo. Each distinct profile is one stream per PDF.
 */
async function tagColor(
  lib: PdfLib,
  doc: PDFDocument,
  image: PDFImage,
  bytes: Uint8Array,
  iccRefs: Map<string, PDFRef>,
): Promise<void> {
  await image.embed()
  const stream = doc.context.lookup(image.ref, lib.PDFStream)
  const colorSpace = lib.PDFName.of('ColorSpace')
  const device = stream.dict.lookup(colorSpace, lib.PDFName)
  const channels = DEVICE_CHANNELS[device.asString()] ?? 0
  const icc = profileForImage((await readSourceColor(bytes)).icc, channels)
  if (icc === undefined) return
  const key = new TextDecoder('latin1').decode(icc)
  const ref =
    iccRefs.get(key) ??
    doc.context.register(
      doc.context.flateStream(icc, { N: channels, Alternate: device }),
    )
  iccRefs.set(key, ref)
  stream.dict.set(
    colorSpace,
    doc.context.obj([lib.PDFName.of('ICCBased'), ref]),
  )
}

export function cm(lib: PdfLib, m: Matrix): PDFOperator {
  return lib.concatTransformationMatrix(...m)
}

/** `#rrggbb` → 0–1 channels. */
export function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1, 7), 16)
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff].map(
    (channel) => channel / 255,
  ) as [number, number, number]
}

type PaintEntry =
  { z: number; item: ResolvedItem } | { z: number; folio: ResolvedFolio }

/**
 * Parent layer (parent items and folios at z 0) beneath the spread's
 * frames, each by `z` (as the canvas paints).
 */
function paintOrder(spread: ResolvedSpread): PaintEntry[] {
  const byZ = (list: PaintEntry[]) => [...list].sort((a, b) => a.z - b.z)
  const items = spread.items.map((item) => ({ z: item.z, item }))
  return [
    ...byZ([
      ...items.filter((entry) => entry.item.parent === true),
      ...(spread.folios ?? []).map((folio) => ({ z: 0, folio })),
    ]),
    ...byZ(items.filter((entry) => entry.item.parent !== true)),
  ]
}

/** Text the book prints, per font: which font faces the PDF embeds. */
function fontNeeds(spreads: ResolvedSpread[]): FontNeed[] {
  return spreads.flatMap((spread) => [
    ...spread.items.flatMap((item) => [
      ...(item.text === undefined
        ? []
        : [{ font: styleFont(item.text.styleId), text: item.text.text }]),
      ...(item.caption === undefined
        ? []
        : [{ font: UI_FONT, text: `${item.caption}…` }]),
    ]),
    ...(spread.folios ?? []).map((folio) => ({
      font: UI_FONT,
      text: folio.text,
    })),
  ])
}

/** A text block's lines in its colour, clipped as laid out. */
function paintBlock(
  lib: PdfLib,
  page: PDFPage,
  fonts: PdfFonts,
  block: TextBlock,
): PDFOperator[] {
  const ops = [lib.pushGraphicsState()]
  if (block.clip !== undefined) {
    const { x, y, width, height } = block.clip
    ops.push(lib.rectangle(x, y, width, height), lib.clip(), lib.endPath())
  }
  ops.push(lib.setFillingRgbColor(...rgb(block.color)))
  for (const line of block.lines) {
    if (line.text === '') continue
    ops.push(...fonts.show(page, block.font, line.text, line.x, line.baseline))
  }
  ops.push(lib.popGraphicsState())
  return ops
}

/**
 * A frame's photo in frame-local mm, clipped to the frame or its look; the
 * clip stays set after it.
 */
function paintPhotoBody(
  lib: PdfLib,
  item: ResolvedItem,
  photo: Embedded,
  name: PDFName,
): PDFOperator[] {
  const image = imageMatrix(item, photo.orientation)
  const look = frameLook(item.rectMm, item.style)
  return look === undefined
    ? [
        lib.rectangle(0, 0, item.rectMm.width, item.rectMm.height),
        lib.clip(),
        lib.endPath(),
        cm(lib, image),
        lib.drawObject(name),
      ]
    : paintLook(lib, look, item.rectMm, image, name)
}

function paintSheet(
  lib: PdfLib,
  page: PDFPage,
  sheet: PdfSheet,
  spread: ResolvedSpread,
  embedded: Map<string | undefined, Embedded>,
  fonts: PdfFonts,
  slugMm: number,
  bleedMm: number,
): void {
  const { x, y, width, height } = sheet.trim
  const bleed = {
    x: x - bleedMm,
    y: y - bleedMm,
    width: width + 2 * bleedMm,
    height: height + 2 * bleedMm,
  }
  const bleedRect = () =>
    lib.rectangle(bleed.x, bleed.y, bleed.width, bleed.height)
  const ops: PDFOperator[] = [
    lib.pushGraphicsState(),
    cm(lib, sheetMatrix(sheet, slugMm)),
    // Everything stays inside the bleed: the crop marks own the rest.
    bleedRect(),
    lib.clip(),
    lib.endPath(),
  ]
  if (spread.backgroundColor !== undefined) {
    ops.push(
      lib.setFillingRgbColor(...rgb(spread.backgroundColor)),
      bleedRect(),
      lib.fill(),
    )
  }
  // One page resource per image, however many frames show it.
  const names = new Map<PDFRef, PDFName>()
  for (const entry of paintOrder(spread)) {
    if ('folio' in entry) {
      const { folio } = entry
      if (frameTouches({ rectMm: folio.rectMm, rotation: 0 }, bleed)) {
        ops.push(...paintBlock(lib, page, fonts, layoutFolio(folio, fonts)))
      }
      continue
    }
    const { item } = entry
    // The other page of a spread is out of this sheet's bleed: skip it.
    if (!frameTouches(item, bleed)) continue
    const frame: PDFOperator[] = []
    const photo = embedded.get(photoKey(photoNeed(item)))
    if (photo !== undefined) {
      const name =
        names.get(photo.ref) ?? page.node.newXObject('Image', photo.ref)
      names.set(photo.ref, name)
      const body = paintPhotoBody(lib, item, photo, name)
      // The caption prints outside the frame's clip.
      frame.push(
        ...(item.caption === undefined
          ? body
          : [lib.pushGraphicsState(), ...body, lib.popGraphicsState()]),
      )
    }
    // An empty frame sets no line (and loads no font to measure one).
    if (item.text !== undefined && item.text.text !== '') {
      const block = layoutTextFrame(item.text, item.rectMm, fonts)
      frame.push(...paintBlock(lib, page, fonts, block))
    }
    if (item.caption !== undefined) {
      const block = layoutCaption(item.caption, item.rectMm, fonts)
      frame.push(...paintBlock(lib, page, fonts, block))
    }
    if (frame.length === 0) continue
    ops.push(
      lib.pushGraphicsState(),
      cm(lib, frameMatrix(item)),
      ...frame,
      lib.popGraphicsState(),
    )
  }
  ops.push(lib.popGraphicsState())
  page.pushOperators(...ops)
}

function path(lib: PdfLib, shape: RoundedRect): PDFOperator[] {
  return roundedRectPath(shape).map((segment) => {
    switch (segment.op) {
      case 'move':
        return lib.moveTo(segment.to.x, segment.to.y)
      case 'line':
        return lib.lineTo(segment.to.x, segment.to.y)
      case 'curve':
        return lib.appendBezierCurve(
          segment.c1.x,
          segment.c1.y,
          segment.c2.x,
          segment.c2.y,
          segment.to.x,
          segment.to.y,
        )
      case 'close':
        return lib.closePath()
    }
  })
}

/**
 * A styled photo frame in frame-local mm: clip to the rounded frame box, the
 * mat fill, the photo clipped to its inset box, the stroke on top.
 */
function paintLook(
  lib: PdfLib,
  look: FrameLook,
  size: { width: number; height: number },
  image: Matrix,
  name: PDFName,
): PDFOperator[] {
  const ops = [...path(lib, look.outer), lib.clip(), lib.endPath()]
  if (look.matColor !== undefined) {
    ops.push(
      lib.setFillingRgbColor(...rgb(look.matColor)),
      ...path(lib, look.outer),
      lib.fill(),
    )
  }
  if (look.photo.rect.width > 0 && look.photo.rect.height > 0) {
    ops.push(
      lib.pushGraphicsState(),
      ...path(lib, look.photo),
      lib.clip(),
      lib.endPath(),
      cm(lib, compose(insetPhotoMatrix(size, look.photo.rect), image)),
      lib.drawObject(name),
      lib.popGraphicsState(),
    )
  }
  if (look.stroke !== undefined) {
    ops.push(
      lib.setStrokingRgbColor(...rgb(look.stroke.color)),
      lib.setLineWidth(look.stroke.widthMm),
      ...path(lib, look.stroke),
      lib.stroke(),
    )
  }
  return ops
}

function paintCropMarks(
  lib: PdfLib,
  page: PDFPage,
  sheet: PdfSheet,
  slugMm: number,
  bleedMm: number,
): void {
  page.pushOperators(
    lib.pushGraphicsState(),
    cm(lib, sheetMatrix(sheet, slugMm)),
    lib.setLineWidth(CROP_MARK_WIDTH_PT / PT_PER_MM),
    lib.setStrokingGrayscaleColor(0),
    ...cropMarkSegments(sheet.trim, bleedMm).flatMap(({ from, to }) => [
      lib.moveTo(from.x, from.y),
      lib.lineTo(to.x, to.y),
    ]),
    lib.stroke(),
    lib.popGraphicsState(),
  )
}
