/* The PDF card's check list in the kit (hand-off rd-finish 4.2; Studio `screens/_finish.js` ROWS13, `cases.js` LONG;
   Designer spec rd-finish 4.2): the sample book's rows a scenario shows, and where `Show` takes the frame's view.
   The rows' kinds, words and order are `finish/check.ts`'s. Kit only: the product's check reads the book. */

import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import type { FrameView } from "../../frame/demo/state"
import type { CheckRow, Shown } from "../check"

export { CHECKING, type CheckList, type CheckRow, type Shown } from "../check"

/** The frame's view `Show` sets: a spread for one place, the whole book for several; the rest keep the view. */
export function viewOf(shown: Shown, now: FrameView): FrameView {
  if (shown.startsWith("spread:")) return "spread"
  if (shown.startsWith("book:")) return "book"
  return now
}

/** The sample book's pages within the shop's range: the tick of every list that has one. */
const PAGES_FINE = { kind: "fine", text: `${String(SAMPLE_BOOK.pages)} pages, within Generic's 20–120` } as const

/** The list at rest (screen 13, PE03, FS01; Designer Spec rd-demo-book 4, hand-off 4.8): the sample book's real
 *  check, the tick and its one low-res photo (87 across pages 107–108, 137 ppi); no empty frame, no overflow. */
export const ROWS_13: readonly CheckRow[] = [
  PAGES_FINE,
  { kind: "look", text: "1 photo under 150 ppi", shows: "spread:107" },
]

/** The four rows of the Studio's screen 13 (`13b`), kept for the scenarios with Options open (PE06–PE09, FS02): a list
 *  of warnings (rule R3 of Designer Spec rd-demo-book 4), the list at rest and two more rows, so the sheet grows as
 *  `13b` draws it. */
export const ROWS_13B: readonly CheckRow[] = [
  ...ROWS_13,
  { kind: "look", text: "1 empty frame on page 8", shows: "spread:8" },
  { kind: "look", text: "Text overflows on page 8", shows: "spread:8" },
]

/** Nothing found: ticks only (`45` fig 2; PE02). */
export const ROWS_CLEAN: readonly CheckRow[] = [
  PAGES_FINE,
  { kind: "fine", text: "Nothing to look at in the photos, the text and the cover" },
]

const LULU = { kind: "refuse", text: "Lulu Photo book prints 24 pages or more. This book has 20.", shows: "settings" } as const
const MISSING = {
  kind: "refuse",
  text: "2 photos are missing and print as empty frames",
  pages: [3, 12],
  shows: "missing",
} as const
const LOW_100 = { kind: "refuse", text: "1 photo under 100 ppi", pages: [9] } as const
const LOW_150 = { kind: "look", text: "3 photos under 150 ppi", pages: [2, 7, 15] } as const
const SRGB = { kind: "look", text: "2 photos are not sRGB, their colours may shift", pages: [5, 6] } as const
const FONT = { kind: "look", text: "The cover’s title font did not load", shows: "font", cover: true } as const
const SPINE_CUT = {
  kind: "look",
  text: "The spine text is longer than the spine and is cut",
  shows: "cover",
  cover: true,
} as const
const EMPTY_TEXT = { kind: "told", text: "1 empty text frame", pages: [12] } as const
const NO_COVER_PHOTO = {
  kind: "told",
  text: "The front cover has no photo and prints in the cover’s colour",
  shows: "cover",
  cover: true,
} as const

/** Nine rows of three kinds with the cover's rows (`45` fig 4; PE04), as the check finds them: the list orders
 *  them. */
export const ROWS_REFUSE: readonly CheckRow[] = [
  NO_COVER_PHOTO,
  FONT,
  LOW_150,
  LULU,
  EMPTY_TEXT,
  SPINE_CUT,
  MISSING,
  SRGB,
  LOW_100,
]

/** Fifteen rows (`cases.js` LONG; PE05): one sentence wraps to two lines, one row has more than five pages. */
export const ROWS_LONG: readonly CheckRow[] = [
  LULU,
  MISSING,
  LOW_100,
  { kind: "refuse", text: "The front cover’s photo is 90 ppi, under 100", shows: "cover", cover: true },
  LOW_150,
  SRGB,
  { kind: "look", text: "2 photos changed on disk since they were added", pages: [4, 11] },
  { kind: "look", text: "1 empty frame on page 8", shows: "spread:8" },
  { kind: "look", text: "Text overflows on page 8", shows: "spread:8" },
  {
    kind: "look",
    text: "9 photos under 150 ppi in a book with a very long sentence here",
    pages: [2, 7, 15, 16, 21, 22, 23, 24, 25],
  },
  FONT,
  { kind: "look", text: "The spine text is 5.7 pt, under Generic’s 6 pt", shows: "cover", cover: true },
  SPINE_CUT,
  EMPTY_TEXT,
  NO_COVER_PHOTO,
]
