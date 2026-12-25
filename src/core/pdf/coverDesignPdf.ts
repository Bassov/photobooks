import { COVER_WHITE, COVER_YELLOW } from '../cover'
import {
  BARE_PLATE_RATIO,
  COVER_SPINE_SET,
  type CoverBox,
  type CoverDesign,
  coverBack,
  coverFront,
  fitSpine,
  titleInk,
} from '../coverDesign'
import { mixHex, stampOn } from '../coverTone'
import type { RectMm } from '../geometry/types'
import type { CoverGeometry } from '../print/coverGeometry'
import type { Cover } from '../schema'
import {
  baselineOffset,
  breakTextLines,
  type TextFont,
  type TextMetrics,
} from './textLayout'

/**
 * A designed cover on the sheet (Spec rd-prod-w5 P35p): `coverFront`'s
 * fractions of the front board in sheet mm (y down), the title set as the
 * kit's face sets it, the spine by the core's `fitSpine`. The print and the
 * screen read the same rules; only the book's font metrics are the PDF's.
 */

/** CoverView's closed cover in kit px (`COVER_KIT_FIT`): the spine rule's px. */
export const COVER_KIT_PX = 848

/** Bands are the page's white (`.pk-cover-D`, `--page`). */
export const BAND_FILL = COVER_WHITE

/** The outer edge of a board: the back's is its left, the front's its right. */
type Outer = 'left' | 'right'

/** A box placed on a board, and the box it paints to: grown over the wrap and the bleed on the board's open edges. */
interface PlacedBox {
  /** The design's box on the trim. */
  box: RectMm
  /** `box` grown by the wrap on each edge that lies on the board's top, bottom or outer edge. */
  wrapped: RectMm
  /** `wrapped` grown by the bleed on the same edges: what the paint is clipped to. */
  clip: RectMm
}

interface DesignedLine {
  text: string
  x: number
  baseline: number
}

interface DesignedTitle {
  font: TextFont
  oblique: boolean
  color: string
  /** Letter spacing, mm (PDF `Tc`). */
  tracking: number
  /** The title's room on the sheet (`coverFront`'s `title.box`). */
  box: RectMm
  lines: DesignedLine[]
}

interface DesignedSpine {
  font: TextFont
  oblique: boolean
  color: string
  /** Letter spacing, mm (PDF `Tc`). */
  tracking: number
  /** The text as set: in capitals, whole or cut with `…`. */
  text: string
  /** Where the run starts on the sheet: across the spine's middle, under its top edge; it reads down. */
  x: number
  y: number
  /** The baseline across the run (mm from the spine's middle, toward the back): the line box is centred. */
  baseline: number
}

/** The back's text: centred lines in the stamp, the book face's italic. */
interface DesignedBackText {
  font: TextFont
  oblique: boolean
  color: string
  lines: DesignedLine[]
}

/** The maker's dot on the back: its middle and radius in sheet mm, its colour on the cloth. */
interface DesignedDot {
  x: number
  y: number
  r: number
  color: string
}

interface DesignedBack {
  text: DesignedBackText | undefined
  dot: DesignedDot
}

/** The front photo as the painter has it: its oriented width over height and the image itself. */
interface DesignedPhoto<P> {
  ratio: number
  image: P
}

export interface DesignedCover<P> {
  design: CoverDesign
  /** The photo in its place; none for `type` or with no photo. */
  photo: (PlacedBox & { image: P }) | undefined
  bands: PlacedBox[]
  title: DesignedTitle | undefined
  spine: DesignedSpine | undefined
  back: DesignedBack
}

export interface DesignedCoverInput<P> {
  design: CoverDesign
  cover: Cover
  geometry: CoverGeometry
  metrics: TextMetrics
  /** The title's face (D9: the book's, never the design's); the spine is set in it too. */
  face: { family: TextFont['family']; oblique: boolean }
  /** The back text's family, set in italic (the screen's book face). */
  backFamily: TextFont['family']
  /** The front photo when it is painted. */
  photo: DesignedPhoto<P> | undefined
}

function onBoard(board: RectMm, b: CoverBox): RectMm {
  return {
    x: board.x + b.x * board.width,
    y: board.y + b.y * board.height,
    width: b.w * board.width,
    height: b.h * board.height,
  }
}

/** `box` grown by `by` on its top, bottom and outer edges where they lie on the board's. */
function grow(b: CoverBox, box: RectMm, outer: Outer, by: number): RectMm {
  const top = b.y === 0 ? by : 0
  const bottom = b.y + b.h === 1 ? by : 0
  const left = outer === 'left' && b.x === 0 ? by : 0
  const right = outer === 'right' && b.x + b.w === 1 ? by : 0
  return {
    x: box.x - left,
    y: box.y - top,
    width: box.width + left + right,
    height: box.height + top + bottom,
  }
}

