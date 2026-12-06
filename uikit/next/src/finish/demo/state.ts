import { ROWS_13, type CheckList } from "./check"
import { OPTIONS_AT_REST, type PdfOptionsValue } from "./options"

/* The Finish demo's state (Designer spec rd-finish 4.4): whether the sheet is open, the check list, the PDF
   card's Options, and each card's state. N1–N3: the cards are at rest; N5 and N6 add the runs, results and
   failures (`rest → run → done | fail`). Kit only: the product keeps its own. */

/** A card's state. N1 draws `rest` only. */
export type CardState = "rest"

export interface FinishStart {
  open: boolean
  /** The PDF card's check list: its rows, or `checking` (spec 4.2). */
  check: CheckList
  /** The PDF card's Options (spec 4.3): kept for the scenario's life, through closing and opening the sheet. */
  options: PdfOptionsValue
  pdf: CardState
  publish: CardState
  site: CardState
}

/** The sheet open, the three cards at rest with the rows of screen 13, Options closed (FS01). */
export const AT_REST: FinishStart = {
  open: true,
  check: ROWS_13,
  options: OPTIONS_AT_REST,
  pdf: "rest",
  publish: "rest",
  site: "rest",
}

/** FS01 with another check list (the pdf-export page's scenarios). */
export const withCheck = (check: CheckList): FinishStart => ({ ...AT_REST, check })

/** FS01 with Options open on a setting (PE06–PE09). */
export const withOptions = (options: Omit<PdfOptionsValue, "open">): FinishStart => ({
  ...AT_REST,
  options: { ...options, open: true },
})

export const opened = (s: FinishStart): FinishStart => (s.open ? s : { ...s, open: true })
export const closed = (s: FinishStart): FinishStart => (s.open ? { ...s, open: false } : s)
