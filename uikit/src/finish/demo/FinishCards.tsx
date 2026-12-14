import { useEffect } from "react"
import { useWalk } from "../../demo/walk"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import type { ResultRow } from "../CheckList/CheckList"
import { PdfCardView, type PdfCardShown } from "../Cards/PdfCardView"
import { PublishCardView, type PublishCardShown } from "../Cards/PublishCardView"
import { SiteCardView, type SiteCardShown } from "../Cards/SiteCardView"
import type { CheckList as CheckListData, Shown } from "./check"
import { BLEED_NOTE, makes, sheetsOf, type PdfOptionsValue } from "./options"
import { pdfStep, publishStep, siteStep } from "./run"
import type { PdfCard as PdfCardState } from "./state"
import { FIXED_IN_SETTINGS, publishWaits, siteWaits } from "./uploads"
import { useUploads } from "./UploadsHost"
import { FILE, WORDS } from "./words"

/** The sample book's pages, as the PDF's files state them. */
const PAGES = String(SAMPLE_BOOK.pages)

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

/** The `Open …` commands take the press and do nothing in the kit (spec 4.4). */
const nothing = () => undefined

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

/** The PDF card's state as drawn, with the sample's step, files and reasons. */
function pdfShown(pdf: PdfCardState, booklet: PdfOptionsValue["booklet"]): PdfCardShown {
  if (pdf.at === "run") return { at: "run", pct: pdf.pct, step: pdfStep(pdf.pct, booklet) }
  if (pdf.at === "done") return { at: "done", files: pdfFiles(booklet, pdf.skipped) }
  if (pdf.at === "fail") return { at: "fail", reason: WORDS.pdf.why[pdf.why] }
  return pdf
}

/** The three cards of the sheet (Studio `screens/_finish.js` pdfCard, publishCard, siteCard; screen 13): the
 *  views, given the demo's state and the sample's words. The PDF card's state is the demo's; Publish's and the
 *  website's are `UploadsHost`'s, told here that the sheet shows them (a result shown goes back to rest when the
 *  sheet closes). In the demo's window the strip says there is no file to open (note `pdf`), that the demo took a
 *  folder by itself (note `folder`), and `Open site` opens the published site (rd-demo 4.5, X11); on the kit's own
 *  pages they do nothing. */
export function FinishCards({ check, onShow, options, onOptions, pdf, onSavePdf }: FinishCardsProps) {
  const { uploads: u, publish, saveSite, chooseFolder: choose, showing } = useUploads()
  useEffect(showing, [showing])
  const walk = useWalk()
  const chooseFolder = () => {
    choose()
    walk?.say("folder")
  }
  const p = u.publish
  const publishCard: PublishCardShown =
    p.at === "run"
      ? { at: "run", pct: p.pct, step: publishStep(p.pct) }
      : p.at === "fail"
        ? { at: "fail", reason: WORDS.publish.why[p.why], inSettings: FIXED_IN_SETTINGS.includes(p.why) }
        : p
  const s = u.site
  const siteCard: SiteCardShown =
    s.at === "run"
      ? { at: "run", pct: s.pct, step: siteStep(s.pct) }
      : s.at === "fail"
        ? { at: "fail", reason: WORDS.site.why[s.why], foreign: s.why === "foreign" }
        : s
  return (
    <>
      <PdfCardView
        card={pdfShown(pdf, options.booklet)}
        words={WORDS.pdf}
        check={check}
        onShow={onShow}
        options={options}
        onOptions={onOptions}
        bleedNote={BLEED_NOTE}
        makes={makes(options)}
        onSave={onSavePdf}
        onOpen={walk ? () => walk.say("pdf") : nothing}
      />
      <PublishCardView
        card={publishCard}
        words={WORDS.publish}
        copied={WORDS.copied}
        hosting={u.hosting}
        online={u.online}
        waits={publishWaits(u)}
        onPublish={publish}
        onSettings={() => onShow("settings:hosting")}
        onOpenSite={walk ? walk.toSite : nothing}
      />
      <SiteCardView
        card={siteCard}
        words={WORDS.site}
        copied={WORDS.copied}
        folder={u.folder}
        waits={siteWaits(u)}
        onSave={saveSite}
        onChooseFolder={chooseFolder}
      />
    </>
  )
}
