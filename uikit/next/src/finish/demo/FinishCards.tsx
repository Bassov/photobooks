import { Button } from "../../ui/Button/Button"
import { CheckList } from "../CheckList/CheckList"
import { OutcomeCard, OutcomeLine } from "../OutcomeCard/OutcomeCard"
import { PdfOptions } from "../PdfOptions/PdfOptions"
import { ResultFoot } from "../ResultFoot/ResultFoot"
import type { CheckList as CheckListData, Shown } from "./check"
import { checkFor, type PdfOptionsValue } from "./options"
import { WORDS } from "./words"

export interface FinishCardsProps {
  /** The PDF card's check list. */
  check: CheckListData
  /** `Show` on a check row. */
  onShow: (shown: Shown) => void
  /** The PDF card's Options, kept by the demo. */
  options: PdfOptionsValue
  onOptions: (options: PdfOptionsValue) => void
}

/** The three cards of the sheet (Studio `screens/_finish.js` pdfCard, publishCard, siteCard; screen 13). At rest:
 *  the check list (N2), then Options (N3): with a booklet picked the cover's rows leave the list. The buttons start
 *  nothing yet (the runs are N5 and N6). */
export function FinishCards({ check, onShow, options, onOptions }: FinishCardsProps) {
  return (
    <>
      <OutcomeCard title={WORDS.pdf.title} layout="stack">
        <CheckList list={checkFor(check, options)} onShow={onShow} />
        <PdfOptions value={options} onChange={onOptions} />
        <ResultFoot>
          <Button form="main" data-autofocus="">
            {WORDS.pdf.go}
          </Button>
        </ResultFoot>
      </OutcomeCard>
      <OutcomeCard title={WORDS.publish.title} layout="row" action={<Button>{WORDS.publish.go}</Button>}>
        <OutcomeLine>{WORDS.publish.line}</OutcomeLine>
      </OutcomeCard>
      <OutcomeCard title={WORDS.site.title} layout="row" action={<Button>{WORDS.site.pick}</Button>}>
        <OutcomeLine>{WORDS.site.line}</OutcomeLine>
      </OutcomeCard>
    </>
  )
}
