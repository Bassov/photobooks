import { useId, type ReactNode } from "react"
import { Button } from "../../ui/Button/Button"
import { ResultList } from "../CheckList/CheckList"
import { CopyLine } from "../CopyLine/CopyLine"
import { FailBlock } from "../FailBlock/FailBlock"
import { OutcomeCard, OutcomeLine } from "../OutcomeCard/OutcomeCard"
import { RunBlock } from "../RunBlock/RunBlock"
import type { PublishCardWords } from "../words"
import { isOff, Starts, useFocusOnState, type CardRun } from "./shared"

/** Publish as drawn: at rest, running (its step), done, or failed (the reason, and whether Settings fixes it). */
export type PublishCardShown =
  | { at: "rest" }
  | CardRun
  | { at: "done" }
  | { at: "fail"; reason: string; inSettings: boolean }

export interface PublishCardViewProps {
  card: PublishCardShown
  words: PublishCardWords
  /** `Copied`, after the link is copied. */
  copied: string
  /** Hosting is connected (else the card says what publishing needs, `Connect hosting`). */
  hosting: boolean
  /** The book has been published: at rest the card says where it is. */
  online: boolean
  /** The website is being saved: `Publish` and `Try again` wait. */
  waits: boolean
  /** `Publish` and `Try again`: the run starts. */
  onPublish: () => void
  /** `Connect hosting` and `Open Hosting settings`: Settings › Hosting. */
  onSettings: () => void
  /** `Open site`. */
  onOpenSite: () => void
  /** The labels of buttons drawn off (a place not built yet). */
  off?: readonly string[]
}

/** Publish online (Studio `_finish.js` publishCard; hand-off 4.4, 4.6, 4.7). At rest: where the book goes (or where
 *  it already is), `Publish`; no hosting: what publishing needs, `Connect hosting`. Running: the step and the
 *  percent, `Publishing…` busy. Done: the tick row, the address to copy, the counts, `Open site`. Failed: what did
 *  not happen and why, `Try again` or `Open Hosting settings`. The two that lead to Settings close the sheet. */
export function PublishCardView({
  card: c,
  words: W,
  copied,
  hosting,
  online,
  waits,
  onPublish,
  onSettings,
  onOpenSite,
  off,
}: PublishCardViewProps) {
  const titleId = useId()
  const card = useFocusOnState(c.at)
  const settings = (label: string) => (
    <Button data-autofocus="" isDisabled={isOff(off, label)} onPress={onSettings}>
      {label}
    </Button>
  )
  let block: ReactNode
  let action: ReactNode
  if (c.at === "run") {
    block = <RunBlock step={c.step} pct={c.pct} note={W.note} labelledBy={titleId} />
    action = (
      <Button data-autofocus="" isPending>
        {W.busy}
      </Button>
    )
  } else if (c.at === "done") {
    block = (
      <>
        <ResultList rows={[{ kind: "fine", text: W.done }]} label={W.result} />
        <CopyLine text={W.address} action={W.copy} done={copied} />
        <p className="pk-run-note">{W.counts}</p>
      </>
    )
    action = (
      <Button data-autofocus="" isDisabled={isOff(off, W.open)} onPress={onOpenSite}>
        {W.open}
      </Button>
    )
  } else if (c.at === "fail") {
    block = <FailBlock head={W.failed} reason={c.reason} />
    action = c.inSettings ? (
      settings(W.settings)
    ) : (
      <Starts waits={waits} tip={W.waits} off={off} onPress={onPublish}>
        {W.again}
      </Starts>
    )
  } else if (!hosting) {
    block = <OutcomeLine>{W.none}</OutcomeLine>
    action = settings(W.connect)
  } else {
    block = <OutcomeLine>{online ? W.online : W.line}</OutcomeLine>
    action = (
      <Starts waits={waits} tip={W.waits} off={off} onPress={onPublish}>
        {W.go}
      </Starts>
    )
  }
  const status = c.at === "run" ? W.status.run : c.at === "done" ? W.status.done : ""
  return (
    <OutcomeCard
      ref={card}
      title={W.title}
      titleId={titleId}
      layout="row"
      inState={c.at !== "rest"}
      status={status}
      action={action}
    >
      {block}
    </OutcomeCard>
  )
}
