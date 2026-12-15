import type { FinishProps } from "../frame/FinishButton/FinishButton"
import type { PdfCard, PdfWhy, PublishCard, PublishWhy, RowCard, SiteCard, SiteWhy } from "./cards"
import { PDF_WORDS, PUBLISH_WORDS, SITE_WORDS } from "./words"

/* A run hidden (Designer spec rd-finish 4.5; hand-off 4.5): what the top bar's Finish button says while the sheet
   is closed, and the toasts at a run's end. Every run counts (the PDF's, Publish's, the website's). Each run's
   step and each card's end sentences come from whoever keeps the runs (the kit's demo, the product's stores). */

/** A done toast stands this long, its clock stopped while the pointer or focus is in the column. */
export const DONE_TOAST_MS = 8000
/** The toasts' keys: one per outcome, so a new end replaces the old. */
export const TOAST_KEY = { pdf: "finish:pdf", publish: "finish:publish", site: "finish:site" } as const
export const SHOW = "Show"
/** The failed button's tooltip after what did not happen (hand-off 4.5). */
export const SEE_WHY = "Open Finish to see why"

/** The three cards as the Finish button reads them. */
export interface HiddenCards {
  pdf: PdfCard
  publish: PublishCard
  site: SiteCard
}

/** Each run's step at its percent (`Page 59 of 110`, `Uploading changed files`, …); read only while it runs. */
export interface HiddenSteps {
  pdf: (pct: number) => string
  publish: (pct: number) => string
  site: (pct: number) => string
}

/** A card's end sentences, the book's: its done status, what did not happen, and each reason. */
export interface EndWords<Why extends string> {
  readonly status: { readonly done: string }
  readonly failed: string
  readonly why: Readonly<Record<Why, string>>
}

/** A card's end the sheet has not shown: what the toast says (done), or the failure's sentence and reason. */
export type HiddenEnd = { at: "done"; text: string } | { at: "fail"; text: string; more: string } | null

const small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** A card's end while the sheet is closed. Ends shown on an open sheet go back to rest as it closes, so a done or
 *  failed card with the sheet closed is one nobody has seen. */
function endOf<Why extends string>(open: boolean, card: RowCard<Why>, words: EndWords<Why>): HiddenEnd {
  if (open) return null
  if (card.at === "done") return { at: "done", text: words.status.done }
  if (card.at === "fail") return { at: "fail", text: words.failed, more: words.why[card.why] }
  return null
}

/** The PDF's end while the sheet is closed. */
export const pdfEnd = (open: boolean, pdf: PdfCard, words: EndWords<PdfWhy>): HiddenEnd => endOf(open, pdf, words)

/** Publish's end while the sheet is closed. */
export const publishEnd = (open: boolean, publish: PublishCard, words: EndWords<PublishWhy>): HiddenEnd =>
  endOf(open, publish, words)

/** The website's end while the sheet is closed. */
export const siteEnd = (open: boolean, site: SiteCard, words: EndWords<SiteWhy>): HiddenEnd => endOf(open, site, words)

/** The Finish button from the runs: running, the lower number and the sentences joined with a full stop (the
 *  PDF's first, then Publish's, then the website's); no run left and a failure nobody has seen, the triangle with
 *  what did not happen; else at rest. Behind an open sheet it is the plain word whatever runs (hand-off 4.5 "with
 *  the sheet closed"; `13c`): the sheet shows the runs, and the ring comes back as it closes. */
export function finishOf(open: boolean, c: HiddenCards, steps: HiddenSteps): Omit<FinishProps, "onPress"> {
  if (open) return { state: "rest" }
  const runs: { pct: number; says: string }[] = []
  if (c.pdf.at === "run") {
    runs.push({ pct: c.pdf.pct, says: `${PDF_WORDS.status.run}, ${small(steps.pdf(c.pdf.pct))}` })
  }
  if (c.publish.at === "run") {
    runs.push({ pct: c.publish.pct, says: `${PUBLISH_WORDS.status.run}, ${small(steps.publish(c.publish.pct))}` })
  }
  if (c.site.at === "run") {
    runs.push({ pct: c.site.pct, says: `${SITE_WORDS.status.run}, ${small(steps.site(c.site.pct))}` })
  }
  if (runs.length > 0) {
    return { state: "run", pct: Math.min(...runs.map((r) => r.pct)), tip: runs.map((r) => r.says).join(". ") }
  }
  const failed = [
    c.pdf.at === "fail" ? PDF_WORDS.failed : null,
    c.publish.at === "fail" ? PUBLISH_WORDS.failed : null,
    c.site.at === "fail" ? SITE_WORDS.failed : null,
  ].filter((t) => t !== null)
  if (failed.length > 0) return { state: "warn", tip: `${failed.join(". ")}. ${SEE_WHY}` }
  return { state: "rest" }
}
