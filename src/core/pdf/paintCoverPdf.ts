import type { PDFOperator, PDFPage } from '@cantoo/pdf-lib'
import type { RectMm } from '../geometry/types'
import { type CoverGeometry, coverGeometry } from '../print/coverGeometry'
import type { Cover, CoverStyle } from '../schema'
import {
  BAND_FILL,
  type DesignedCover,
  designedCover,
  designedTextNeeds,
  designedTitleNeed,
} from './coverDesignPdf'
import {
  cm,
  type Embedded,
  embedPhotos,
  type PaintPdfInput,
  type PdfLib,
  rgb,
  type SkippedPhoto,
} from './paintPdf'
import {
  type BookFileSource,
  type FontLoss,
  type FontNeed,
  loadBookFontFile,
  loadPdfFonts,
  type PdfFonts,
  withOwnFont,
} from './pdfFonts'
import { streamPdf } from './pdfStream'
import {
  baselineOffset,
  breakTextLines,
  ellipsize,
  type TextFont,
} from './textLayout'
import {
  compose,
  coverCropMove,
  coverPhotoRect,
  coverSheetMarks,
  CROP_MARK_WIDTH_PT,
  imageMatrix,
  type Matrix,
  orientedAspect,
  PT_PER_MM,
  rotate,
  sheetBoxes,
  sheetMatrix,
  translate,
} from './pdfGeometry'

export type PaintCoverPdfInput = Omit<PaintPdfInput, 'onSheet'> & {
  /** Reads a file beside the book (`style.titleFontFile`); none: that file is `unread`. */
  readBookFile?: BookFileSource
}

export interface PaintCoverPdfResult {
  /** Bytes of the PDF file, every chunk together. */
  bytes: number
  /** The front photo when it is gone or unreadable (the cloth shows). */
  skipped: SkippedPhoto[]
  /** The title's own font when it did not load (the title is in the built-in face). */
  titleFont?: FontLoss
}

/** CoverView sizes its text in 848ths of the closed cover's width (kit Fit). */
const COVER_KIT_FIT = 848
/** `--cover-title-ink` and `--cover-ink` (CoverView.css). */
const TITLE_COLOR = '#FFFFFF'
const INK_COLOR = '#E8E6E3'
/** Cover text line height (kit page line-height). */
const LINE_HEIGHT = 1.5
/** Chromium's synthetic italic: x shifts by this per unit of height. */
const OBLIQUE_SKEW = 0.25

/** One cover text in a font: its lines in sheet mm (y down). */
interface CoverText {
  font: TextFont
  color: string
  oblique: boolean
  /** Letter spacing in mm (`Tc`); omitted: none set. */
  tracking?: number
  /** Sheet mm → the lines' mm; omitted: the sheet itself. */
  matrix?: Matrix
  lines: { text: string; x: number; baseline: number }[]
}

/** Title and spine font (CoverView `data-title-font`); the back is `sans`. */
export function titleFace(titleFont: CoverStyle['titleFont']) {
  return {
    family: titleFont === 'sans' ? 'Inter Variable' : 'Lora Variable',
    weight: 400,
    oblique: titleFont === 'serif-italic',
  } as const
}

type TitleFace = ReturnType<typeof titleFace>

/**
 * A person's own title font (`style.titleFontFile`), upright at its one
 * weight. It takes Lora's family slot (`withOwnFont`), which the back's
 * Inter never uses.
 */
const OWN_FACE: TitleFace = {
  family: 'Lora Variable',
  weight: 400,
  oblique: false,
}

const BACK_FACE = { family: 'Inter Variable', weight: 400 } as const

/** A design's back text: the screen's `--font-book` italic, set in the book's serif (Newsreader is not embedded). */
const DESIGN_BACK_FAMILY: TextFont['family'] = 'Lora Variable'

