import { useId } from "react"
import { Button } from "../../ui/Button/Button"
import type { CheckList as CheckListData, Shown } from "../check"
import { CheckList, ResultList, type ResultRow } from "../CheckList/CheckList"
import { FailBlock } from "../FailBlock/FailBlock"
import { checkFor, type PdfOptionsValue } from "../options"
import { OutcomeCard } from "../OutcomeCard/OutcomeCard"
import { PdfOptions } from "../PdfOptions/PdfOptions"
import { ResultFoot } from "../ResultFoot/ResultFoot"
import { RunBlock } from "../RunBlock/RunBlock"
import type { PdfCardWords } from "../words"
import { isOff, useFocusOnState, type CardRun } from "./shared"

/** The PDF card as drawn: at rest, running (its step), done (its files), or failed (the reason). */
export type PdfCardShown =
  | { at: "rest" }
  | CardRun
  | { at: "done"; files: readonly ResultRow[] }
  | { at: "fail"; reason: string }

export interface PdfCardViewProps {
  card: PdfCardShown
  words: PdfCardWords
  /** The check list (at rest): its rows, or `checking`. */
  check: CheckListData
  /** `Show` on a check row. */
  onShow: (shown: Shown) => void
  /** The card's Options. */
  options: PdfOptionsValue
  onOptions: (options: PdfOptionsValue) => void
  /** The shop's bleed beside the switch (`OPTIONS_WORDS.bleedOn(mm, shop)`). */
  bleedNote: string
  /** The line under the open rows: what will be made (`makes(value, …)` with the book's numbers). */
  makes: string
  /** `Save PDF` and `Try again`: the run starts. */
  onSave: () => void
  /** `Open pages`, `Open cover`, `Open PDF`. */
  onOpen: () => void
  /** The labels of buttons drawn off (a place not built yet). */
  off?: readonly string[]
}

/** The PDF card (Studio `screens/_finish.js` pdfCard; hand-off rd-finish 4.4, 4.6; Designer spec rd-finish 4.4).
 *  At rest: the check list (N2), Options (N3), `Save PDF`. Running: the step and the percent, the line, the same
 *  yellow button busy (`isPending`: it keeps the focus, takes no press). Done: the files, where they are (and how
 *  to print and fold a booklet), `Open pages` `Open cover` or `Open PDF`, no yellow. Failed: what did not happen and
 *  why, the yellow `Try again`. The button row keeps its place, so the busy button is the one pressed; when the
 *  card changes state, the focus goes to its first button. */
export function PdfCardView({
  card: pdf,
  words: W,
  check,
  onShow,
  options,
  onOptions,
  bleedNote,
  makes,
  onSave,
  onOpen,
  off,
}: PdfCardViewProps) {
  const titleId = useId()
  const card = useFocusOnState(pdf.at)
  const block =
    pdf.at === "rest" ? (
      <>
        <CheckList list={checkFor(check, options)} onShow={onShow} />
        <PdfOptions value={options} onChange={onOptions} bleedNote={bleedNote} makes={makes} />
      </>
    ) : pdf.at === "run" ? (
      <RunBlock step={pdf.step} pct={pdf.pct} note={W.note} labelledBy={titleId} />
    ) : pdf.at === "done" ? (
      <>
        <ResultList rows={pdf.files} label={W.files} />
        <p className="pk-run-note">
          {options.booklet === "None" ? W.saved : `${W.saved} ${W.fold[options.booklet]}`}
        </p>
      </>
    ) : (
      <FailBlock head={W.failed} reason={pdf.reason} />
    )
  const go = pdf.at === "run" ? W.busy : pdf.at === "fail" ? W.again : W.go
  const buttons =
    pdf.at === "done" ? (
      options.booklet === "None" ? (
        <>
          <Button data-autofocus="" isDisabled={isOff(off, W.open.pages)} onPress={onOpen}>
            {W.open.pages}
          </Button>
          <Button isDisabled={isOff(off, W.open.cover)} onPress={onOpen}>
            {W.open.cover}
          </Button>
        </>
      ) : (
        <Button data-autofocus="" isDisabled={isOff(off, W.open.pdf)} onPress={onOpen}>
          {W.open.pdf}
        </Button>
      )
    ) : (
      <Button form="main" data-autofocus="" isPending={pdf.at === "run"} isDisabled={isOff(off, go)} onPress={onSave}>
        {go}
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
