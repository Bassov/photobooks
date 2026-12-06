import { Button } from "../../ui/Button/Button"
import { Disclosure } from "../../ui/Disclosure/Disclosure"
import { CheckList } from "../CheckList/CheckList"
import { OutcomeCard, OutcomeLine } from "../OutcomeCard/OutcomeCard"
import { ResultFoot } from "../ResultFoot/ResultFoot"
import { OPTIONS, ROWS_13, WORDS } from "./words"
import "./FinishCards.css"

/** The three cards of the sheet (Studio `screens/_finish.js` pdfCard, publishCard, siteCard; screen 13). N1: at
 *  rest. The buttons start nothing yet (the runs are N5 and N6); Options is the closed row of screen 13, held
 *  closed until N3 brings `PdfOptions`. */
export function FinishCards() {
  return (
    <>
      <OutcomeCard title={WORDS.pdf.title} layout="stack">
        <CheckList rows={ROWS_13} />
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
