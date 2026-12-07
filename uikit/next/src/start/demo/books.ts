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
  /** The library folder is being read at the start (spec 4.2 "Reading the folder"): the places, then
   *  the books after `READING_MS` (never with `&still=1`). */
  reading?: boolean
  /** More books than fit (spec 5 B15): the library's books repeated, `2`, `3` … after the title, up to
   *  this many. */
  many?: number
  /** The books as they are (the demo's session), in place of the library's sample books. */
  books?: readonly SampleBook[]
}

/** How long the kit's folder is read (spec 4.2 "Reading the folder"). */
export const READING_MS = 2400

/** A year in ms: each round of repeated books is older than the round before, so `Last edited` lists the
 *  books first, then the books `2`, then `3`. */
const YEAR = 365 * 24 * 3600 * 1000

/** The books repeated up to `count` (spec 5 B15: 23 = the nine, the nine with `2`, five with `3`). */
export function manyBooks(books: readonly SampleBook[], count: number): SampleBook[] {
  const all: SampleBook[] = []
  for (let round = 0; all.length < count && books.length > 0; round++) {
    for (const b of books.slice(0, count - all.length)) {
      if (round === 0) all.push(b)
      else {
        const n = String(round + 1)
        const ago = round * 3 * YEAR
        all.push({
          ...b,
          slug: `${b.slug}-${n}`,
          title: `${b.title} ${n}`,
          edited: b.edited - ago,
          created: b.created - ago,
        })
      }
    }
  }
  return all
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