/**
 * Paints the book's cover sheet (`coverGeometry` with `profile`) into a
 * one-page print PDF (Designer cover-pdf §2.5): the cloth over the bleed,
 * the front photo as the canvas places it grown to the bleed, the back,
 * spine and front texts in the book fonts, then with `marks` crop and spine
 * fold marks. The file streams to `onChunk` as the interior does.
 */
export async function paintCoverPdf(
  input: PaintCoverPdfInput,
): Promise<PaintCoverPdfResult> {
  // Loaded on export only: the library stays out of every other chunk.
  const lib: PdfLib = await import('@cantoo/pdf-lib')
  const { book, profile, marks } = input
  const doc = await lib.PDFDocument.create()
  if (book.title !== undefined && book.title !== '') doc.setTitle(book.title)
  const stream = streamPdf(lib, doc.context, input.onChunk)

  const geometry = coverGeometry(profile, book)
  const { design } = book.cover.style
  const { assetId } = book.cover.front
  // `type` (C) has no photo's place: its photo is not printed.
  const { embedded, skipped } = await embedPhotos(
    lib,
    doc,
    stream,
    assetId === undefined || design === 'type' ? [] : [{ assetId }],
    input,
  )
  const photo = embedded.get(assetId)
  const { own, fonts, face, backFamily } = await coverFonts(lib, doc, input)

  const bleedMm = marks ? profile.coverBleedMm : 0
  const { sheetW, sheetH } = geometry
  const boxes = sheetBoxes(sheetW, sheetH, bleedMm, marks)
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
  const sheet = {
    spreadIndex: 0,
    trim: { x: 0, y: 0, width: sheetW, height: sheetH },
  }
  const bleedRect = () =>
    lib.rectangle(
      -bleedMm,
      -bleedMm,
      sheetW + 2 * bleedMm,
      sheetH + 2 * bleedMm,
    )
  const ops: PDFOperator[] = [
    lib.pushGraphicsState(),
    cm(lib, sheetMatrix(sheet, boxes.slugMm)),
    bleedRect(),
    lib.clip(),
    lib.endPath(),
    lib.setFillingRgbColor(...rgb(book.cover.style.backFill)),
    bleedRect(),
    lib.fill(),
  ]
  if (design === undefined) {
    if (photo !== undefined) {
      ops.push(...paintFront(lib, page, geometry, bleedMm, photo, book.cover))
    }
    for (const text of coverTexts(book.cover, geometry, fonts, face)) {
      ops.push(...paintText(lib, page, fonts, text))
    }
  } else {
    const designed = designedCover(
      {
        design,
        cover: book.cover,
        geometry,
        metrics: fonts,
        face,
        backFamily,
        photo:
          photo === undefined
            ? undefined
            : {
                ratio: orientedAspect(
                  photo.width,
                  photo.height,
                  photo.orientation,
                ),
                image: photo,
              },
      },
      bleedMm,
    )
    ops.push(
      ...paintDesigned(lib, page, designed, book.cover, geometry.rects.front),
    )
    for (const text of designedTexts(designed)) {
      ops.push(...paintText(lib, page, fonts, text))
    }
  }
  ops.push(lib.popGraphicsState())
  if (marks) {
    ops.push(
      lib.pushGraphicsState(),
      cm(lib, sheetMatrix(sheet, boxes.slugMm)),
      lib.setLineWidth(CROP_MARK_WIDTH_PT / PT_PER_MM),
      lib.setStrokingGrayscaleColor(0),
      ...coverSheetMarks(geometry, bleedMm).flatMap(({ from, to }) => [
        lib.moveTo(from.x, from.y),
        lib.lineTo(to.x, to.y),
      ]),
      lib.stroke(),
      lib.popGraphicsState(),
    )
  }
  page.pushOperators(...ops)
  // Each font once, with every glyph the page sets; the page streams with it.
  await fonts.embed()

  const bytes = stream.finish()
  return own === undefined || 'font' in own
    ? { bytes, skipped }
    : { bytes, skipped, titleFont: own }
}

