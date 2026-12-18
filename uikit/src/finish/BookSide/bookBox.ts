/* M292 (Designer decision, round 98, verbatim): "the book's side box takes the book's proportion at height 225
   (width = 225 × w / h); past 300 wide it is 300 × (300 × h / w); centred where it stands; crop marks on the box.
   A5 portrait 14.8 × 21 → 158.57 × 225; the kit's 28 × 21 sample stays 300 × 225." */

/** The book's trim, width by height, in any one unit (cm, mm): only its proportion counts. */
export interface BookTrim {
  w: number
  h: number
}

/** The box's height when the book's proportion keeps it within 300 wide. */
export const BOOK_H = 225
/** The box's widest. */
export const BOOK_MAX_W = 300

/** The book's box in px on the Finish sheet's book side (M292). */
export function bookBox(trim: BookTrim): { width: number; height: number } {
  const width = (BOOK_H * trim.w) / trim.h
  if (width > BOOK_MAX_W) return { width: BOOK_MAX_W, height: (BOOK_MAX_W * trim.h) / trim.w }
  return { width, height: BOOK_H }
}

/** The trim the size fact names (`14.8 × 21 cm`, the facts' first word), or `undefined` when it names none. */
export function trimOfSize(text: string): BookTrim | undefined {
  const m = /^(\d+(?:\.\d+)?) × (\d+(?:\.\d+)?) cm$/.exec(text)
  if (!m) return undefined
  return { w: Number(m[1]), h: Number(m[2]) }
}
