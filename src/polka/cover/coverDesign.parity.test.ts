import { describe, expect, it } from 'vitest'
import {
  applyBookOp,
  coverFront,
  emWidth,
  fitSpine,
  setTitle,
  spineType,
  titleInk,
  type Book,
  type CoverDesign as BookDesign,
} from '../../core'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import {
  emWidth as kitEmWidth,
  fitSpineType as kitFitSpineType,
  setTitle as kitSetTitle,
  spineType as kitSpineType,
  titleColour as kitTitleColour,
  titleSize as kitTitleSize,
} from '../kitCover'
import { SWATCHES } from './colours'
import { coverOf, wordOf } from './coverModel'

// Designer Spec rd-prod-w5 §6 P35b, R2: the core's cover rules (`src/core/coverDesign.ts`, which the PDF paints
// from) held equal to the kit's own, as the Cover door hands them to the screen, on 4 designs × 6 colours × 5 titles
// × 3 spine widths.

const LETTERS = ['A', 'B', 'C', 'D'] as const
const TITLES = [
  '',
  'Islands',
  'Islands of the north',
  'Байкал зимой',
  'Ten days in Bangkok, Koh Samui, Ayutthaya and the islands',
]
/** The spine's width in px of a drawn cover: under the 11 px floor, the middle, over the front title's cap. */
const SPINES = [12, 30, 80]
/** The drawn front's width and height (280 × 210 mm). */
const FACE = { w: 560, h: 420 }
const ASPECT = FACE.w / FACE.h

/** A 280 × 210 book in `design` and `colour`, a photo on its front when `photo`. */
function book(design: BookDesign, colour: string, photo: boolean): Book {
  let b = makeBookWithAsset('asset-1')
  b = applyBookOp(b, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  if (photo) b = applyBookOp(b, { type: 'setCoverPhoto', assetId: 'asset-1' })
  return applyBookOp(b, {
    type: 'setCoverStyle',
    patch: { design, backFill: colour },
  })
}

/** The run of a text at a size in the kit's rough advances. */
const run = (text: string, size: number) => emWidth(text) * size

const cases = LETTERS.flatMap((letter) =>
  SWATCHES.flatMap((colour) =>
    TITLES.flatMap((title) =>
      SPINES.map((spine) => ({ letter, colour, title, spine })),
    ),
  ),
)

describe('the core’s cover rules equal the kit’s (P35b parity)', () => {
  it('covers 4 designs × 6 colours × 5 titles × 3 spines', () => {
    expect(cases).toHaveLength(360)
  })

  it.each(cases)(
    '$letter on $colour, “$title”, spine $spine px',
    ({ letter, colour, title, spine }) => {
      const design = wordOf(letter)
      // the title's room and lines (Type only) and its rough width
      expect(setTitle(title, 81, 62 / ASPECT)).toEqual(
        kitSetTitle(title, 81, 62 / ASPECT),
      )
      expect(emWidth(title)).toBe(kitEmWidth(title))
      // the title's size in px of the drawn front: the kit's `titleSize` (A's rule its CSS's); an empty title is
      // sized as the words standing in its place, so a word stands in here
      const sized = title || 'Islands'
      const size = coverFront(design, { title: sized, aspect: ASPECT }).title
        .size
      expect(size * FACE.w).toBeCloseTo(
        kitTitleSize(letter, sized, FACE.w, FACE.h),
        9,
      )
      // the title's colour on the cloth, the band, a photo and a bare place
      for (const photo of [true, false]) {
        const cover = coverOf(book(design, colour, photo), {
          src: 'blob:cover',
          missing: false,
        })
        expect(
          titleInk(design, colour, photo ? 'white' : undefined).toLowerCase(),
        ).toBe(kitTitleColour({ ...cover, title }).toLowerCase())
      }
      // the spine's type, before and after it is fitted to 90 % of the cover's height
      const kitStart = kitSpineType(spine, FACE.w, FACE.h)
      expect(spineType(spine, FACE.w, FACE.h)).toBe(kitStart)
      expect(
        fitSpine(sized, { spine, face: FACE.w, height: FACE.h }, run).size,
      ).toBe(kitFitSpineType(kitStart, 0.9 * FACE.h, (s) => run(sized, s)))
    },
  )
})
