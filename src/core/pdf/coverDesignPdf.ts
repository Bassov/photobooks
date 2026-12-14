import { COVER_WHITE } from '../cover'
import {
  type CoverBox,
  type CoverDesign,
  coverFront,
  fitSpine,
  titleInk,
} from '../coverDesign'
import { stampOn } from '../coverTone'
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

const EDGE = 1e-9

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
  text: string
}

export interface DesignedCover {
  design: CoverDesign
  photo?: PlacedBox
  bands: PlacedBox[]
  title?: DesignedTitle
  spine?: DesignedSpine
}

export interface DesignedCoverInput {
  design: CoverDesign
  cover: Cover
  geometry: CoverGeometry
  metrics: TextMetrics
  /** The title's face (D9: the book's, never the design's). */
  face: { family: TextFont['family']; oblique: boolean }
  /** The front photo's oriented width over height; none when it is not painted. */
  photoRatio?: number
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
function grow(b: CoverBox, box: RectMm, outer: 'left' | 'right', by: number) {
  const top = b.y <= EDGE ? by : 0
  const bottom = b.y + b.h >= 1 - EDGE ? by : 0
  const left = outer === 'left' && b.x <= EDGE ? by : 0
  const right = outer === 'right' && b.x + b.w >= 1 - EDGE ? by : 0
  return {
    x: box.x - left,
    y: box.y - top,
    width: box.width + left + right,
    height: box.height + top + bottom,
  }
}

function place(
  board: RectMm,
  b: CoverBox,
  outer: 'left' | 'right',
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
 * greedy line count at the narrowest width that still holds it.
 */
export function balancedLines(
  measure: (text: string) => number,
  text: string,
  width: number,
): string[] {
  const greedy = breakTextLines(measure, text, width)
  if (greedy.length < 2) return greedy
  let low = 0
  let high = width
  for (let step = 0; step < 24; step++) {
    const mid = (low + high) / 2
    if (breakTextLines(measure, text, mid).length <= greedy.length) {
      high = mid
    } else {
      low = mid
    }
  }
  return breakTextLines(measure, text, high)
}

/** `coverFront` of the book's front board; `wrappedLines` once the title is set. */
function frontOf(input: DesignedCoverInput, wrappedLines?: number) {
  const { trimW, trimH } = input.geometry
  const { photoRatio } = input
  return coverFront(input.design, {
    title: input.cover.front.text,
    aspect: trimW / trimH,
    ...(photoRatio === undefined ? {} : { photoRatio }),
    ...(wrappedLines === undefined ? {} : { wrappedLines }),
  })
}

function designedTitle(input: DesignedCoverInput): DesignedTitle | undefined {
  const { design, cover, geometry, metrics, face, photoRatio } = input
  const title = cover.front.text
  if (title.trim() === '') return undefined
  const { trimW, rects } = geometry
  const first = frontOf(input).title
  const font: TextFont = {
    family: face.family,
    weight: first.weight,
    sizeMm: first.size * trimW,
  }
  const tracking = first.tracking * font.sizeMm
  const measure = (text: string) =>
    metrics.width(text, font) + tracking * Array.from(text).length
  const shown = first.upper ? title.toUpperCase() : title
  const lines = first.wrap
    ? balancedLines(measure, shown, first.box.w * trimW)
    : first.lines.map((line) => (first.upper ? line.toUpperCase() : line))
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
      photoRatio === undefined ? undefined : 'white',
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

function designedSpine(input: DesignedCoverInput): DesignedSpine | undefined {
  const { cover, geometry, metrics, face } = input
  if (cover.spine.text === '') return undefined
  const px = COVER_KIT_PX / geometry.coverW
  const font = (size: number): TextFont => ({
    family: face.family,
    weight: 400,
    sizeMm: size / px,
  })
  const set = fitSpine(
    cover.spine.text,
    {
      spine: geometry.spine * px,
      face: geometry.trimW * px,
      height: geometry.trimH * px,
    },
    (text, size) => metrics.width(text, font(size)) * px,
  )
  return {
    font: font(set.size),
    oblique: face.oblique,
    color: stampOn(cover.style.backFill),
    text: set.text,
  }
}

/** The weight and the text the designed title sets: what the PDF embeds for it. */
export function designedTitleNeed(
  design: CoverDesign,
  cover: Cover,
  aspect: number,
): { weight: number; text: string } {
  const title = cover.front.text
  const { weight, upper } = coverFront(design, { title, aspect }).title
  return { weight, text: upper ? title.toUpperCase() : title }
}

/** The designed parts of the cover sheet; `bleedMm` is the cover bleed painted (0 with no marks). */
export function designedCover(
  input: DesignedCoverInput,
  bleedMm: number,
): DesignedCover {
  const { design, geometry, photoRatio } = input
  const { rects, wrap } = geometry
  const front = frontOf(input)
  const bands: PlacedBox[] = []
  if (front.band !== undefined) {
    bands.push(place(rects.front, front.band, 'right', wrap, bleedMm))
  }
  if (front.backBand !== undefined) {
    bands.push(place(rects.back, front.backBand, 'left', wrap, bleedMm))
  }
  const title = designedTitle(input)
  const spine = designedSpine(input)
  return {
    design,
    ...(front.photo === undefined || photoRatio === undefined
      ? {}
      : { photo: place(rects.front, front.photo, 'right', wrap, bleedMm) }),
    bands,
    ...(title === undefined ? {} : { title }),
    ...(spine === undefined ? {} : { spine }),
  }
}
