/* The starting state of the `recents-home` scenarios (spec rd-start 5): Start's own state plus what the
   books screen needs. `demo/state.ts` belongs to the first run; this file adds to it, it does not edit it. */
import type { SortKey } from "../BooksHead/sort"
import type { LibraryFolder, SampleBook } from "./library"
import type { StartState } from "./state"

export interface BooksState extends StartState {
  library: LibraryFolder
  /** The sort at the start; `edited` when absent. */
  sort?: SortKey
  /** The sort's list open. */
  sortOpen?: boolean
  /** The book whose "…" menu is open (its slug). */
  menuFor?: string
  /** Books shown with another title or page count (by slug). */
  retitle?: Readonly<Record<string, { title: string; pages?: number }>>
  /** What is typed in the search at the start. */
  query?: string
  /** The book whose title is in its field at the start (its slug). */
  renameFor?: string
  /** Books duplicated before the start, in order (their slugs): each copy made `just now`. */
  duplicated?: readonly string[]
  /** The book asked about in `RemoveBookDialog` at the start (its slug). */
  removeFor?: string
  /** `ChangeFolderDialog` asked at the start. */
  changeFolder?: boolean
  /** The folder was changed just before the start, from this one: its toast with `Switch back` stands. */
  changedFrom?: LibraryFolder
}

/** The library with a copy of `slug` added at the front, made and edited at `at` (spec 4.2 Duplicate):
 *  the same pages and cover, the next free copy title. */
export function withCopy(books: readonly SampleBook[], slug: string, at: number): SampleBook[] {
  const of = books.find((b) => b.slug === slug)
  if (!of) return [...books]
  const title = copyTitle(of.title, books.map((b) => b.title))
  const copy = { ...of, slug: `${of.slug}~${String(books.length)}`, title, edited: at, created: at }
  return [copy, ...books]
}

/** `<title> (copy)`, then `(copy 2)`, `(copy 3)` (spec 4.2 Duplicate, printer-presets D9). A copy of a
 *  copy counts from its book's title: `Tyrol, March (copy)` duplicated is `Tyrol, March (copy 2)`. */
export function copyTitle(title: string, taken: readonly string[]): string {
  const base = title.replace(/ \(copy(?: \d+)?\)$/, "")
  const used = new Set(taken)
  for (let n = 1; ; n++) {
    const next = n === 1 ? `${base} (copy)` : `${base} (copy ${String(n)})`
    if (!used.has(next)) return next
  }
}

/** The frame's page a book opens to (spec 4.2 "Opening"; rd-frame's scenario). */
export const OPEN_BOOK = "#/feature/editor-chrome-toolbar?scenario=Whole%20book"
/** The frame's page while a book is made (`New book…`): the first run's link. */
export const MAKING_BOOK = "#/feature/editor-chrome-toolbar?scenario=Making%20the%20book"
