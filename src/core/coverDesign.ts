import { COVER_WHITE } from './cover'
import { INK, stampOn } from './coverTone'
import { ellipsize } from './pdf/textLayout'
import type { Book, COVER_DESIGNS } from './schema'

/**
 * The cover's four designs as pure rules (Spec rd-prod-w5 R2): a port of the
 * kit's `CoverFace.css` / `CoverFace.tsx`, `demo/cover.ts` (`emWidth`,
 * `setTitle`, `titleCq`, `titleColour`) and `CoverSet/layout.ts`
 * (`spineType`, `fitSpineType`). The screen's face and the print read the same
 * numbers from here. A design never picks the title's face (D9): the book's
 * `titleFont` does; the kit's `designFont` is not ported.
 */

/** `photo` A Photo all over, `cloth-photo` B Cloth with a photo, `type` C Type only, `band` D Photo with a title band. */
export type CoverDesign = (typeof COVER_DESIGNS)[number]

/**
 * The design a book's cover is drawn in. A book saved before designs has none
 * and reads as today's cover (R4): `photo` with a front photo, else `type`.
 * Reading writes nothing.
 */
export function designOf(book: Book): CoverDesign {
  const { cover } = book
  return (
    cover.style.design ?? (cover.front.assetId === undefined ? 'type' : 'photo')
  )
}

/** A box on the front board: `x` and `w` in fractions of its width, `y` and `h` of its height. */
export interface CoverBox {
  x: number
  y: number
  w: number
  h: number
}

export interface CoverTitle {
  /**
   * The room the title is set in: its left edge, its width and the block of
   * its lines (`lines` × `lineHeight` × `size`).
   */
  box: CoverBox
  /** `type` the lines broken by sense; the others the title as one run (`wrap` says whether it may wrap). */
  lines: readonly string[]
  /** May wrap (balanced) inside `box.w`; when it does, the caller passes its line count. */
  wrap: boolean
  /** Type size in fractions of the front's width (cqw / 100). */
  size: number
  /** Line height in units of `size`. */
  lineHeight: number
  weight: number
  /** Letter spacing in em. */
  tracking: number
  upper: boolean
  align: 'start' | 'center'
}

export interface CoverFront {
  design: CoverDesign
  /** The photo's place; `type` has none. */
  photo?: CoverBox
  /**
   * `band`'s white band, on the front only: the kit's back keeps an empty
   * `.pk-cover-band` box, but the back is the cloth all over (`coverBack`).
   */
  band?: CoverBox
  title: CoverTitle
}

export interface CoverFrontInput {
  title: string
  /** The front board's width over its height. */
  aspect: number
  /** The front photo's width over its height (`cloth-photo`'s plate); none → the kit's bare plate. */
  photoRatio?: number
  /** Lines a wrapping title (`photo`, `cloth-photo`) took when set; default 1. */
  wrappedLines?: number
}

/** `cloth-photo`'s plate with no photo: the kit sample's cover photo, 3024 × 2268. */
export const BARE_PLATE_RATIO = 4 / 3

/** Rough advance widths (em) of the display grotesque at weight 800, −0.04 em tracking (engine `emWidth`). */
export function emWidth(text: string): number {
  let w = 0
  for (const ch of text) {
    if (ch === ' ') {
      w += 0.24
    } else if ("iljI.,:;'’!|".includes(ch)) {
      w += 0.3
    } else if ('ftr-'.includes(ch)) {
      w += 0.42
    } else if ('mwMW'.includes(ch)) {
      w += 0.92
    } else if (ch >= 'A' && ch <= 'Z') {
      w += 0.7
    } else if (ch >= '0' && ch <= '9') {
      w += 0.62
    } else {
      w += 0.6
    }
    w -= 0.04
  }
  return w
}

const WEAK_END = new Set([
  'a',
  'an',
  'the',
  'in',
  'on',
  'of',
  'to',
  'and',
  'with',
  'at',
  'for',
  'by',
  'from',
])

/** The quality of one way of breaking: its size, less for a weak word at a line's end, more for a ragged-free set. */
function breakQuality(
  lines: readonly string[],
  widths: readonly number[],
  size: number,
): number {
  let q = size
  for (const line of lines.slice(0, -1)) {
    const last = (line.split(' ').pop() ?? '')
      .toLowerCase()
      .replace(/[^a-z]/g, '')
    if (WEAK_END.has(last)) {
      q *= 0.72
    }
    if (/[,:;]$/.test(line)) {
      q *= 1.06
    }
  }
  return q * (0.86 + 0.14 * (Math.min(...widths) / Math.max(...widths)))
}

/** The words (≤ 9) broken into lines at the cuts `mask` marks. */
function linesAt(words: readonly string[], mask: number): string[] {
  const lines: string[] = []
  let cur = words[0] ?? ''
  for (let i = 1; i < words.length; i++) {
    if (mask & (1 << (i - 1))) {
      lines.push(cur)
      cur = words[i] ?? ''
    } else {
      cur += ' ' + (words[i] ?? '')
    }
  }
  lines.push(cur)
  return lines
}

