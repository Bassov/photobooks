import { ROWS_13, type CheckList } from "./check"
import { OPTIONS_AT_REST, type PdfOptionsValue } from "./options"
import { nextPct, type Run } from "./run"

/* The Finish demo's state (Designer spec rd-finish 4.4): whether the sheet is open, the check list, the PDF
   card's Options, and each card's state: `rest → run → done | fail`, and from `done` / `fail` back to `rest` when
   the sheet closes after having shown it. N5 runs the PDF card; Publish and the website (N6) stand at rest. Kit
   only: the product keeps its own. */

/** A row card's state. N6 adds its runs, results and failures. */
export type CardState = "rest"

/** Why the PDF was not saved: each reason says what to do, and `Try again` follows (hand-off 4.6). */
export type PdfWhy = "access" | "full" | "other"

/** The PDF card: at rest (the check list, Options, `Save PDF`), running, done (its files; `skipped` photos could
 *  not be read and print as empty frames), or failed. A booklet's result follows the Options' setting. */
export type PdfCard = { at: "rest" } | Run | { at: "done"; skipped: number } | { at: "fail"; why: PdfWhy }

export interface FinishStart {
  open: boolean
  /** The PDF card's check list: its rows, or `checking` (spec 4.2). */
  check: CheckList
  /** The PDF card's Options (spec 4.3): kept for the scenario's life, through closing and opening the sheet. */
  options: PdfOptionsValue
  pdf: PdfCard
  publish: CardState
  site: CardState
}

export const PDF_AT_REST: PdfCard = { at: "rest" }

/** The sheet open, the three cards at rest with the rows of screen 13, Options closed (FS01). */
export const AT_REST: FinishStart = {
  open: true,
  check: ROWS_13,
  options: OPTIONS_AT_REST,
  pdf: PDF_AT_REST,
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

/** FS01 with the PDF card in a state, on a booklet setting (Options closed) (PE10–PE15). */
export const withPdf = (pdf: PdfCard, booklet: PdfOptionsValue["booklet"] = "None"): FinishStart => ({
  ...AT_REST,
  options: { ...OPTIONS_AT_REST, booklet },
  pdf,
})

/** `Save PDF` and `Try again`: the run starts at 0. */
export const PDF_RUN: Run = { at: "run", pct: 0 }

/** The PDF's run, one step on: the next percent, or done at 100. */
export const pdfStepped = (pdf: PdfCard): PdfCard => {
  if (pdf.at !== "run") return pdf
  const pct = nextPct(pdf.pct)
  return pct === null ? { at: "done", skipped: 0 } : { at: "run", pct }
}

/** A result shown on an open sheet goes back to rest when the sheet closes; a run goes on. */
const afterShown = (pdf: PdfCard): PdfCard => (pdf.at === "done" || pdf.at === "fail" ? PDF_AT_REST : pdf)

export const opened = (s: FinishStart): FinishStart => (s.open ? s : { ...s, open: true })
export const closed = (s: FinishStart): FinishStart => (s.open ? { ...s, open: false, pdf: afterShown(s.pdf) } : s)