/** `b` on `board`, grown over `wrap` and then `bleed` where it meets the board's open edges. */
export function placeBox(
  board: RectMm,
  b: CoverBox,
  outer: Outer,
  wrap: number,
  bleed: number,
): PlacedBox {
  const box = onBoard(board, b)
  return {
    box,
    wrapped: grow(b, box, outer, wrap),
    clip: grow(b, box, outer, wrap + bleed),
  }
}

/**
 * Lines of `text` inside `width` as `text-wrap: balance` sets them: the
 * greedy line count at the narrowest width that still holds it, which is the
 * run of some words and no less than the widest word.
 */
export function balancedLines(
  measure: (text: string) => number,
  text: string,
  width: number,
): string[] {
  const count = breakTextLines(measure, text, width).length
  const words = text.split(/[ \n]+/)
  const runs = words.flatMap((_, start) =>
    words
      .slice(start)
      .map((__, end) => measure(words.slice(start, start + end + 1).join(' '))),
  )
  // Never narrower than a word: balance moves breaks, it does not cut words.
  const widestWord = Math.max(...words.map(measure))
  const narrowest = runs
    .sort((a, b) => a - b)
    .find(
      (run) =>
        run >= widestWord && breakTextLines(measure, text, run).length <= count,
    )
  return breakTextLines(measure, text, narrowest ?? width)
}

/** `coverFront` of the book's front board with the title set in `wrappedLines`. */
function frontOf<P>(input: DesignedCoverInput<P>, wrappedLines: number) {
  const { trimW, trimH } = input.geometry
  return coverFront(input.design, {
    title: input.cover.front.text,
    aspect: trimW / trimH,
    photoRatio: input.photo?.ratio ?? BARE_PLATE_RATIO,
    wrappedLines,
  })
}

function designedTitle<P>(
  input: DesignedCoverInput<P>,
): DesignedTitle | undefined {
  const { design, cover, geometry, metrics, face, photo } = input
  const title = cover.front.text
  if (title.trim() === '') return undefined
  const { trimW, rects } = geometry
  // Size, face and room do not hang on the line count; the box's height does.
  const first = frontOf(input, 1).title
  const font: TextFont = {
    family: face.family,
    weight: first.weight,
    sizeMm: first.size * trimW,
  }
  const tracking = first.tracking * font.sizeMm
  const measure = (text: string) =>
    metrics.width(text, font) + tracking * Array.from(text).length
  // Only `photo` sets upper case, and it wraps.
  const lines = first.wrap
    ? balancedLines(
        measure,
        first.upper ? title.toUpperCase() : title,
        first.box.w * trimW,
      )
    : first.lines
  const set = frontOf(input, lines.length).title
  const box = onBoard(rects.front, set.box)
  const lineHeight = set.lineHeight * font.sizeMm
  const top = baselineOffset(
    lineHeight,
    metrics.ascent(font),
    metrics.descent(font),
  )
  return {
    font,
    oblique: face.oblique,
    color: titleInk(
      design,
      cover.style.backFill,
      photo === undefined ? undefined : 'white',
    ),
    tracking,
    box,
    lines: lines.map((text, index) => ({
      text,
      x:
        set.align === 'center'
          ? box.x + (box.width - measure(text)) / 2
          : box.x,
      baseline: box.y + index * lineHeight + top,
    })),
  }
}

function designedSpine<P>(
  input: DesignedCoverInput<P>,
): DesignedSpine | undefined {
  const { cover, geometry, metrics, face } = input
  if (cover.spine.text === '') return undefined
  const px = COVER_KIT_PX / geometry.coverW
  const font = (size: number): TextFont => ({
    family: face.family,
    weight: COVER_SPINE_SET.weight,
    sizeMm: size / px,
  })
  // The screen's run: the glyphs and the spacing after each, the last too.
  const run = (text: string, size: number) =>
    (metrics.width(text, font(size)) +
      COVER_SPINE_SET.tracking * (size / px) * Array.from(text).length) *
    px
  const set = fitSpine(
    spineCaps(cover.spine.text),
    {
      spine: geometry.spine * px,
      face: geometry.trimW * px,
      height: geometry.trimH * px,
    },
    run,
  )
  const spineFont = font(set.size)
  const size = spineFont.sizeMm
  const { spine } = geometry.rects
  // line height 1: the line box is the size, centred across the spine
  const over = baselineOffset(
    size,
    metrics.ascent(spineFont),
    metrics.descent(spineFont),
  )
  return {
    font: spineFont,
    oblique: face.oblique,
    color: stampOn(cover.style.backFill),
    tracking: COVER_SPINE_SET.tracking * size,
    text: set.text,
    x: spine.x + spine.width / 2,
    y: spine.y + COVER_SPINE_SET.top * spine.height,
    baseline: over - size / 2,
  }
}

