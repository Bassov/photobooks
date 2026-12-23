import { PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, it } from 'vitest'
import { coverFront, type Book, type CoverDesign } from '../../core'
import { defaultCover } from '../../core/cover'
import { paintCoverPdf } from '../../core/pdf/paintCoverPdf'
import { pdfChunks } from '../../core/pdf/pdfChunks.test-helpers'
import { bookFontFiles, pageContent } from '../../core/pdf/pdfText.test-helpers'
import { coverGeometry } from '../../core/print/coverGeometry'
import { genericPrintProfile } from '../../core/print/genericProfile'
import type { RectMm } from '../../core/geometry/types'
import { colorJpeg } from '../../core/testing/colorFixtures'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import type { CoverCrop } from '../kitCover'
import { coverOf } from './coverModel'

// cover-print-follows-screen: the cover PDF lays the front photo as the Cover screen does. The screen's side is the
// kit's CSS (`CoverFaceView`'s `Photo`: `object-fit: cover` about the middle of the place turned by the crop's
// quarter turns, `rotate`, then the crop span's `translate(x %, y %) scale(zoom)` about the place's middle) on the
// crop `coverOf` hands the kit; the print's is the photo's `cm` in the painted page. With no wrap and no marks the
// photo grows over nothing, so every image point lands on the same sheet point.

/** The JPEG fixture is 40 × 30 px. */
const PHOTO = { widthPx: 40, heightPx: 30 }
const RATIO = 40 / 30
const ZOOMS = [1, 1.5, 2, 3]
const CENTRES = [
  { x: 0.5, y: 0.5 },
  { x: 0.25, y: 0.5 },
  { x: 0.3, y: 0.7 },
  { x: 0.8, y: 0.15 },
]
const TURNS = [0, 1, 2, 3]
/** Image points (fractions of the raw photo, y down) whose sheet points are compared. */
const POINTS = [
  { u: 0, v: 0 },
  { u: 1, v: 0 },
  { u: 0, v: 1 },
  { u: 0.3, v: 0.6 },
]
/** mm: the page's numbers are written rounded. */
const NEAR_MM = 0.01

type Crop = NonNullable<Book['cover']['front']['crop']>

/** A5 with 20 pages, the front photo cropped by `crop`, the cover in `design` (none: no design saved). */
function bookOf(crop: Crop | undefined, design?: CoverDesign): Book {
  const cover = defaultCover('')
  return makeBook({
    settings: { trim: { widthMm: 148, heightMm: 210 } },
    spreads: Array.from({ length: 11 }, (_, index) =>
      makeSpread({ id: `s${String(index)}`, frames: [] }),
    ),
    assets: { a: PHOTO },
    cover: {
      ...cover,
      style: {
        ...cover.style,
        ...(design === undefined ? {} : { design }),
      },
      front: {
        text: '',
        assetId: 'a',
        ...(crop === undefined ? {} : { crop }),
      },
    },
  })
}

/** Generic with no wrap: the place is all the photo covers (no marks: no bleed either). */
const PROFILE = { ...genericPrintProfile(), coverWrapMm: 0 }

/** The front photo's `cm` in the painted page: image space (unit square, y up) → sheet mm. */
async function printedMatrix(book: Book): Promise<number[]> {
  const sink = pdfChunks()
  await paintCoverPdf({
    book,
    profile: PROFILE,
    photos: () => Promise.resolve(colorJpeg('front')),
    fonts: bookFontFiles,
    marks: false,
    onChunk: sink.onChunk,
  })
  const doc = await PDFDocument.load(sink.bytes())
  const [page] = doc.getPages()
  if (page === undefined) throw new Error('no page')
  const cm = /((?:-?[\d.e-]+ ){6})cm\s+\/\S+ Do/.exec(pageContent(doc, page))
  if (cm?.[1] === undefined) throw new Error('no photo cm')
  return cm[1].trim().split(' ').map(Number)
}

/** The place the screen lays the photo in, on the sheet: the trim front, or the design's photo box on it. */
function placeOf(book: Book, design?: CoverDesign): RectMm {
  const board = coverGeometry(PROFILE, book).rects.front
  if (design === undefined) return board
  const { trimW, trimH } = coverGeometry(PROFILE, book)
  const box = coverFront(design, {
    title: '',
    aspect: trimW / trimH,
    photoRatio: RATIO,
  }).photo
  if (box === undefined) throw new Error('no photo box')
  return {
    x: board.x + box.x * board.width,
    y: board.y + box.y * board.height,
    width: box.w * board.width,
    height: box.h * board.height,
  }
}

/** The kit's CSS: image point (u, v) → sheet mm for the crop the screen is given. */
function shown(
  place: RectMm,
  crop: CoverCrop | undefined,
  { u, v }: { u: number; v: number },
) {
  const turn = (crop?.turn ?? 0) % 4
  const [w, h] =
    turn % 2 === 1 ? [place.height, place.width] : [place.width, place.height]
  // object-fit: cover, object-position 50 % 50 %
  const drawnH = Math.max(w / RATIO, h)
  let x = (u - 0.5) * drawnH * RATIO
  let y = (v - 0.5) * drawnH
  // `rotate: N × 90deg` about the box's middle: clockwise on the y-down screen
  for (let q = 0; q < turn; q += 1) [x, y] = [-y, x]
  // the crop's scale (destructured: the tree's T3 reads a dotted zoom as the interface's size)
  const { zoom = 100, x: dx = 0, y: dy = 0 } = crop ?? {}
  const scale = zoom / 100
  return {
    x: place.x + place.width / 2 + dx * place.width + scale * x,
    y: place.y + place.height / 2 + dy * place.height + scale * y,
  }
}

/** The print: image point (u, v) through the photo's `cm` (PDF image space has y up). */
function printed(
  [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0]: number[],
  { u, v }: { u: number; v: number },
) {
  const w = 1 - v
  return { x: a * u + c * w + e, y: b * u + d * w + f }
}

const CASES = ZOOMS.flatMap((zoom) =>
  CENTRES.flatMap((center) =>
    TURNS.map((quarterTurns) => ({
      zoom,
      center,
      ...(quarterTurns === 0 ? {} : { quarterTurns }),
    })),
  ),
)

describe('the cover PDF lays the front photo as the Cover screen', () => {
  for (const design of [undefined, 'photo', 'band'] as const) {
    it(`over ${String(CASES.length)} zooms × centres × turns, ${design ?? 'no design'}`, async () => {
      for (const crop of [undefined, ...CASES]) {
        const book = bookOf(crop, design)
        const place = placeOf(book, design)
        const kit = coverOf(book, { src: 'blob:a', missing: false }).crop
        const cm = await printedMatrix(book)
        for (const point of POINTS) {
          const want = shown(place, kit, point)
          const got = printed(cm, point)
          const where = `${JSON.stringify(crop)} at ${JSON.stringify(point)}`
          expect(Math.abs(got.x - want.x), where).toBeLessThan(NEAR_MM)
          expect(Math.abs(got.y - want.y), where).toBeLessThan(NEAR_MM)
        }
      }
    })
  }
})