/**
 * `type`'s title broken into lines by sense and sized to the longest (engine
 * `setTitle`): room and size in cqw of the front; ≤ 9 words, ≤ 4 lines, ≤ 26 cqw.
 */
export function setTitle(
  title: string,
  boxW: number,
  boxH: number,
): { lines: string[]; size: number } {
  const words = title.split(/\s+/).filter(Boolean).slice(0, 9)
  if (words.length === 0) {
    return { lines: [], size: 0 }
  }
  const set = (mask: number) => {
    const lines = linesAt(words, mask)
    const widths = lines.map(emWidth)
    const size = Math.min(
      26,
      boxW / Math.max(...widths),
      boxH / (lines.length * 0.9),
    )
    return { lines, size, q: breakQuality(lines, widths, size) }
  }
  // the one-line set first: it always holds (≤ 4 lines), so a better one must beat it
  let best = set(0)
  for (let mask = 1; mask < 1 << (words.length - 1); mask++) {
    const next = set(mask)
    if (next.lines.length <= 4 && next.q > best.q) {
      best = next
    }
  }
  return { lines: best.lines, size: best.size }
}

/** The title's size in cqw for `cloth-photo`, `type`, `band`; `photo`'s is `max(3.5cqw, 3.3cqh)` (kit `titleCq`). */
function titleCq(design: CoverDesign, title: string, aspect: number): number {
  switch (design) {
    case 'cloth-photo':
      return Math.max(4.8, Math.min(8.6, 150 / Math.max(10, title.length)))
    case 'type':
      return setTitle(title, 81, 62 / aspect).size
    case 'band':
      return Math.min(
        5.2 * Math.max(1, 0.92 / aspect),
        62 / (emWidth(title) * 0.92),
      )
    case 'photo':
      return 100 * Math.max(0.035, 0.033 / aspect)
  }
}

function runOf(title: string): string[] {
  return title === '' ? [] : [title]
}

/** A title block `count` lines high, in fractions of the front's height. */
function blockH(
  count: number,
  lineHeight: number,
  size: number,
  aspect: number,
): number {
  return count * lineHeight * size * aspect
}

/**
 * The front of a design (kit `CoverFace`): the photo's place, the band and the
 * title's room, size and lines, in fractions of the front board.
 */
export function coverFront(
  design: CoverDesign,
  input: CoverFrontInput,
): CoverFront {
  const { title, aspect } = input
  const size = titleCq(design, title, aspect) / 100
  const wrapped = title === '' ? 0 : (input.wrappedLines ?? 1)
  switch (design) {
    case 'photo': {
      // `.pk-cover-low`: 8.5 cqw from the sides, 7.5 cqw + 1.4 cqw padding from the foot
      const h = blockH(wrapped, 1.25, size, aspect)
      const foot = 1 - 0.089 * aspect
      return {
        design,
        photo: { x: 0, y: 0, w: 1, h: 1 },
        title: {
          box: { x: 0.085, y: foot - h, w: 0.83, h },
          lines: runOf(title),
          wrap: true,
          size,
          lineHeight: 1.25,
          weight: 600,
          tracking: 0.16,
          upper: true,
          align: 'start',
        },
      }
    }
    case 'cloth-photo': {
      // a column centred over the front less 2 cqh at the foot: the plate, 7 cqh, the title
      const ratio = input.photoRatio ?? BARE_PLATE_RATIO
      const plateW = Math.min(ratio < 1 ? 0.46 : 0.62, (0.54 * ratio) / aspect)
      const plateH = (plateW * aspect) / ratio
      const h = blockH(wrapped, 1.08, size, aspect)
      const top = (0.98 - (plateH + 0.07 + h)) / 2
      return {
        design,
        photo: { x: (1 - plateW) / 2, y: top, w: plateW, h: plateH },
        title: {
          box: { x: 0.09, y: top + plateH + 0.07, w: 0.82, h },
          lines: runOf(title),
          wrap: true,
          size,
          lineHeight: 1.08,
          weight: 400,
          tracking: -0.01,
          upper: false,
          align: 'center',
        },
      }
    }
    case 'type': {
      // 8.5 cqw from the left, 7 cqw from the foot, set in 81 cqw × 62 cqw
      const { lines } = setTitle(title, 81, 62 / aspect)
      const h = blockH(lines.length, 0.9, size, aspect)
      return {
        design,
        title: {
          box: { x: 0.085, y: 1 - 0.07 * aspect - h, w: 0.81, h },
          lines,
          wrap: false,
          size,
          lineHeight: 0.9,
          weight: 800,
          tracking: -0.04,
          upper: false,
          align: 'start',
        },
      }
    }
    case 'band': {
      // the photo over 78 %, the band the lower 22 %; the title in it, 8.5 cqw / 7 cqw in, centred
      const band = { x: 0, y: 0.78, w: 1, h: 0.22 }
      const h = blockH(title === '' ? 0 : 1, 1.05, size, aspect)
      return {
        design,
        photo: { x: 0, y: 0, w: 1, h: 0.78 },
        band,
        title: {
          box: { x: 0.085, y: 0.78 + (0.22 - h) / 2, w: 0.845, h },
          lines: runOf(title),
          wrap: false,
          size,
          lineHeight: 1.05,
          weight: 600,
          tracking: -0.02,
          upper: false,
          align: 'start',
        },
      }
    }
  }
}

