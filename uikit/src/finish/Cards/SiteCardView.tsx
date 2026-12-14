import { useId, type ReactNode } from "react"
import { Button } from "../../ui/Button/Button"
import { Link } from "../../ui/Link/Link"
import { ResultList } from "../CheckList/CheckList"
import { CopyLine } from "../CopyLine/CopyLine"
import { FailBlock } from "../FailBlock/FailBlock"
import { OutcomeCard, OutcomeLine } from "../OutcomeCard/OutcomeCard"
import { RunBlock } from "../RunBlock/RunBlock"
import type { SiteCardWords } from "../words"
import { isOff, Starts, useFocusOnState, type CardRun } from "./shared"

/** The website card as drawn: at rest, running (its step), done, or failed (the reason, and whether the folder is
 *  another program's, so another folder is asked for). */
export type SiteCardShown =
  | { at: "rest" }
  | CardRun
  | { at: "done" }
  | { at: "fail"; reason: string; foreign: boolean }

export interface SiteCardViewProps {
  card: SiteCardShown
  words: SiteCardWords
  /** `Copied`, after the command is copied. */
  copied: string
  /** A website folder is chosen: at rest the card says where it goes and which books it holds. */
  folder: boolean
  /** The book is being published: `Save website`, `Choose folder…` and `Try again` wait. */
  waits: boolean
  /** `Save website` and `Try again`: the run starts. */
  onSave: () => void
  /** `Choose folder…` and `Change folder…`. */
  onChooseFolder: () => void
  /** The labels of buttons drawn off (a place not built yet). */
  off?: readonly string[]
}

/** Save website to a folder (Studio `_finish.js` siteCard; hand-off 4.4, 4.6, 4.7). At rest: `Nothing is
 *  uploaded.`, `Choose folder…`; a folder chosen: where it goes and which books it holds, `Change folder…`,
 *  `Save website`. Running: `Saving website…` busy. Done: the tick row, how to look at it, the command to copy, no
 *  button (the focus goes to `Copy`). Failed: `Try again`, or `Choose folder…` for another program's folder. */
export function SiteCardView({
  card: c,
  words: W,
  copied,
  folder,
  waits,
  onSave,
  onChooseFolder,
  off,
}: SiteCardViewProps) {
  const titleId = useId()
  const card = useFocusOnState(c.at)
  let block: ReactNode
  let action: ReactNode = null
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
        <p className="pk-run-note">{W.serve}</p>
        <CopyLine text={W.command} code action={W.copy} done={copied} />
      </>
    )
  } else if (c.at === "fail") {
    block = <FailBlock head={W.failed} reason={c.reason} />
    action = (
      <Starts waits={waits} tip={W.waits} off={off} onPress={c.foreign ? onChooseFolder : onSave}>
        {c.foreign ? W.pick : W.again}
      </Starts>
    )
  } else if (folder) {
    block = (
      <>
        <OutcomeLine>{W.into}</OutcomeLine>
        <OutcomeLine>{W.books}</OutcomeLine>
        <OutcomeLine>
          <Link isDisabled={isOff(off, W.change)} onPress={onChooseFolder}>
            {W.change}
          </Link>
        </OutcomeLine>
      </>
    )
    action = (
      <Starts waits={waits} tip={W.waits} off={off} onPress={onSave}>
        {W.go}
      </Starts>
    )
  } else {
    block = <OutcomeLine>{W.line}</OutcomeLine>
    action = (
      <Starts waits={waits} tip={W.waits} off={off} onPress={onChooseFolder}>
        {W.pick}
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
