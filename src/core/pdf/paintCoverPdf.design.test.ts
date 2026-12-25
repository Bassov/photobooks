import { PDFDocument } from '@cantoo/pdf-lib'
import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultCover } from '../cover'
import {
  type CoverBox,
  type CoverDesign,
  coverFront,
  titleInk,
} from '../coverDesign'
import { INK, lightOn, luminance, stampOn } from '../coverTone'
import { genericPrintProfile } from '../print/genericProfile'
import { type Book, type Cover, COVER_DESIGNS } from '../schema'
import { colorJpeg } from '../testing/colorFixtures'
import { makeBook, makeSpread } from '../testing/fixtures'
import { paintCoverPdf } from './paintCoverPdf'
import { pdfChunks } from './pdfChunks.test-helpers'
import { bookFontFiles, pageContent, pageLines } from './pdfText.test-helpers'

/** A5 (148 × 210 mm) with 20 pages: Generic spine 12 mm, sheet 338 × 240 mm. */
function a5Book(cover: Partial<Cover> = {}, assets: Book['assets'] = {}) {
  return makeBook({
    title: 'Summer',
    settings: { trim: { widthMm: 148, heightMm: 210 } },
    spreads: Array.from({ length: 11 }, (_, index) =>
      makeSpread({ id: `s${String(index)}`, frames: [] }),
    ),
    assets,
    cover: { ...defaultCover('Summer'), ...cover },
  })
}

async function paintBytes(
  book: Book,
  marks: boolean,
  photos: Record<string, Uint8Array> = {},
) {
  const sink = pdfChunks()
  await paintCoverPdf({
    book,
    profile: genericPrintProfile(),
    photos: (assetId) => Promise.resolve(photos[assetId]),
    fonts: bookFontFiles,
    marks,
    onChunk: sink.onChunk,
  })
  return sink.bytes()
}

const sha = (bytes: Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex')

async function paintDoc(
  book: Book,
  marks: boolean,
  photos: Record<string, Uint8Array> = {},
) {
  const doc = await PDFDocument.load(await paintBytes(book, marks, photos))
  const [page] = doc.getPages()
  if (page === undefined) throw new Error('no page')
  return { content: pageContent(doc, page), lines: pageLines(doc, page) }
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

const NUM = String.raw`(-?[\d.]+)`
const rectOf = (m: RegExpMatchArray): Rect => ({
  x: Number(m[1]),
  y: Number(m[2]),
  width: Number(m[3]),
  height: Number(m[4]),
})

/** Every `x y w h re W n` clip, in sheet mm. */
function clips(content: string): Rect[] {
  return [
    ...content.matchAll(
      new RegExp(`${NUM} ${NUM} ${NUM} ${NUM} re\\s+W\\s+n`, 'g'),
    ),
  ].map(rectOf)
}

/** The rects filled white (`1 1 1 rg … re f`): the bands. */
function whiteFills(content: string): Rect[] {
  return [
    ...content.matchAll(
      new RegExp(`\\b1 1 1 rg\\s+${NUM} ${NUM} ${NUM} ${NUM} re\\s+f\\b`, 'g'),
    ),
  ].map(rectOf)
}

/** Each `BT … ET`: its size and the first run's left end and baseline (sheet mm). */
function textRuns(content: string) {
  return [...content.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)].map(([, body]) => {
    const tf = new RegExp(`${NUM} Tf`).exec(body ?? '')
    const tm = new RegExp(`1 0 0 -1 ${NUM} ${NUM} Tm`).exec(body ?? '')
    return { size: Number(tf?.[1]), x: Number(tm?.[1]), y: Number(tm?.[2]) }
  })
}

/** The fill colour set last before the first text object. */
function inkBeforeText(content: string): number[] {
  const head = content.slice(0, content.search(/\bBT\b/))
  const fills = [...head.matchAll(new RegExp(`${NUM} ${NUM} ${NUM} rg`, 'g'))]
  return (fills.at(-1)?.slice(1) ?? []).map(Number)
}

const channels = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)

function meet(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  }
}

/** A box of `coverFront` (fractions of `board`) in sheet mm. */
function boxMm(board: Rect, box: CoverBox): Rect {
  return {
    x: board.x + box.x * board.width,
    y: board.y + box.y * board.height,
    width: box.w * board.width,
    height: box.h * board.height,
  }
}

