/* The PDF card's check list (hand-off rd-finish 4.2; Studio `screens/_finish.js` ROWS13, `45-finish-check.js`;
   Designer spec rd-finish 4.2): the rows' kinds, their sentences and pages, their order, and where `Show` goes. No
   sample here: the rows a scenario shows are `demo/check.ts`'s. */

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

const RANK: Record<CheckKind, number> = { fine: 0, refuse: 1, look: 2, told: 3 }

/** The order (hand-off 4.2): may refuse, to look at, only told, after the ticks (screen 13 draws its tick first);
 *  inside each kind the pages' rows before the cover's, otherwise as given. */
export function ordered(rows: readonly CheckRow[]): CheckRow[] {
  const at = (r: CheckRow) => RANK[r.kind] * 2 + (r.cover ? 1 : 0)
  return [...rows].sort((a, b) => at(a) - at(b))
}

/** The line under the list stands when a row may refuse. */
export const needsNote = (rows: readonly CheckRow[]) => rows.some((r) => r.kind === "refuse")
