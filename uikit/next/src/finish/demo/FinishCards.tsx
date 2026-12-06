import { useEffect, useId, useRef } from "react"
import { Button } from "../../ui/Button/Button"
import { CheckList, ResultList, type ResultRow } from "../CheckList/CheckList"
import { FailBlock } from "../FailBlock/FailBlock"
import { OutcomeCard, OutcomeLine } from "../OutcomeCard/OutcomeCard"
import { PdfOptions } from "../PdfOptions/PdfOptions"
import { ResultFoot } from "../ResultFoot/ResultFoot"
import { RunBlock } from "../RunBlock/RunBlock"
import type { CheckList as CheckListData, Shown } from "./check"
import { checkFor, sheetsOf, type PdfOptionsValue } from "./options"
import { pdfStep } from "./run"
import type { PdfCard as PdfCardState } from "./state"
import { FILE, WORDS } from "./words"

export interface FinishCardsProps {
  /** The PDF card's check list. */
  check: CheckListData
  /** `Show` on a check row. */
  onShow: (shown: Shown) => void
  /** The PDF card's Options, kept by the demo. */
  options: PdfOptionsValue
  onOptions: (options: PdfOptionsValue) => void
  /** The PDF card's state. */
  pdf: PdfCardState
  /** `Save PDF` and `Try again`: the run starts. */
  onSavePdf: () => void
}

const W = WORDS.pdf
/** The `Open …` commands take the press and do nothing in the kit (spec 4.4). */
const nothing = () => undefined

/** The PDF's files, and what they lack (hand-off 4.6; Studio `_finish.js` pdfCard). */
function pdfFiles(booklet: PdfOptionsValue["booklet"], skipped: number): readonly ResultRow[] {
  if (booklet !== "None") {
    return [
      { kind: "fine", file: true, text: `${FILE}-booklet.pdf`, facts: `26 pages on ${String(sheetsOf(booklet))} sheets, 51.4 MB` },
    ]
  }
  const files: ResultRow[] = [
    { kind: "fine", file: true, text: `${FILE}.pdf`, facts: "26 pages, 49.9 MB" },
    { kind: "fine", file: true, text: `${FILE}-cover.pdf`, facts: "cover, 2.9 MB" },
  ]
  if (skipped > 0)
    files.push({
      kind: "look",
      text: `${String(skipped)} photos could not be read and print as empty frames`,
      facts: "pages 3, 12",
    })
  return files
}

/** The PDF card (Studio `screens/_finish.js` pdfCard; hand-off rd-finish 4.4, 4.6; Designer spec rd-finish 4.4).
 *  At rest: the check list (N2), Options (N3), `Save PDF`. Running: the step and the percent, the line, the same
 *  yellow button busy (`isPending`: it keeps the focus, takes no press). Done: the files, where they are (and how
 *  to print and fold a booklet), `Open pages` `Open cover` or `Open PDF`, no yellow. Failed: what did not happen and
 *  why, the yellow `Try again`. The button row keeps its place, so the busy button is the one pressed; when the
 *  card changes state, the focus goes to its first button. */
function PdfCard({ check, onShow, options, onOptions, pdf, onSavePdf }: FinishCardsProps) {
  const titleId = useId()
  const card = useRef<HTMLElement>(null)
  const was = useRef(pdf.at)
  useEffect(() => {
    if (was.current === pdf.at) return
    was.current = pdf.at
    card.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true })
  }, [pdf.at])
  const block =
    pdf.at === "rest" ? (
      <>
        <CheckList list={checkFor(check, options)} onShow={onShow} />
        <PdfOptions value={options} onChange={onOptions} />
      </>
    ) : pdf.at === "run" ? (
      <RunBlock step={pdfStep(pdf.pct, options.booklet)} pct={pdf.pct} note={W.note} labelledBy={titleId} />
    ) : pdf.at === "done" ? (
      <>
        <ResultList rows={pdfFiles(options.booklet, pdf.skipped)} label={W.files} />
        <p className="pk-run-note">
          {options.booklet === "None" ? W.saved : `${W.saved} ${W.fold[options.booklet]}`}
        </p>
      </>
    ) : (
      <FailBlock head={W.failed} reason={W.why[pdf.why]} />
    )
  const buttons =
    pdf.at === "done" ? (
      options.booklet === "None" ? (
        <>
          <Button data-autofocus="" onPress={nothing}>
            {W.open.pages}
          </Button>
          <Button onPress={nothing}>{W.open.cover}</Button>
        </>
      ) : (
        <Button data-autofocus="" onPress={nothing}>
          {W.open.pdf}
        </Button>
      )
    ) : (
      <Button form="main" data-autofocus="" isPending={pdf.at === "run"} onPress={onSavePdf}>
        {pdf.at === "run" ? W.busy : pdf.at === "fail" ? W.again : W.go}
      </Button>
    )
  const status = pdf.at === "run" ? W.status.run : pdf.at === "done" ? W.status.done : ""
  return (
    <OutcomeCard ref={card} title={W.title} titleId={titleId} layout="stack" status={status}>
      {block}
      <ResultFoot>{buttons}</ResultFoot>
    </OutcomeCard>
  )
}

/** The three cards of the sheet (Studio `screens/_finish.js` pdfCard, publishCard, siteCard; screen 13). The PDF
 *  card runs (N5); Publish's and the website's buttons start nothing yet (N6). */
export function FinishCards(props: FinishCardsProps) {
  return (
    <>
      <PdfCard {...props} />
      <OutcomeCard title={WORDS.publish.title} layout="row" action={<Button>{WORDS.publish.go}</Button>}>
        <OutcomeLine>{WORDS.publish.line}</OutcomeLine>
      </OutcomeCard>
      <OutcomeCard title={WORDS.site.title} layout="row" action={<Button>{WORDS.site.pick}</Button>}>
        <OutcomeLine>{WORDS.site.line}</OutcomeLine>
      </OutcomeCard>
    </>
  )
}
