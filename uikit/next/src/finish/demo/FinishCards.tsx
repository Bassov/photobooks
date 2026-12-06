import { Button } from "../../ui/Button/Button"
import { Disclosure } from "../../ui/Disclosure/Disclosure"
import { CheckList } from "../CheckList/CheckList"
import { OutcomeCard, OutcomeLine } from "../OutcomeCard/OutcomeCard"
import { ResultFoot } from "../ResultFoot/ResultFoot"
import type { CheckList as CheckListData, Shown } from "./check"
import { OPTIONS, WORDS } from "./words"
import "./FinishCards.css"

export interface FinishCardsProps {
  /** The PDF card's check list. */
  check: CheckListData
  /** `Show` on a check row. */
  onShow: (shown: Shown) => void
}

/** The three cards of the sheet (Studio `screens/_finish.js` pdfCard, publishCard, siteCard; screen 13). At rest:
 *  the check list (N2), then the Options row. The buttons start nothing yet (the runs are N5 and N6); Options is
 *  the closed row of screen 13, held closed until N3 brings `PdfOptions`. */
export function FinishCards({ check, onShow }: FinishCardsProps) {
  return (
    <>
      <OutcomeCard title={WORDS.pdf.title} layout="stack">
        <CheckList list={check} onShow={onShow} />
        <div className="pk-finish-opts">
          <Disclosure title={OPTIONS.title} summary={OPTIONS.summary} isExpanded={false} />
        </div>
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