/**
 * The cover's fonts: the title's own file when it loads (in Lora's slot), else the book face; the faces and texts
 * the page sets are what it embeds. A design's back italic is Lora, Inter beside an own font.
 */
async function coverFonts(
  lib: PdfLib,
  doc: Awaited<ReturnType<PdfLib['PDFDocument']['create']>>,
  input: PaintCoverPdfInput,
) {
  const { cover } = input.book
  const ownFile = cover.style.titleFontFile
  const own =
    ownFile === undefined
      ? undefined
      : await loadBookFontFile(lib, doc, ownFile.file, input.readBookFile)
  const ownFont = own !== undefined && 'font' in own ? own.font : undefined
  const face =
    ownFont === undefined ? titleFace(cover.style.titleFont) : OWN_FACE
  const backFamily =
    ownFont === undefined ? DESIGN_BACK_FAMILY : BACK_FACE.family
  const { design } = cover.style
  const needs: FontNeed[] =
    design === undefined
      ? fontNeeds(cover, face)
      : [
          titleNeed(designedTitleNeed(design, cover), face),
          ...designedTextNeeds(cover, face, backFamily),
        ]
  const builtIn = await loadPdfFonts(
    lib,
    doc,
    ownFont === undefined
      ? needs
      : needs.filter(({ font }) => font.family !== OWN_FACE.family),
    input.fonts,
  )
  const fonts =
    ownFont === undefined
      ? builtIn
      : withOwnFont(builtIn, OWN_FACE.family, ownFont)
  return { own, fonts, face, backFamily }
}

function titleNeed(
  { weight, text }: { weight: number; text: string },
  face: TitleFace,
): FontNeed {
  return { font: { family: face.family, weight }, text }
}

/**
 * The front photo box B grown by the bleed on its top, outer and bottom
 * edges (B'); the spine-side edge stays on the fold.
 */
function frontBleedBox(box: RectMm, bleedMm: number): RectMm {
  return {
    x: box.x,
    y: box.y - bleedMm,
    width: box.width + bleedMm,
    height: box.height + 2 * bleedMm,
  }
}

function paintFront(
  lib: PdfLib,
  page: PDFPage,
  geometry: CoverGeometry,
  bleedMm: number,
  photo: Embedded,
  cover: Cover,
): PDFOperator[] {
  const { front, frontPhoto } = geometry.rects
  const clip = frontBleedBox(frontPhoto, bleedMm)
  return paintPhoto(lib, page, { box: front, clip, trim: front }, photo, cover)
}

/** Bézier handle of a quarter circle, in radii. */
const KAPPA = 0.5522847498

/** A filled circle about (`x`, `y`). */
function disc(
  lib: PdfLib,
  { x, y, r }: { x: number; y: number; r: number },
): PDFOperator[] {
  const k = KAPPA * r
  return [
    lib.moveTo(x + r, y),
    lib.appendBezierCurve(x + r, y + k, x + k, y + r, x, y + r),
    lib.appendBezierCurve(x - k, y + r, x - r, y + k, x - r, y),
    lib.appendBezierCurve(x - r, y - k, x - k, y - r, x, y - r),
    lib.appendBezierCurve(x + k, y - r, x + r, y - k, x + r, y),
    lib.closePath(),
    lib.fill(),
  ]
}

/** A designed cover: the photo in its box (grown to the open edges), the front's white band, the back's dot. */
function paintDesigned(
  lib: PdfLib,
  page: PDFPage,
  designed: DesignedCover<Embedded>,
  cover: Cover,
  trim: RectMm,
): PDFOperator[] {
  const ops: PDFOperator[] = []
  if (designed.photo !== undefined) {
    const { box, clip, image } = designed.photo
    ops.push(...paintPhoto(lib, page, { box, clip, trim }, image, cover))
  }
  for (const { clip } of designed.bands) {
    ops.push(
      lib.setFillingRgbColor(...rgb(BAND_FILL)),
      lib.rectangle(clip.x, clip.y, clip.width, clip.height),
      lib.fill(),
    )
  }
  const { dot } = designed.back
  ops.push(lib.setFillingRgbColor(...rgb(dot.color)), ...disc(lib, dot))
  return ops
}

