import type { Run } from "./run"
import { type FinishStart, type PdfCard, withPdf } from "./state"

/* A run hidden in the demo (Designer spec rd-finish 4.5; hand-off 4.5): the Finish button's and the toasts' logic
   is `finish/hidden.ts` (the demo passes its steps and words); the scenarios' start with the sheet closed is the
   demo's. Kit only. */

export {
  DONE_TOAST_MS,
  finishOf,
  type HiddenCards,
  type HiddenEnd,
  pdfEnd,
  publishEnd,
  SEE_WHY,
  SHOW,
  siteEnd,
  TOAST_KEY,
} from "../hidden"

/** The sheet closed, the PDF card in a state, perhaps a Publish run beside it (FS07–FS10). */
export const hiddenStart = (pdf: PdfCard, publish?: Run): FinishStart => ({
  ...withPdf(pdf),
  open: false,
  ...(publish ? { publish } : {}),
})
