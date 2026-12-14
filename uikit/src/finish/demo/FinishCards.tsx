import { useEffect, useId, useRef, type ReactNode } from "react"
import { useWalk } from "../../demo/walk"
import { Button } from "../../ui/Button/Button"
import { Link } from "../../ui/Link/Link"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { CheckList, ResultList, type ResultRow } from "../CheckList/CheckList"
import { CopyLine } from "../CopyLine/CopyLine"
import { FailBlock } from "../FailBlock/FailBlock"
import { OutcomeCard, OutcomeLine } from "../OutcomeCard/OutcomeCard"
import { PdfOptions } from "../PdfOptions/PdfOptions"
import { ResultFoot } from "../ResultFoot/ResultFoot"
import { RunBlock } from "../RunBlock/RunBlock"
import type { CheckList as CheckListData, Shown } from "./check"
import { BLEED_NOTE, checkFor, makes, sheetsOf, type PdfOptionsValue } from "./options"
import { pdfStep, publishStep, siteStep } from "./run"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"

/** The sample book's pages, as the PDF's files state them. */
const PAGES = String(SAMPLE_BOOK.pages)
import type { PdfCard as PdfCardState } from "./state"
import { FIXED_IN_SETTINGS, publishWaits, siteWaits } from "./uploads"
import { useUploads } from "./UploadsHost"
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

/** When a card changes state, the focus goes to its button, or to its first link where it has none (spec 4.1). */
function useFocusOnState(at: string) {
  const card = useRef<HTMLElement>(null)
  const was = useRef(at)
  useEffect(() => {
    if (was.current === at) return
    was.current = at
    const root = card.current
    const to = root?.querySelector<HTMLElement>("[data-autofocus]") ?? root?.querySelector<HTMLElement>(".pk-link")
    to?.focus({ preventScroll: true })
  }, [at])
  return card
}