/** Where the front photo goes: its place on the board (`box`, as the Cover screen draws it), the area it must cover
 *  (`clip`: the place grown over the wrap and the bleed), the front's trim (the crop's window is the trim's). */
interface PhotoPlace {
  box: RectMm
  clip: RectMm
  trim: RectMm
}

/**
 * The front photo in its place as the Cover screen lays it (`coverCropMove`, `coverPhotoRect`: zoomed, moved and
 * turned), grown about the place's middle to cover `clip` and clipped to it.
 */
function paintPhoto(
  lib: PdfLib,
  page: PDFPage,
  { box, clip, trim }: PhotoPlace,
  photo: Embedded,
  cover: Cover,
): PDFOperator[] {
  const aspect = orientedAspect(photo.width, photo.height, photo.orientation)
  const { crop } = cover.front
  const move =
    crop === undefined ? undefined : coverCropMove(trim, crop, aspect)
  const rect = coverPhotoRect(box, aspect, move, clip)
  // the photo unturned: a quarter turn stands its box on its side
  const odd = rect.turn % 2 === 1
  const width = odd ? rect.height : rect.width
  const height = odd ? rect.width : rect.height
  const name = page.node.newXObject('Image', photo.ref)
  return [
    lib.pushGraphicsState(),
    lib.rectangle(clip.x, clip.y, clip.width, clip.height),
    lib.clip(),
    lib.endPath(),
    cm(
      lib,
      compose(
        translate(rect.x + rect.width / 2, rect.y + rect.height / 2),
        rotate(rect.turn * 90),
        translate(-width / 2, -height / 2),
        imageMatrix(
          { rectMm: { x: 0, y: 0, width, height } },
          photo.orientation,
        ),
      ),
    ),
    lib.drawObject(name),
    lib.popGraphicsState(),
  ]
}

/** Text sizes in mm: CoverView's `100cqw × n / 848` of the closed cover. */
function textSizes(geometry: CoverGeometry) {
  const cqw = geometry.coverW / COVER_KIT_FIT
  return {
    title: 34 * cqw,
    back: 11 * cqw,
    spine: Math.min(12 * cqw, geometry.spine / 2),
  }
}

/** The spine line: one line, cut with "…" past trim height − 2 × safe. */
function spineLength(geometry: CoverGeometry): number {
  return geometry.trimH - 2 * geometry.safe
}

/** Faces and text the page sets: what the PDF embeds. */
function fontNeeds(cover: Cover, face: TitleFace): FontNeed[] {
  const spine = cover.spine.text === '' ? '' : `${cover.spine.text}…`
  return [
    { font: face, text: cover.front.text },
    { font: face, text: spine },
    { font: BACK_FACE, text: cover.back.text },
  ]
}

/**
 * A designed cover's back text, spine and title as the Cover screen sets them (`designedCover`): the spine reads
 * down from under its top edge on every design, as the screen's does; empty texts drop out.
 */
function designedTexts(designed: DesignedCover<Embedded>): CoverText[] {
  const { back, spine, title } = designed
  const texts: CoverText[] = []
  if (back.text !== undefined) texts.push(back.text)
  if (spine !== undefined) {
    texts.push({
      font: spine.font,
      color: spine.color,
      oblique: spine.oblique,
      tracking: spine.tracking,
      matrix: compose(translate(spine.x, spine.y), rotate(90)),
      lines: [{ text: spine.text, x: 0, baseline: spine.baseline }],
    })
  }
  if (title !== undefined) {
    texts.push({
      font: title.font,
      color: title.color,
      oblique: title.oblique,
      tracking: title.tracking,
      lines: title.lines,
    })
  }
  return texts
}

