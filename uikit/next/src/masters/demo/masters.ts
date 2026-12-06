import { BOOK } from "../../book/demo/book"

/* The sample book's masters (Studio kit.js `MASTERS`, `MASTER_OF`; hand-off rd-masters 4.1, 4.2): the default A on
   eleven spreads, B on the first, none on pages 15–16. Kit only: the product keeps its own. */

/** A master of the book: its letter (its place in the row, never typed) and its name. */
export interface Master {
  letter: string
  name: string
}

export const MASTERS: readonly Master[] = [
  { letter: "A", name: "Default" },
  { letter: "B", name: "Chapter opener" },
]

/** The master new spreads take (the tick of `Default for new spreads`). */
export const DEFAULT_MASTER = "A"

/** Which master each spread of the sample book takes, by index; null for none (`None`). */
export const MASTER_OF: readonly (string | null)[] = BOOK.spreads.map((s) =>
  s.pages === "1–2" ? "B" : s.pages === "15–16" ? null : DEFAULT_MASTER,
)

/** The master of a letter, or undefined. */
export const masterOf = (letter: string | null) => MASTERS.find((m) => m.letter === letter)