/** The PDF's files, and what they lack (hand-off 4.6; Studio `_finish.js` pdfCard). */
function pdfFiles(booklet: PdfOptionsValue["booklet"], skipped: number): readonly ResultRow[] {
  if (booklet !== "None") {
    return [
      {
        kind: "fine",
        file: true,
        text: `${FILE}-booklet.pdf`,
        facts: `${PAGES} pages on ${String(sheetsOf(booklet))} sheets, 51.4 MB`,
      },
    ]
  }
  const files: ResultRow[] = [
    { kind: "fine", file: true, text: `${FILE}.pdf`, facts: `${PAGES} pages, 49.9 MB` },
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
  const card = useFocusOnState(pdf.at)
  // in the demo's window the strip says there is no file to open (note `pdf`, spec rd-demo 4.5)
  const walk = useWalk()
  const openPdf = walk ? () => walk.say("pdf") : nothing
  const block =
    pdf.at === "rest" ? (
      <>
        <CheckList list={checkFor(check, options)} onShow={onShow} />
        <PdfOptions value={options} onChange={onOptions} bleedNote={BLEED_NOTE} makes={makes(options)} />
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
          <Button data-autofocus="" onPress={openPdf}>
            {W.open.pages}
          </Button>
          <Button onPress={openPdf}>{W.open.cover}</Button>
        </>
      ) : (
        <Button data-autofocus="" onPress={openPdf}>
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

/** A button that starts a run while the other upload runs (hand-off 4.4): rd-foundation's disabled command,
 *  `aria-disabled` and still in the Tab order, its tooltip says what it waits for. */
function Waiting({ tip, children }: { tip: string; children: string }) {
  return (
    <TooltipTrigger>
      <Button aria-disabled="true" data-autofocus="">
        {children}
      </Button>
      <Tooltip label={tip} />
    </TooltipTrigger>
  )
}

/** The card's button that starts its run: off while the other upload runs. */
function Starts({ waits, tip, onPress, children }: { waits: boolean; tip: string; onPress: () => void; children: string }) {
  if (waits) return <Waiting tip={tip}>{children}</Waiting>
  return (
    <Button data-autofocus="" onPress={onPress}>
      {children}
    </Button>
  )
}

/** Publish online (Studio `_finish.js` publishCard; hand-off 4.4, 4.6, 4.7). At rest: where the book goes (or where
 *  it already is), `Publish`; no hosting: what publishing needs, `Connect hosting`. Running: the step and the
 *  percent, `Publishing…` busy. Done: the tick row, the address to copy, the counts, `Open site`. Failed: what did
 *  not happen and why, `Try again` or `Open Hosting settings`. The two that lead to Settings close the sheet. */
function PublishCard({ onShow }: { onShow: (shown: Shown) => void }) {
  const { uploads: u, publish } = useUploads()
  const walk = useWalk()
  const c = u.publish
  const W = WORDS.publish
  const titleId = useId()
  const card = useFocusOnState(c.at)
  const settings = (label: string) => (
    <Button data-autofocus="" onPress={() => onShow("settings:hosting")}>
      {label}
    </Button>
  )
  const waits = publishWaits(u)
  let block: ReactNode
  let action: ReactNode
  if (c.at === "run") {
    block = <RunBlock step={publishStep(c.pct)} pct={c.pct} note={W.note} labelledBy={titleId} />
    action = (
      <Button data-autofocus="" isPending>
        {W.busy}
      </Button>
    )
  } else if (c.at === "done") {
    block = (
      <>
        <ResultList rows={[{ kind: "fine", text: W.done }]} label={W.result} />
        <CopyLine text={W.address} action={W.copy} done={WORDS.copied} />
        <p className="pk-run-note">{W.counts}</p>
      </>
    )
    // in the demo's walk `Open site` opens the published site (rd-demo X11); on its page it does nothing
    action = (
      <Button data-autofocus="" onPress={walk ? walk.toSite : nothing}>
        {W.open}
      </Button>
    )
  } else if (c.at === "fail") {
    block = <FailBlock head={W.failed} reason={W.why[c.why]} />
    action = FIXED_IN_SETTINGS.includes(c.why) ? (
      settings(W.settings)
    ) : (
      <Starts waits={waits} tip={W.waits} onPress={publish}>
        {W.again}
      </Starts>
    )
  } else if (!u.hosting) {
    block = <OutcomeLine>{W.none}</OutcomeLine>
    action = settings(W.connect)
  } else {
    block = <OutcomeLine>{u.online ? W.online : W.line}</OutcomeLine>
    action = (
      <Starts waits={waits} tip={W.waits} onPress={publish}>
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

/** Save website to a folder (Studio `_finish.js` siteCard; hand-off 4.4, 4.6, 4.7). At rest: `Nothing is
 *  uploaded.`, `Choose folder…`; a folder chosen: where it goes and which books it holds, `Change folder…`,
 *  `Save website`. Running: `Saving website…` busy. Done: the tick row, how to look at it, the command to copy, no
 *  button (the focus goes to `Copy`). Failed: `Try again`, or `Choose folder…` for another program's folder. */
function SiteCard() {
  const { uploads: u, saveSite, chooseFolder: choose } = useUploads()
  // in the demo's window the strip says the demo took a folder by itself (note `folder`, spec rd-demo 4.5)
  const walk = useWalk()
  const chooseFolder = () => {
    choose()
    walk?.say("folder")
  }
  const c = u.site
  const W = WORDS.site
  const titleId = useId()
  const card = useFocusOnState(c.at)
  const waits = siteWaits(u)
  let block: ReactNode
  let action: ReactNode = null
  if (c.at === "run") {
    block = <RunBlock step={siteStep(c.pct)} pct={c.pct} note={W.note} labelledBy={titleId} />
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
        <CopyLine text={W.command} code action={W.copy} done={WORDS.copied} />
      </>
    )
  } else if (c.at === "fail") {
    block = <FailBlock head={W.failed} reason={W.why[c.why]} />
    const foreign = c.why === "foreign"
    action = (
      <Starts waits={waits} tip={W.waits} onPress={foreign ? chooseFolder : saveSite}>
        {foreign ? W.pick : W.again}
      </Starts>
    )
  } else if (u.folder) {
    block = (
      <>
        <OutcomeLine>{W.into}</OutcomeLine>
        <OutcomeLine>{W.books}</OutcomeLine>
        <OutcomeLine>
          <Link onPress={chooseFolder}>{W.change}</Link>
        </OutcomeLine>
      </>
    )
    action = (
      <Starts waits={waits} tip={W.waits} onPress={saveSite}>
        {W.go}
      </Starts>
    )
  } else {
    block = <OutcomeLine>{W.line}</OutcomeLine>
    action = (
      <Starts waits={waits} tip={W.waits} onPress={chooseFolder}>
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

/** The three cards of the sheet (Studio `screens/_finish.js` pdfCard, publishCard, siteCard; screen 13). The PDF
 *  card's state is the demo's; Publish's and the website's are `UploadsHost`'s, told here that the sheet shows
 *  them (a result shown goes back to rest when the sheet closes). */
export function FinishCards(props: FinishCardsProps) {
  const { showing } = useUploads()
  useEffect(showing, [showing])
  return (
    <>
      <PdfCard {...props} />
      <PublishCard onShow={props.onShow} />
      <SiteCard />
    </>
  )
}
