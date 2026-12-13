import type { FinishProps } from "../../frame/FinishButton/FinishButton"
import type { Booklet } from "./options"
import { pdfStep, publishStep, type Run, siteStep } from "./run"
import { type FinishStart, type PdfCard, type PublishCard, type SiteCard, withPdf } from "./state"
import { WORDS } from "./words"

/* A run hidden (Designer spec rd-finish 4.5; hand-off 4.5): what the top bar's Finish button says while the sheet
   is closed, and the toasts at a run's end. Every run counts: the PDF's (the demo's) and Publish's and the
   website's (`UploadsHost`'s), whether a scenario started it or a press on the sheet did. Kit only. */

/** A done toast stands this long, its clock stopped while the pointer or focus is in the column. */
export const DONE_TOAST_MS = 8000
/** The toasts' keys: one per outcome, so a new end replaces the old. */
export const TOAST_KEY = { pdf: "finish:pdf", publish: "finish:publish", site: "finish:site" } as const
export const SHOW = "Show"
/** The failed button's tooltip after what did not happen (hand-off 4.5). */
export const SEE_WHY = "Open Finish to see why"

/** The sheet closed, the PDF card in a state, perhaps a Publish run beside it (FS07–FS10). */
export const hiddenStart = (pdf: PdfCard, publish?: Run): FinishStart => ({
  ...withPdf(pdf),
  open: false,
  ...(publish ? { publish } : {}),
})

/** The three cards as the Finish button reads them. */
export interface HiddenCards {
  pdf: PdfCard
  booklet: Booklet
  publish: PublishCard
  site: SiteCard
}

/** A card's end the sheet has not shown: what the toast says (done), or the failure's sentence and reason. */
export type HiddenEnd = { at: "done"; text: string } | { at: "fail"; text: string; more: string } | null

const small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** The PDF's end while the sheet is closed. Ends shown on an open sheet go back to rest as it closes (`closed`,
 *  `afterShown`), so a done or failed card with the sheet closed is one nobody has seen. */
export function pdfEnd(open: boolean, pdf: PdfCard): HiddenEnd {
  if (open) return null
  if (pdf.at === "done") return { at: "done", text: WORDS.pdf.status.done }
  if (pdf.at === "fail") return { at: "fail", text: WORDS.pdf.failed, more: WORDS.pdf.why[pdf.why] }
  return null
}

/** Publish's end while the sheet is closed. */
export function publishEnd(open: boolean, publish: PublishCard): HiddenEnd {
  if (open) return null
  if (publish.at === "done") return { at: "done", text: WORDS.publish.status.done }
  if (publish.at === "fail") return { at: "fail", text: WORDS.publish.failed, more: WORDS.publish.why[publish.why] }
  return null
}

/** The website's end while the sheet is closed. */
export function siteEnd(open: boolean, site: SiteCard): HiddenEnd {
  if (open) return null
  if (site.at === "done") return { at: "done", text: WORDS.site.status.done }
  if (site.at === "fail") return { at: "fail", text: WORDS.site.failed, more: WORDS.site.why[site.why] }
  return null
}

/** The Finish button from the runs: running, the lower number and the sentences joined with a full stop (the
 *  PDF's first, then Publish's, then the website's); no run left and a failure nobody has seen, the triangle with
 *  what did not happen; else at rest. Behind an open sheet it is the plain word whatever runs (hand-off 4.5 "with
 *  the sheet closed"; `13c`): the sheet shows the runs, and the ring comes back as it closes. */
export function finishOf(open: boolean, c: HiddenCards): Omit<FinishProps, "onPress"> {
  if (open) return { state: "rest" }
  const runs: { pct: number; says: string }[] = []
  if (c.pdf.at === "run") {
    runs.push({ pct: c.pdf.pct, says: `${WORDS.pdf.status.run}, ${small(pdfStep(c.pdf.pct, c.booklet))}` })
  }
  if (c.publish.at === "run") {
    runs.push({ pct: c.publish.pct, says: `${WORDS.publish.status.run}, ${small(publishStep(c.publish.pct))}` })
  }
  if (c.site.at === "run") {
    runs.push({ pct: c.site.pct, says: `${WORDS.site.status.run}, ${small(siteStep(c.site.pct))}` })
  }
  if (runs.length > 0) {
    return { state: "run", pct: Math.min(...runs.map((r) => r.pct)), tip: runs.map((r) => r.says).join(". ") }
  }
  const failed = [pdfEnd(open, c.pdf), publishEnd(open, c.publish), siteEnd(open, c.site)].flatMap((e) =>
    e?.at === "fail" ? [e.text] : [],
  )
  if (failed.length > 0) return { state: "warn", tip: `${failed.join(". ")}. ${SEE_WHY}` }
  return { state: "rest" }
}