const HALF_MM = 0.5

/** The same count of rects, each side within 0.5 mm of its twin. */
function expectRects(actual: Rect[], expected: Rect[]) {
  expect(actual).toHaveLength(expected.length)
  const sides = (rects: Rect[]) =>
    rects.flatMap(({ x, y, width, height }) => [x, y, width, height])
  const want = sides(expected)
  sides(actual).forEach((value, index) => {
    expect(Math.abs(value - (want[index] ?? NaN))).toBeLessThan(HALF_MM)
  })
}

/** A5 Generic, 20 pages: the boards on the sheet (wrap 15, spine 12). */
const FRONT: Rect = { x: 175, y: 15, width: 148, height: 210 }
const BACK: Rect = { x: 15, y: 15, width: 148, height: 210 }
const ASPECT = 148 / 210
/** `colorJpeg`'s SOF: 40 × 30. */
const PHOTO_RATIO = 4 / 3
const TITLE = 'Summer by the sea'

function designed(design: CoverDesign, backFill = '#3e3c3b', photo = true) {
  return a5Book(
    {
      style: { ...defaultCover('').style, design, backFill },
      front: {
        text: TITLE,
        ...(photo ? { assetId: 'p1' } : {}),
      },
      spine: { text: '' },
      back: { text: '' },
    },
    photo ? { p1: {} } : {},
  )
}