/** The spine's text in capitals (`text-transform: uppercase`). */
function spineCaps(text: string): string {
  return text.toUpperCase()
}

/** The back as the kit's face draws it (`coverBack`): the dot, and the back's text when there is one. */
function designedBack<P>(input: DesignedCoverInput<P>): DesignedBack {
  const { design, cover, geometry, metrics, backFamily } = input
  const rule = coverBack(design)
  const board = geometry.rects.back
  const stamp = stampOn(cover.style.backFill)
  const { dot } = rule
  const r = (dot.diameter * board.width) / 2
  const foot =
    board.y +
    board.height -
    (dot.bottom.h * board.height + dot.bottom.w * board.width)
  const ink = dot.fill === 'yellow' ? COVER_YELLOW : stamp
  return {
    dot: {
      x: board.x + board.width / 2,
      y: foot - r,
      r,
      // a flat cloth under it: the dot's opacity is its colour mixed into the cloth's
      color: mixHex(ink, cover.style.backFill, dot.opacity),
    },
    text: backText(input, rule.text, board, stamp, metrics, backFamily),
  }
}

function backText<P>(
  input: DesignedCoverInput<P>,
  rule: ReturnType<typeof coverBack>['text'],
  board: RectMm,
  color: string,
  metrics: TextMetrics,
  family: TextFont['family'],
): DesignedBackText | undefined {
  const text = input.cover.back.text
  if (text.trim() === '') return undefined
  const font: TextFont = {
    family,
    weight: 400,
    sizeMm: rule.size * board.width,
  }
  const measure = (line: string) => metrics.width(line, font)
  const left = board.x + rule.x * board.width
  const width = rule.w * board.width
  const lineHeight = rule.lineHeight * font.sizeMm
  const top =
    board.y +
    rule.y * board.height +
    baselineOffset(lineHeight, metrics.ascent(font), metrics.descent(font))
  return {
    font,
    oblique: true,
    color,
    lines: breakTextLines(measure, text, width).map((line, index) => ({
      text: line,
      x: left + (width - measure(line)) / 2,
      baseline: top + index * lineHeight,
    })),
  }
}

/** The faces and texts a designed cover sets beside its title (`designedTitleNeed`): the spine's capitals at the
 *  spine's weight, the back's text in its family; what the PDF embeds for them. */
export function designedTextNeeds(
  cover: Cover,
  face: { family: TextFont['family'] },
  backFamily: TextFont['family'],
): { font: Pick<TextFont, 'family' | 'weight'>; text: string }[] {
  const spine = cover.spine.text === '' ? '' : `${spineCaps(cover.spine.text)}…`
  return [
    {
      font: { family: face.family, weight: COVER_SPINE_SET.weight },
      text: spine,
    },
    { font: { family: backFamily, weight: 400 }, text: cover.back.text },
  ]
}

/** The weight and the text the designed title sets (neither hangs on the board): what the PDF embeds for it. */
export function designedTitleNeed(
  design: CoverDesign,
  cover: Cover,
): { weight: number; text: string } {
  const title = cover.front.text
  const { weight, upper } = coverFront(design, { title, aspect: 1 }).title
  return { weight, text: upper ? title.toUpperCase() : title }
}

/** The designed parts of the cover sheet; `bleedMm` is the cover bleed painted (0 with no marks). */
export function designedCover<P>(
  input: DesignedCoverInput<P>,
  bleedMm: number,
): DesignedCover<P> {
  const { design, geometry, photo } = input
  const { rects, wrap } = geometry
  const title = designedTitle(input)
  // `cloth-photo`'s plate sits over the title: it moves with its line count.
  const front = frontOf(input, title?.lines.length ?? 0)
  const bands: PlacedBox[] = []
  if (front.band !== undefined) {
    bands.push(placeBox(rects.front, front.band, 'right', wrap, bleedMm))
  }
  return {
    design,
    photo:
      front.photo === undefined || photo === undefined
        ? undefined
        : {
            ...placeBox(rects.front, front.photo, 'right', wrap, bleedMm),
            image: photo.image,
          },
    bands,
    title,
    spine: designedSpine(input),
    back: designedBack(input),
  }
}
