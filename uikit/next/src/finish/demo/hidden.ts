import type { FinishProps } from "../../frame/FinishButton/FinishButton"
import type { Booklet } from "./options"
import { nextPct, pdfStep, type Run } from "./run"
import { type FinishStart, type PdfCard, withPdf } from "./state"
import { WORDS } from "./words"

/* A run hidden (Designer spec rd-finish 4.5; hand-off 4.5): what the top bar's Finish button says while the sheet
   is closed, and the toasts at a run's end. Publish runs here only as far as the button and its toast need it (its
   card stays at rest until N6). Kit only. */

/** Publishing's whole run (hand-off 4.4). */
export const PUBLISH_MS = 10_000
/** A done toast stands this long, its clock stopped while the pointer or focus is in the column. */
export const DONE_TOAST_MS = 8000
/** The toasts' keys: one per outcome, so a new end replaces the old. */
export const TOAST_KEY = { pdf: "finish:pdf", publish: "finish:publish" } as const
export const SHOW = "Show"

/** Publish's words for the button and its toast (Studio `_finish.js` WORDS.publish). */
export const PUBLISH = { run: "Publishing", done: "The book is online" } as const

/** Publish's step at a percent: web images, the upload, finishing. */
export const publishStep = (pct: number): string =>
  pct < 20 ? "Preparing web images" : pct < 90 ? "Uploading changed files" : "Finishing"

/** A hidden Publish run: its percent, or done (its toast is due), or none. */
export type PublishRun = Run | "done" | null

/** Publish's run, one step on. */
export const publishStepped = (run: PublishRun): PublishRun => {
  if (run === null || run === "done") return run
  const pct = nextPct(run.pct)
  return pct === null ? "done" : { at: "run", pct }
}

/** A scenario's start with the sheet closed and, perhaps, a Publish run beside the PDF's (FS07–FS10). */
interface HiddenStart extends FinishStart {
  publishRun?: Run
}

/** The sheet closed, the PDF card in a state, perhaps a Publish run. */
export const hiddenStart = (pdf: PdfCard, publishRun?: Run): FinishStart => {
  const start: HiddenStart = { ...withPdf(pdf), open: false }
  if (publishRun) start.publishRun = publishRun
  return start
}

/** The Publish run a start carries, if any. */
export const publishRunOf = (start: FinishStart): Run | null => (start as HiddenStart).publishRun ?? null

const small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** The Finish button from the runs: running, the lower number and the sentences joined with a full stop (the
 *  PDF's first); no run left and a failure nobody has seen, the triangle; else at rest. */
export function finishOf(open: boolean, pdf: PdfCard, booklet: Booklet, publish: PublishRun): Omit<FinishProps, "onPress"> {
  const runs: { pct: number; says: string }[] = []
  if (pdf.at === "run") runs.push({ pct: pdf.pct, says: `${WORDS.pdf.status.run}, ${small(pdfStep(pdf.pct, booklet))}` })
  if (publish !== null && publish !== "done") {
    runs.push({ pct: publish.pct, says: `${PUBLISH.run}, ${small(publishStep(publish.pct))}` })
  }
  if (runs.length > 0) {
    return { state: "run", pct: Math.min(...runs.map((r) => r.pct)), tip: runs.map((r) => r.says).join(". ") }
  }
  if (!open && pdf.at === "fail") return { state: "warn", tip: `${WORDS.pdf.failed}. Open Finish to see why` }
  return { state: "rest" }
}
