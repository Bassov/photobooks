import { BOOK } from "../../book/demo/book"
import { nextLetter } from "../MastersRow/MastersRow"
import { SPREADS } from "../../sample/book"
import { SCENE_MASTERS } from "./heads"
import { DEFAULT_MASTER, type Master } from "./masters"
import { type MasterState, START } from "./state"

/* What a master's menu does to the sample book (rd-masters M3; hand-off 4.1, Spec 4.1): the default moved, a master
   added or deleted. Kit only: the product keeps its own (`setDefaultParent`, `removeParent`, `addParent`). */

/** The sample book as the masters demo holds it: the masters in their order, the one new spreads take, each
 *  spread's master, how many of its master's items each spread has changed, and how many are its own frames. */
export interface MastersBook {
  list: readonly Master[]
  def: string
  of: MasterState
  changed: readonly number[]
  own: readonly number[]
  /** The Masters row folded: kept per book (Spec 4.1, rd-masters M5). */
  folded?: boolean
}

export const FIRST: MastersBook = {
  list: SCENE_MASTERS,
  def: DEFAULT_MASTER,
  of: START,
  // the sample's changed items: the page numbers each spread hides (Designer Spec rd-demo-book 1.3; pages 63–64 at
  // rest), and on pages 7–8 the scenarios' two (R2: the left head moved, the right number hidden)
  changed: BOOK.spreads.map((s, i) => (SPREADS[i]?.hiddenNumbers.length ?? 0) + (s.pages === "7–8" ? 2 : 0)),
  own: BOOK.spreads.map(() => 0),
}

/** The spreads that take a master, by index. */
export const spreadsOf = (book: MastersBook, letter: string) =>
  book.of.flatMap((l, i) => (l === letter ? [i] : []))

/** `Default for new spreads`: the spreads that exist keep their master. */
export const makeDefault = (book: MastersBook, letter: string): MastersBook => ({ ...book, def: letter })

/** `New master`: the letter after the highest one, `Untitled`, used by no spread (Spec 4.1). */
export function addMaster(book: MastersBook): MastersBook {
  const letter = nextLetter(book.list.map((m) => m.letter))
  return { ...book, list: [...book.list, { letter, name: "Untitled", texts: [] }] }
}

/** `Rename` (Spec 4.1): the name typed in place, trimmed; two masters may share a name (the letter tells them
 *  apart). An empty name leaves the old one. */
export function renameMaster(book: MastersBook, letter: string, name: string): MastersBook {
  const next = name.trim()
  if (next === "") return book
  return { ...book, list: book.list.map((m) => (m.letter === letter ? { ...m, name: next } : m)) }
}

/** The toast after a master is deleted (hand-off 4.1): by how many spreads took it. */
export function deletedSentence(letter: string, pages: readonly string[], def: string): string {
  const gone = `Master ${letter} deleted`
  if (pages.length === 0) return gone
  if (pages.length === 1) return `${gone}. Pages ${pages[0] ?? ""} use master ${def} now`
  return `${gone}. Its ${String(pages.length)} spreads use master ${def} now`
}

/** `Delete`: the master leaves the row, the letters after it stay; its spreads take the default master and keep
 *  their changed items as their own frames (Spec 4.2's last line). The default master is not deleted: null. */
export function deleteMaster(book: MastersBook, letter: string): { book: MastersBook; said: string } | null {
  if (letter === book.def || !book.list.some((m) => m.letter === letter)) return null
  const hit = new Set(spreadsOf(book, letter))
  return {
    book: {
      ...book,
      list: book.list.filter((m) => m.letter !== letter),
      of: book.of.map((l, i) => (hit.has(i) ? book.def : l)),
      changed: book.changed.map((n, i) => (hit.has(i) ? 0 : n)),
      own: book.own.map((n, i) => (hit.has(i) ? n + (book.changed[i] ?? 0) : n)),
    },
    said: deletedSentence(
      letter,
      [...hit].map((i) => BOOK.spreads[i]?.pages ?? ""),
      book.def,
    ),
  }
}
