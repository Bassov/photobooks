/* The starting state of the `recents-home` scenarios (spec rd-start 5): Start's own state plus what the
   books screen needs. `demo/state.ts` belongs to the first run; this file adds to it, it does not edit it. */
import type { SortKey } from "../BooksHead/sort"
import type { LibraryFolder } from "./library"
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
}

/** The frame's page a book opens to (spec 4.2 "Opening"; rd-frame's scenario). */
export const OPEN_BOOK = "#/feature/editor-chrome-toolbar?scenario=Whole%20book"
/** The frame's page while a book is made (`New book…`): the first run's link. */
export const MAKING_BOOK = "#/feature/editor-chrome-toolbar?scenario=Making%20the%20book"