/** Back, spine and front title as CoverView sets them (a cover with no design, R4); empty texts drop out. */
function coverTexts(
  cover: Cover,
  geometry: CoverGeometry,
  fonts: PdfFonts,
  face: TitleFace,
): CoverText[] {
  const { trimW, trimH, wrap, rects } = geometry
  const sizes = textSizes(geometry)
  const lineOf = (font: TextFont) => {
    const height = font.sizeMm * LINE_HEIGHT
    const top = baselineOffset(height, fonts.ascent(font), fonts.descent(font))
    return { height, top }
  }
  const texts: CoverText[] = []

  if (cover.back.text !== '') {
    const font = { ...BACK_FACE, sizeMm: sizes.back }
    const line = lineOf(font)
    const lines = breakTextLines(
      (text) => fonts.width(text, font),
      cover.back.text,
      0.76 * trimW,
    )
    // The last line box ends at 90 % of the trim height.
    const top = wrap + 0.9 * trimH - lines.length * line.height
    texts.push({
      font,
      color: INK_COLOR,
      oblique: false,
      lines: lines.map((text, index) => ({
        text,
        x: wrap + 0.12 * trimW,
        baseline: top + index * line.height + line.top,
      })),
    })
  }

  if (cover.spine.text !== '') {
    const font = {
      family: face.family,
      weight: face.weight,
      sizeMm: sizes.spine,
    }
    const line = lineOf(font)
    const measure = (text: string) => fonts.width(text, font)
    const text = ellipsize(measure, cover.spine.text, spineLength(geometry))
    const turn = cover.style.spineDirection === 'bottom-to-top' ? -90 : 90
    texts.push({
      font,
      color: INK_COLOR,
      oblique: face.oblique,
      matrix: compose(
        translate(rects.spine.x + geometry.spine / 2, wrap + trimH / 2),
        rotate(turn),
      ),
      lines: [
        {
          text,
          x: -measure(text) / 2,
          baseline: line.top - line.height / 2,
        },
      ],
    })
  }

  if (cover.front.text !== '') {
    const font = {
      family: face.family,
      weight: face.weight,
      sizeMm: sizes.title,
    }
    const line = lineOf(font)
    const top = wrap + 0.09 * trimH
    texts.push({
      font,
      color: TITLE_COLOR,
      oblique: face.oblique,
      lines: breakTextLines(
        (text) => fonts.width(text, font),
        cover.front.text,
        0.8 * trimW,
      ).map((text, index) => ({
        text,
        x: rects.front.x + 0.1 * trimW,
        baseline: top + index * line.height + line.top,
      })),
    })
  }
  return texts
}

/**
 * A cover text's lines; an oblique one is sheared about each baseline as
 * Chromium synthesises italic from an upright face.
 */
function paintText(
  lib: PdfLib,
  page: PDFPage,
  fonts: PdfFonts,
  text: CoverText,
): PDFOperator[] {
  const ops = [lib.pushGraphicsState()]
  if (text.matrix !== undefined) ops.push(cm(lib, text.matrix))
  ops.push(lib.setFillingRgbColor(...rgb(text.color)))
  if (text.tracking !== undefined) {
    ops.push(lib.setCharacterSpacing(text.tracking))
  }
  for (const line of text.lines) {
    if (line.text === '') continue
    const show = fonts.show(page, text.font, line.text, line.x, line.baseline)
    ops.push(
      ...(text.oblique
        ? [
            lib.pushGraphicsState(),
            cm(lib, [1, 0, -OBLIQUE_SKEW, 1, OBLIQUE_SKEW * line.baseline, 0]),
            ...show,
            lib.popGraphicsState(),
          ]
        : show),
    )
  }
  ops.push(lib.popGraphicsState())
  return ops
}