describe('paintCoverPdf with a design', () => {
  it.each(COVER_DESIGNS)(
    '%s: the photo, band and title boxes are coverFront’s within 0.5 mm (F1)',
    async (design) => {
      const { content, lines } = await paintDoc(designed(design), true, {
        p1: colorJpeg('front'),
      })
      const runs = textRuns(content)
      const front = coverFront(design, {
        title: TITLE,
        aspect: ASPECT,
        photoRatio: PHOTO_RATIO,
        wrappedLines: runs.length,
      })

      // Photo: its clip on the front board is the design's photo box
      // (after the bleed clip); `type` has none and prints no photo.
      const photos = [front.photo].filter((box) => box !== undefined)
      expect(/ Do\b/.test(content)).toBe(photos.length === 1)
      expectRects(
        clips(content)
          .slice(1)
          .map((clip) => meet(clip, FRONT)),
        photos.map((box) => boxMm(FRONT, box)),
      )

      // Bands: white on the front board only; the back is the cloth.
      expectRects(
        whiteFills(content).map((fill) => meet(fill, FRONT)),
        [front.band]
          .filter((box) => box !== undefined)
          .map((box) => boxMm(FRONT, box)),
      )
      for (const fill of whiteFills(content)) {
        expect(meet(fill, BACK).width).toBeLessThanOrEqual(0)
      }

      // Title: its size, its lines inside its box, start-set on its left edge.
      const { title } = front
      const box = boxMm(FRONT, title.box)
      const sizeMm = title.size * FRONT.width
      const lineMm = title.lineHeight * sizeMm
      expect(lines.join(' ')).toBe(title.upper ? TITLE.toUpperCase() : TITLE)
      for (const [index, run] of runs.entries()) {
        expect(run.size).toBeCloseTo(sizeMm, 6)
        expect(run.x).toBeGreaterThan(box.x - HALF_MM)
        expect(run.x).toBeLessThan(box.x + box.width + HALF_MM)
        expect(run.y - (runs[0]?.y ?? NaN)).toBeCloseTo(index * lineMm, 6)
        // Start-set on the box's left edge; centred lines sit inside it.
        expect(Math.abs(run.x - box.x) < HALF_MM).toBe(title.align === 'start')
      }
      const first = runs[0]?.y ?? NaN
      const last = runs.at(-1)?.y ?? NaN
      expect(first).toBeGreaterThan(box.y)
      expect(first).toBeLessThan(box.y + lineMm + HALF_MM)
      expect(last).toBeLessThan(box.y + box.height + HALF_MM)
      expect(last).toBeGreaterThan(box.y + box.height - lineMm - HALF_MM)
      // Tracking as the design's letter spacing.
      const tc = /(-?[\d.]+) Tc/.exec(content)
      expect(Number(tc?.[1])).toBeCloseTo(title.tracking * sizeMm, 4)
    },
  )

  it.each([
    ['dark', '#1d1d1f'],
    ['light', '#eee6df'],
  ])(
    'inks the title on a %s cloth as the screen does (F2)',
    async (_, cloth) => {
      for (const design of COVER_DESIGNS) {
        const { content } = await paintDoc(designed(design, cloth), false, {
          p1: colorJpeg('front'),
        })
        const ink = titleInk(design, cloth, 'white')
        inkBeforeText(content).forEach((value, index) => {
          expect(value).toBeCloseTo(channels(ink)[index] ?? NaN, 3)
        })
      }
      // Stamped on the cloth: light on a dark one, dark on a light one.
      const stamp = titleInk('type', cloth, undefined)
      expect(luminance(stamp) > luminance(cloth)).toBe(lightOn(cloth))
      // A missing photo leaves the cloth: the photo design's title goes ink.
      const bare = await paintDoc(designed('photo', cloth, false), false)
      inkBeforeText(bare.content).forEach((value, index) => {
        expect(value).toBeCloseTo(channels(INK)[index] ?? NaN, 3)
      })
    },
  )

  it('prints no photo for type, so a gone one is not reported', async () => {
    const sink = pdfChunks()
    const result = await paintCoverPdf({
      book: a5Book(
        {
          style: { ...defaultCover('').style, design: 'type' },
          front: { text: 'Lake', assetId: 'gone' },
        },
        { gone: {} },
      ),
      profile: genericPrintProfile(),
      photos: () => Promise.resolve(undefined),
      fonts: bookFontFiles,
      marks: false,
      onChunk: sink.onChunk,
    })
    expect(result.skipped).toEqual([])
    const photo = await paintCoverPdf({
      book: a5Book(
        {
          style: { ...defaultCover('').style, design: 'band' },
          front: { text: 'Lake', assetId: 'gone' },
        },
        { gone: {} },
      ),
      profile: genericPrintProfile(),
      photos: () => Promise.resolve(undefined),
      fonts: bookFontFiles,
      marks: false,
      onChunk: pdfChunks().onChunk,
    })
    expect(photo.skipped).toEqual([{ assetId: 'gone', reason: 'missing' }])
  })

  it('paints the band design’s back as the screen: the cloth, the yellow dot, the back text 42 % down, centred', async () => {
    const cloth = '#3e3c3b'
    const book = a5Book(
      {
        style: { ...defaultCover('').style, design: 'band', backFill: cloth },
        front: { text: 'Trip', assetId: 'p1' },
        spine: { text: 'Trip' },
        back: { text: 'Trip' },
      },
      { p1: {} },
    )
    const { content, lines } = await paintDoc(book, true, {
      p1: colorJpeg('front'),
    })
    // nothing white on the back board, the cloth under the whole sheet
    for (const fill of whiteFills(content)) {
      expect(meet(fill, BACK).width).toBeLessThanOrEqual(0)
    }
    // the dot: yellow, its rightmost point r right of the back's middle, its foot 11 % − 1 % of the width up
    const r = 0.01 * 148
    const dot =
      /1 0\.8313\d* 0 rg\s+((?:-?[\d.]+ -?[\d.]+ m)(?:\s+(?:-?[\d.]+ ){6}c){4})\s+h\s+f/.exec(
        content,
      )
    const path = (dot?.[1] ?? '').split(/\s+/).filter((t) => !/^[mc]$/.test(t))
    // its middle: across the back's, the foot (1 cqw = r under 11 cqh) less r; four quarter arcs round it
    const cx = 15 + 74
    const cy = 225 - (0.11 * 210 - r) - r
    const k = 0.5522847498 * r
    const want = [
      [r, 0],
      [r, k],
      [k, r],
      [0, r],
      [-k, r],
      [-r, k],
      [-r, 0],
      [-r, -k],
      [-k, -r],
      [0, -r],
      [k, -r],
      [r, -k],
      [r, 0],
    ].flatMap(([dx = 0, dy = 0]) => [cx + dx, cy + dy])
    expect(path).toHaveLength(want.length)
    path.forEach((value, index) => {
      expect(Number(value)).toBeCloseTo(want[index] ?? NaN, 4)
    })
    // the texts: the back's, the spine's capitals, the title
    expect(lines).toEqual(['Trip', 'TRIP', 'Trip'])
    const [back] = textRuns(content)
    const size = (4.2 / 133) * 148
    expect(back?.size).toBeCloseTo(size, 6)
    expect(back?.y).toBeGreaterThan(15 + 0.42 * 210)
    expect(back?.y).toBeLessThan(15 + 0.42 * 210 + 1.45 * size)
    // centred: as far from the back's middle on the left as the run is half wide (under 10 mm for 'Trip')
    expect(back?.x).toBeLessThan(15 + 74)
    expect(back?.x).toBeGreaterThan(15 + 74 - 10)
  })

  it('marks the closed cover’s edges with the wrap’s folds as well as the sheet’s crop', async () => {
    const { content } = await paintDoc(designed('band'), true)
    const strokes = content.slice(content.lastIndexOf(' w'))
    const xs = [...strokes.matchAll(new RegExp(`${NUM} ${NUM} m`, 'g'))].map(
      ([, x, y]) => [Number(x), Number(y)],
    )
    // the folds above the sheet at the boards' outer edges and the spine's: 15, 163, 175, 323 (308 mm closed)
    const above = xs.filter(([, y]) => (y ?? 0) < 0).map(([x]) => x)
    expect(new Set(above)).toEqual(new Set([0, 15, 163, 175, 323, 338]))
    // beside it at the boards' top and bottom: 15 and 225 (210 mm)
    const beside = xs.filter(([x]) => (x ?? 0) < 0).map(([, y]) => y)
    expect(new Set(beside)).toEqual(new Set([0, 15, 225, 240]))
  })

  it('holds a spine text longer than the spine inside its length (F3)', async () => {
    const long = 'A very long spine title '.repeat(12).trim()
    const book = a5Book({
      style: { ...defaultCover('').style, design: 'type', backFill: '#1d1d1f' },
      front: { text: '' },
      back: { text: '' },
      spine: { text: long },
    })
    const { content, lines } = await paintDoc(book, false)
    const [spine = ''] = lines
    expect(spine.endsWith('…')).toBe(true)
    expect(long.toUpperCase().startsWith(spine.slice(0, -1))).toBe(true)
    // Cut at the floor: 11 kit px of the 848 px closed cover (308 mm).
    const [run] = textRuns(content)
    expect(run?.size).toBeCloseTo((11 * 308) / 848, 6)
    // Read down from 5 % under the spine's top (the screen's), not centred.
    expect(run?.x).toBe(0)
    const turned = new RegExp(
      `\\S+ 1 -1 \\S+ ${NUM} ${NUM} cm\\s+(?:${NUM} ){3}rg\\s+${NUM} Tc`,
    ).exec(content)
    expect(Number(turned?.[1])).toBeCloseTo(163 + 6, 4)
    expect(Number(turned?.[2])).toBeCloseTo(15 + 0.05 * 210, 4)
    expect(Number(turned?.[4])).toBeCloseTo(0.12 * (run?.size ?? NaN), 4)
    expect(inkBeforeText(content).map((v) => v.toFixed(3))).toEqual(
      channels(stampOn('#1d1d1f')).map((v) => v.toFixed(3)),
    )
  })
})

describe('paintCoverPdf with no design (R4)', () => {
  beforeEach(() => {
    // The file's dates and the font subset tags: fixed, so bytes compare.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-14T00:00:00Z'))
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('paints the bytes main painted (F4)', async () => {
    const book = a5Book(
      {
        front: { assetId: 'p1', text: 'Summer by the sea' },
        spine: { text: 'Summer 2026' },
        back: { text: 'Printed in Riga' },
      },
      { p1: {} },
    )
    const bytes = await paintBytes(book, true, { p1: colorJpeg('front') })
    // Painted by main's `paintCoverPdf` (20de3f56) under the same clock and random; since
    // cover-print-follows-screen with the photo laid as the Cover screen lays it (the trim's middle, not 45 %);
    // since cover-pdf-back-band with the wrap's fold marks round the closed cover (the page is otherwise main's:
    // with those marks off it paints 583dfc40…).
    expect(sha(bytes)).toBe(
      '0036030ef5189aab1f6f7c26db577fdcc5e48a9a0d0b736007ab14a91ad1b5dd',
    )
  })
})
