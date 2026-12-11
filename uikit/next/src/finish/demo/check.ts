/* The PDF card's check list (hand-off rd-finish 4.2; Studio `screens/_finish.js` ROWS13, `45-finish-check.js`,
   `cases.js` LONG; Designer spec rd-finish 4.2): the rows' kinds, their sentences and pages, their order, and where
   `Show` goes. Kit only: the product's check reads the book. */

import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import type { FrameView } from "../../frame/demo/state"

/** A row's kind: `fine` (the tick), `look` (the triangle: to look at), `refuse` (the triangle, the sentence in 600:
 *  a print shop may refuse the PDF), `told` (the dot, the sentence `--ink-2`: only told). The checking row is not a
 *  kind of row: it is the list while the check runs (`CHECKING`). */
export type CheckKind = "fine" | "look" | "refuse" | "told"

/** Where `Show` goes (spec 4.2), written on the frame's root as `data-shown`: one place (`spread:<page>`), several
 *  (`book:<first page>`), the Cover, the tray's missing photos, Book settings, the Cover's title font list. */
export type Shown =
  | `spread:${number}`
  | `book:${number}`
  | "cover"
  | "missing"
  | "settings"
  | "font"
  /** Publish's `Connect hosting` and `Open Hosting settings` (spec 4.4). */
  | "settings:hosting"

export interface CheckRow {
  kind: CheckKind
  text: string
  /** The pages it is on, printed at the right (`page 9`, `pages 2, 7, 15`, at most five then `+N`). */
  pages?: readonly number[]
  /** Where `Show` goes; with none given, the pages decide (one: that spread; several: the whole book at the
   *  first). A row with neither has no `Show`. */
  shows?: Shown
  /** A row about the cover: it stands after the pages' rows of its kind (and leaves with a booklet, N3). */
  cover?: boolean
}

/** The list: its rows, or `checking` while the check runs (the one row with the ring). */
export type CheckList = readonly CheckRow[] | "checking"
export const CHECKING = "checking" as const

/** The hidden word before each sentence (spec 4.2): what the mark says to a screen reader. */
export const KIND_WORD: Record<CheckKind, string> = {
  fine: "Fine:",
  look: "To look at:",
  refuse: "A print shop may refuse:",
  told: "Note:",
}

export const CHECK_WORDS = {
  list: "Check",
  checking: "Checking the book…",
  show: "Show",
  /** The line under the list when a row may refuse. */
  note: "A print shop may refuse the PDF until the rows in bold are fixed. It can still be saved, as a proof.",
} as const

/** At most five page numbers, then `+N`. */
const MAX_PAGES = 5

/** The pages' words: `page 9`, `pages 2, 7, 15`, `pages 2, 7, 15, 16, 21 +4`. */
export function pagesWords(pages: readonly number[]): string {
  if (pages.length === 1) return `page ${String(pages[0])}`
  const shown = pages.slice(0, MAX_PAGES).join(", ")
  const more = pages.length - MAX_PAGES
  return more > 0 ? `pages ${shown} +${String(more)}` : `pages ${shown}`
}

/** Where the row's `Show` goes, or null when it has none. */
export function shownOf(row: CheckRow): Shown | null {
  if (row.shows) return row.shows
  const [first] = row.pages ?? []
  if (first === undefined) return null
  return row.pages?.length === 1 ? (`spread:${first}` as const) : (`book:${first}` as const)
}

/** The frame's view `Show` sets: a spread for one place, the whole book for several; the rest keep the view. */
export function viewOf(shown: Shown, now: FrameView): FrameView {
  if (shown.startsWith("spread:")) return "spread"
  if (shown.startsWith("book:")) return "book"
  return now
}

const RANK: Record<CheckKind, number> = { fine: 0, refuse: 1, look: 2, told: 3 }

/** The order (hand-off 4.2): may refuse, to look at, only told, after the ticks (screen 13 draws its tick first);
 *  inside each kind the pages' rows before the cover's, otherwise as given. */
export function ordered(rows: readonly CheckRow[]): CheckRow[] {
  const at = (r: CheckRow) => RANK[r.kind] * 2 + (r.cover ? 1 : 0)
  return [...rows].sort((a, b) => at(a) - at(b))
}

/** The line under the list stands when a row may refuse. */
export const needsNote = (rows: readonly CheckRow[]) => rows.some((r) => r.kind === "refuse")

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