/** A white title on a photo; the photo's tone under the title decides (kit `onPhoto`). */
export type PhotoTone = 'ink' | 'white'

/**
 * The front title's colour (kit `titleColour`): on the photo the photo's
 * (`photo`; ink with no photo or a light one), ink on the band, stamped on
 * the cloth (`stampOn`) otherwise.
 */
export function titleInk(
  design: CoverDesign,
  cloth: string,
  photoTone: PhotoTone | undefined,
): string {
  switch (design) {
    case 'photo':
      return photoTone === 'white' ? COVER_WHITE : INK
    case 'band':
      return INK
    case 'cloth-photo':
    case 'type':
      return stampOn(cloth)
  }
}

/** A length on a board: `h` of its height plus `w` of its width. */
interface BoardLength {
  h: number
  w: number
}

interface CoverBack {
  /**
   * The back's text (`.pk-cover-backtext`): set from `x` to `x + w` of the
   * board's width, centred, its first line box `y` of the height down; its
   * size in fractions of the width, its line height in units of the size;
   * the book face's italic in the stamp.
   */
  text: { x: number; w: number; y: number; size: number; lineHeight: number }
  /**
   * The maker's dot (`.pk-cover-mark`, `.pk-cover-dot`): across the board's
   * middle, its foot `bottom` up from the board's foot, `diameter` of the
   * width; `band`'s is yellow, the others the stamp at 70 %.
   */
  dot: {
    diameter: number
    bottom: BoardLength
    fill: 'yellow' | 'stamp'
    opacity: number
  }
}

/**
 * The back of every design as the kit's face draws it: the cloth all over
 * (`band`'s back keeps no white band), the dot and the back's text. Its text
 * is the whole book's size (4.2 of 133 px); the Cover screen draws it at
 * 16 px whatever the face's size.
 */
export function coverBack(design: CoverDesign): CoverBack {
  const band = design === 'band'
  return {
    text: { x: 0.16, w: 0.68, y: 0.42, size: 4.2 / 133, lineHeight: 1.45 },
    dot: {
      diameter: 0.02,
      bottom: band ? { h: 0.11, w: -0.01 } : { h: 0, w: 0.06 },
      fill: band ? 'yellow' : 'stamp',
      opacity: band ? 1 : 0.7,
    },
  }
}

/**
 * The spine's text as the Cover screen sets it on every design
 * (`.pk-coverset-spinetext`): capitals at weight 600, 0.12 em apart, line
 * height 1, centred across the spine, reading down from `top` of its
 * height under its top edge.
 */
export const COVER_SPINE_SET = {
  top: 0.05,
  weight: 600,
  tracking: 0.12,
} as const

/** The spine type's floor, px. */
export const SPINE_TYPE_MIN = 11

function tenth(n: number): number {
  return Math.round(n * 10) / 10
}

/**
 * The spine's type before it is fitted (Round 93 C1), px of the drawn cover:
 * 55 % of the spine's width, never under 11 px, never over the front title's
 * `photo` rule (the larger of 3.5 % of the front's width and 3.3 % of the
 * height); to 0.1 px.
 */
export function spineType(spine: number, face: number, height: number): number {
  return tenth(
    Math.min(
      Math.max(SPINE_TYPE_MIN, 0.55 * spine),
      Math.max(0.035 * face, 0.033 * height),
    ),
  )
}

/** Down from `start` by 0.1 px while the run is longer than `room`, to 11 px at least (kit `fitSpineType`). */
function fitSpineType(
  start: number,
  room: number,
  run: (size: number) => number,
): number {
  const first = run(start)
  if (first <= room) {
    return start
  }
  // the room's share of the first run, then 0.1 px steps up and down to the largest size that fits
  let size = Math.max(
    SPINE_TYPE_MIN,
    Math.min(start, tenth(Math.floor((start * room * 10) / first) / 10)),
  )
  while (size < start && run(tenth(size + 0.1)) <= room) {
    size = tenth(size + 0.1)
  }
  while (size > SPINE_TYPE_MIN && run(size) > room) {
    size = tenth(size - 0.1)
  }
  return size
}

export interface SpineSet {
  /** px */
  size: number
  /** The text as set: whole, or cut with `…` to the spine's room. */
  text: string
}

/**
 * The spine's text held inside its length (Round 93 C1, one rule for screen
 * and print): sized from `spineType` down to 11 px until its run fits 90 % of
 * the spine's length; still longer at 11 px, it is cut with `…`. `measure`
 * gives a text's run at a size, in the same px as the sizes.
 */
export function fitSpine(
  text: string,
  cover: { spine: number; face: number; height: number },
  measure: (text: string, size: number) => number,
): SpineSet {
  const room = 0.9 * cover.height
  const size = fitSpineType(
    spineType(cover.spine, cover.face, cover.height),
    room,
    (s) => measure(text, s),
  )
  return { size, text: ellipsize((t) => measure(t, size), text, room) }
}
